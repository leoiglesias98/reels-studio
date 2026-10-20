//! The same single-worker state machine is used by Tauri and native synthetic integration tests.
use super::*;
use crate::render::{self, RenderError};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::time::Instant;
pub type SharedQueue = Arc<Mutex<Result<QueueStore, String>>>;
pub fn access<T>(
    queue: &SharedQueue,
    f: impl FnOnce(&mut QueueStore) -> Result<T, String>,
) -> Result<T, String> {
    let mut guard = queue.lock().map_err(|_| "Fila indisponível.")?;
    let store = guard.as_mut().map_err(|e| e.clone())?;
    f(store)
}
pub struct Runner {
    pub store: SharedQueue,
    pub active: AtomicBool,
    pub closing: AtomicBool,
    pub current: Mutex<Option<(i64, Arc<AtomicBool>)>>,
    pub error: Mutex<Option<String>>,
}
impl Runner {
    pub fn new(store: Result<QueueStore, String>) -> Arc<Self> {
        Arc::new(Self {
            store: Arc::new(Mutex::new(store)),
            active: AtomicBool::new(false),
            closing: AtomicBool::new(false),
            current: Mutex::new(None),
            error: Mutex::new(None),
        })
    }
    pub fn start(self: &Arc<Self>) {
        if self.closing.load(Ordering::Acquire) {
            return;
        }
        if self
            .active
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .is_ok()
        {
            let this = self.clone();
            tokio::spawn(async move {
                this.run().await;
            });
        }
    }
    pub fn cancel(&self, id: i64) -> Result<(), String> {
        access(&self.store, |store| {
            let state = store.job_view(id)?.state;
            if state == "running" {
                if let Some((active, token)) = self
                    .current
                    .lock()
                    .map_err(|_| "Fila indisponível.")?
                    .as_ref()
                {
                    if *active == id {
                        token.store(true, Ordering::Release);
                        return Ok(());
                    }
                }
                return Err("Tarefa iniciando; atualize e tente novamente.".into());
            }
            if ["queued", "awaiting_confirmation", "interrupted"].contains(&state.as_str()) {
                store.update(
                    id,
                    "cancelled",
                    0.,
                    "Cancelado sem alterar arquivos finais/originais.",
                )?;
                return Ok(());
            }
            Err("Tarefa em publicação ou já finalizada; aguarde o resultado.".into())
        })
    }
    pub fn cancel_all(&self, include_running: bool) -> Result<(), String> {
        // Same store -> current lock order as worker selection and single cancellation.
        // Selection/publishing cannot race the snapshot while this lock is held.
        access(&self.store, |store| {
            let current = self.current.lock().map_err(|_| "Fila indisponível.")?;
            let running = if include_running {
                if let Some((id, token)) = current.as_ref() {
                    if store.job_view(*id)?.state == "running" {
                        Some(token)
                    } else {
                        None
                    }
                } else {
                    None
                }
            } else {
                None
            };
            store.cancel_waiting()?;
            if let Some(token) = running {
                token.store(true, Ordering::Release);
            }
            // Publishing is a short critical section: preserve its real result.
            Ok(())
        })
    }
    pub fn pause_for_close(&self) -> Result<(), String> {
        self.closing.store(true, Ordering::Release);
        if let Ok(current) = self.current.lock() {
            if let Some((_, token)) = current.as_ref() {
                token.store(true, Ordering::Release)
            }
        }
        access(&self.store, |s| s.interrupt_waiting())
    }
    async fn run(self: Arc<Self>) {
        loop {
            if self.closing.load(Ordering::Acquire) {
                break;
            }
            let token = Arc::new(AtomicBool::new(false));
            let next = access(&self.store, |s| {
                let id = s.next()?;
                if let Some(id) = id {
                    *self.current.lock().map_err(|_| "Fila indisponível.")? =
                        Some((id, token.clone()));
                    s.update(id, "running", 0., "Preparando exportação")?;
                }
                Ok(id)
            });
            let id = match next {
                Ok(Some(id)) => id,
                Ok(None) => {
                    self.active.store(false, Ordering::Release);
                    let waiting = access(&self.store, |s| s.next()).ok().flatten().is_some();
                    if waiting
                        && !self.closing.load(Ordering::Acquire)
                        && self
                            .active
                            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
                            .is_ok()
                    {
                        continue;
                    }
                    return;
                }
                Err(e) => {
                    self.stop_error(e);
                    break;
                }
            };
            let outcome = self.process(id, token).await;
            if let Err(message) = outcome {
                if let Err(e) = access(&self.store, |s| s.update(id, "failed", 0., &message)) {
                    self.stop_error(e);
                    break;
                }
            }
            if let Ok(mut current) = self.current.lock() {
                *current = None;
            }
        }
        self.active.store(false, Ordering::Release);
    }
    fn stop_error(&self, e: String) {
        if let Ok(mut error) = self.error.lock() {
            *error = Some(e)
        }
    }
    async fn process(self: &Arc<Self>, id: i64, token: Arc<AtomicBool>) -> Result<(), String> {
        let mut job = access(&self.store, |s| s.load(id))?;
        if let Some(stage) = job.stage.take() {
            stage.cleanup(&job.input.destination)?;
            access(&self.store, |s| s.stage(id, None))?;
        }
        let protected = access(&self.store, |s| s.protected())?;
        let mut name = job.view.output_name.clone();
        let target = job.input.destination.file(&name)?;
        let replacement = if target.exists() {
            match job.input.policy {
                Policy::Rename => {
                    let stem = Path::new(&name)
                        .file_stem()
                        .unwrap_or_default()
                        .to_string_lossy()
                        .into_owned();
                    let mut index = 2u64;
                    while job.input.destination.file(&name)?.exists() {
                        name = format!("{stem} ({index}).mp4");
                        index = index.checked_add(1).ok_or("Nomes de saída esgotados.")?;
                    }
                    access(&self.store, |s| s.output_name(id, &name))?;
                    None
                }
                Policy::Skip => {
                    access(&self.store, |s| {
                        s.update(
                            id,
                            "skipped",
                            1.,
                            "Saída existente preservada; tarefa pulada.",
                        )
                    })?;
                    return Ok(());
                }
                Policy::Ask => {
                    output::protect(&target, &protected)?;
                    let current = output::fingerprint(&target)?;
                    if job.replacement.as_ref() != Some(&current) {
                        access(&self.store, |s| {
                            if token.load(Ordering::Acquire) {
                                s.update(
                                    id,
                                    if self.closing.load(Ordering::Acquire) {
                                        "interrupted"
                                    } else {
                                        "cancelled"
                                    },
                                    0.,
                                    "Cancelado durante verificação da saída.",
                                )
                            } else {
                                s.awaiting(id, &current)
                            }
                        })?;
                        return Ok(());
                    }
                    Some(current)
                }
            }
        } else {
            None
        };
        let target = job.input.destination.file(&name)?;
        output::protect(&target, &protected)?;
        if token.load(Ordering::Acquire) {
            access(&self.store, |s| {
                s.update(
                    id,
                    if self.closing.load(Ordering::Acquire) {
                        "interrupted"
                    } else {
                        "cancelled"
                    },
                    0.,
                    "Cancelado antes de iniciar.",
                )
            })?;
            return Ok(());
        }
        let stage = Stage::create(&job.input.destination)?;
        if let Err(e) = access(&self.store, |s| s.stage(id, Some(&stage))) {
            let _ = stage.cleanup(&job.input.destination);
            return Err(e);
        }
        let this = self.clone();
        let cancel = token.clone();
        let throttle = Arc::new(Mutex::new((Instant::now(), -1f64)));
        let callback: render::Progress = Arc::new(move |progress, message| {
            let update = if let Ok(mut last) = throttle.lock() {
                if progress == 0. || progress >= 0.99 || last.0.elapsed().as_millis() >= 500 {
                    *last = (Instant::now(), progress);
                    true
                } else {
                    false
                }
            } else {
                false
            };
            if update {
                if let Err(e) = access(&this.store, |s| s.update(id, "running", progress, message))
                {
                    this.stop_error(e);
                    cancel.store(true, Ordering::Release);
                }
            }
        });
        let result = render::render(
            job.input.source.clone(),
            job.input.body,
            job.images,
            stage.dir.clone(),
            token.clone(),
            callback,
        )
        .await;
        let final_result = match result {
            Ok(_) => {
                let ready = access(&self.store, |s| {
                    if token.load(Ordering::Acquire) {
                        return Ok(false);
                    }
                    s.update(id, "publishing", 0.99, "Publicando MP4 validado")?;
                    Ok(true)
                })?;
                if !ready {
                    Err(RenderError::Cancelled)
                } else {
                    let fresh = access(&self.store, |s| s.protected())?;
                    match job.input.source.revalidate().and_then(|_| {
                        stage.publish(&job.input.destination, &name, replacement.as_ref(), &fresh)
                    }) {
                        Ok(()) => Ok(()),
                        Err(e) => Err(RenderError::Failed(e)),
                    }
                }
            }
            Err(e) => Err(e),
        };
        let cleaned = stage.cleanup(&job.input.destination);
        let (state, progress, message) = match final_result {
            Ok(()) => (
                "completed",
                1.,
                if cleaned.is_ok() {
                    "MP4 exportado e validado.".to_string()
                } else {
                    "MP4 exportado; alguns temporários próprios não puderam ser removidos.".into()
                },
            ),
            Err(RenderError::Cancelled) => (
                if self.closing.load(Ordering::Acquire) {
                    "interrupted"
                } else {
                    "cancelled"
                },
                0.,
                "Processo encerrado; nenhum MP4 parcial foi publicado. Reinício será do começo."
                    .into(),
            ),
            Err(RenderError::Failed(e)) => ("failed", 0., e),
        };
        access(&self.store, |s| {
            s.update(id, state, progress, &message)?;
            if cleaned.is_ok() {
                s.stage(id, None)?;
            }
            Ok(())
        })?;
        Ok(())
    }
}
