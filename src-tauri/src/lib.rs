mod export;
mod persistence;
use reels_media_core::{
    artwork::{Artwork, ArtworkCatalog},
    probe, ImportBatch, Library, Scanner,
};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tauri::{Manager, State};

struct Session {
    library: Mutex<Library>,
    exports: Mutex<Arc<reels_media_core::queue::runner::Runner>>,
    destination: Mutex<Option<reels_media_core::render::output::Destination>>,
    destination_picker: AtomicBool,
    store: Mutex<Result<reels_media_core::storage::Store, String>>,
    artwork: Mutex<ArtworkCatalog>,
    artwork_picker: AtomicBool,
    artwork_gate: Arc<tokio::sync::Semaphore>,
    scanner: Mutex<Option<Scanner>>,
    importing: AtomicBool,
    probe_gate: tokio::sync::Semaphore,
    preview_gate: Arc<tokio::sync::Semaphore>,
    thumbnail_gate: tokio::sync::Semaphore,
}
impl Default for Session {
    fn default() -> Self {
        Self {
            library: Mutex::new(Library::default()),
            exports: Mutex::new(reels_media_core::queue::runner::Runner::new(Err(
                "Fila ainda não inicializada.".into(),
            ))),
            destination: Mutex::new(None),
            destination_picker: AtomicBool::new(false),
            store: Mutex::new(Err("Armazenamento ainda não inicializado.".into())),
            artwork: Mutex::new(ArtworkCatalog::default()),
            artwork_picker: AtomicBool::new(false),
            artwork_gate: Arc::new(tokio::sync::Semaphore::new(2)),
            scanner: Mutex::new(None),
            importing: AtomicBool::new(false),
            probe_gate: tokio::sync::Semaphore::new(1),
            preview_gate: Arc::new(tokio::sync::Semaphore::new(2)),
            thumbnail_gate: tokio::sync::Semaphore::new(1),
        }
    }
}
struct ImportGuard(Arc<Session>);
impl Drop for ImportGuard {
    fn drop(&mut self) {
        self.0.importing.store(false, Ordering::Release);
    }
}
#[tauri::command]
async fn probe_status(session: State<'_, Arc<Session>>) -> Result<probe::Diagnostic, String> {
    let session = session.inner().clone();
    let _permit = session
        .probe_gate
        .acquire()
        .await
        .map_err(|_| "Sessão indisponível.".to_string())?;
    Ok(probe::diagnostic().await)
}

#[tauri::command]
async fn begin_import(folder: bool, session: State<'_, Arc<Session>>) -> Result<bool, String> {
    let session = session.inner().clone();
    if session
        .importing
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("Uma importação já está em andamento.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = ImportGuard(session.clone());
        if session
            .scanner
            .lock()
            .map_err(|_| "Falha na sessão.")?
            .is_some()
        {
            return Err("Conclua a importação anterior.".into());
        }
        let dialog = rfd::FileDialog::new().set_title("Importar vídeos — Reels Studio");
        let paths = if folder {
            dialog.pick_folder().map(|p| vec![p])
        } else {
            dialog
                .add_filter(
                    "Vídeos",
                    &[
                        "mp4", "mov", "m4v", "mkv", "webm", "avi", "mpeg", "mpg", "ts", "mts",
                        "m2ts", "ogv", "wmv", "flv",
                    ],
                )
                .pick_files()
        };
        match paths {
            Some(paths) => {
                *session.scanner.lock().map_err(|_| "Falha na sessão.")? =
                    Some(Scanner::new(paths));
                Ok(true)
            }
            None => Ok(false),
        }
    })
    .await
    .map_err(|_| "Falha ao abrir seletor nativo.".to_string())?
}
#[tauri::command]
async fn import_next(session: State<'_, Arc<Session>>) -> Result<ImportBatch, String> {
    let session = session.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut scanner = session.scanner.lock().map_err(|_| "Falha na sessão.")?;
        let mut library = session.library.lock().map_err(|_| "Falha na sessão.")?;
        let batch = scanner
            .as_mut()
            .ok_or("Não há importação ativa.")?
            .next(&mut library);
        if batch.done {
            *scanner = None;
        }
        drop(library);
        export::protect_library(&session);
        Ok(batch)
    })
    .await
    .map_err(|_| "Falha ao descobrir arquivos.".to_string())?
}
#[tauri::command]
async fn analyze_video(
    id: String,
    session: State<'_, Arc<Session>>,
) -> Result<probe::Metadata, String> {
    let _permit = session
        .probe_gate
        .try_acquire()
        .map_err(|_| "Outra análise está em andamento.")?;
    let file = session
        .library
        .lock()
        .map_err(|_| "Falha na sessão.")?
        .get(&id)?;
    let binary = probe::find_ffprobe()?;
    probe::analyze(&file, &binary).await
}
#[tauri::command]
async fn remove_video(id: String, session: State<'_, Arc<Session>>) -> Result<(), String> {
    session
        .library
        .lock()
        .map_err(|_| "Falha na sessão.")?
        .remove(&id)
}

#[tauri::command]
async fn thumbnail_video(id: String, session: State<'_, Arc<Session>>) -> Result<Vec<u8>, String> {
    let _permit = session
        .thumbnail_gate
        .try_acquire()
        .map_err(|_| "Outra miniatura está sendo preparada.")?;
    let file = session
        .library
        .lock()
        .map_err(|_| "Falha na sessão.")?
        .get(&id)?;
    let binary = reels_media_core::render::find_ffmpeg()?;
    let bytes = reels_media_core::thumbnail::extract(&file, &binary).await?;
    // Removal during decoding revokes delivery too.
    session
        .library
        .lock()
        .map_err(|_| "Falha na sessão.")?
        .get(&id)?;
    Ok(bytes)
}

struct ArtworkGuard(Arc<Session>);
impl Drop for ArtworkGuard {
    fn drop(&mut self) {
        self.0.artwork_picker.store(false, Ordering::Release);
    }
}
#[tauri::command]
async fn import_artwork(session: State<'_, Arc<Session>>) -> Result<Option<Artwork>, String> {
    let session = session.inner().clone();
    if session
        .artwork_picker
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("Uma seleção de imagem já está aberta.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = ArtworkGuard(session.clone());
        let path = rfd::FileDialog::new()
            .set_title("Selecionar imagem própria — Reels Studio")
            .add_filter("PNG ou JPEG", &["png", "jpg", "jpeg"])
            .pick_file();
        match path {
            Some(path) => session
                .artwork
                .lock()
                .map_err(|_| "Falha na sessão.")?
                .register(&path)
                .map(Some),
            None => Ok(None),
        }
    })
    .await
    .map_err(|_| "Falha ao selecionar imagem.".to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Arc::new(Session::default()))
        .setup(|app| {
            let state = app.state::<Arc<Session>>();
            *state
                .store
                .lock()
                .map_err(|_| "Falha ao iniciar armazenamento")? =
                persistence::initialize(app.handle());
            *state.exports.lock().map_err(|_| "Fila indisponível")? =
                reels_media_core::queue::runner::Runner::new(
                    persistence::data_dir(app.handle()).and_then(|dir| {
                        reels_media_core::queue::QueueStore::open(&dir.join("queue.sqlite3"))
                    }),
                );
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            probe_status,
            begin_import,
            import_next,
            analyze_video,
            remove_video,
            thumbnail_video,
            import_artwork,
            persistence::storage_command,
            export::export_command
        ])
        .register_asynchronous_uri_scheme_protocol("artwork", |context, request, responder| {
            let session = context.app_handle().state::<Arc<Session>>().inner().clone();
            tauri::async_runtime::spawn(async move {
                let permit = session.artwork_gate.clone().acquire_owned().await;
                tauri::async_runtime::spawn_blocking(move || {
                    let response = (|| -> Result<tauri::http::Response<Vec<u8>>, String> {
                        let _permit = permit.map_err(|_| "Muitas leituras simultâneas.")?;
                        let origin = request
                            .headers()
                            .get("origin")
                            .and_then(|v| v.to_str().ok())
                            .unwrap_or("http://tauri.localhost");
                        if !matches!(
                            origin,
                            "http://tauri.localhost"
                                | "tauri://localhost"
                                | "http://127.0.0.1:1420"
                        ) || request.method() != tauri::http::Method::GET
                        {
                            return Err("Origem ou método não permitido.".into());
                        }
                        let (bytes, mime) = session
                            .artwork
                            .lock()
                            .map_err(|_| "Falha na sessão.")?
                            .read(request.uri().path().trim_start_matches('/'))?;
                        tauri::http::Response::builder()
                            .header("Content-Type", mime)
                            .header("Access-Control-Allow-Origin", origin)
                            .header("Cache-Control", "no-store")
                            .header("X-Content-Type-Options", "nosniff")
                            .body(bytes)
                            .map_err(|_| "Resposta inválida.".into())
                    })();
                    responder.respond(response.unwrap_or_else(|_| {
                        tauri::http::Response::builder()
                            .status(404)
                            .header("Cache-Control", "no-store")
                            .body(Vec::new())
                            .unwrap()
                    }));
                });
            });
        })
        .register_asynchronous_uri_scheme_protocol("media", |context, request, responder| {
            let session = context.app_handle().state::<Arc<Session>>().inner().clone();
            let permit = session.preview_gate.clone().try_acquire_owned();
            tauri::async_runtime::spawn_blocking(move || {
                let response = (|| -> Result<tauri::http::Response<Vec<u8>>, String> {
                    let _permit = permit.map_err(|_| "Muitas leituras simultâneas.")?;
                    let origin = request
                        .headers()
                        .get("origin")
                        .and_then(|v| v.to_str().ok())
                        .unwrap_or("http://tauri.localhost");
                    if !matches!(
                        origin,
                        "http://tauri.localhost" | "tauri://localhost" | "http://127.0.0.1:1420"
                    ) {
                        return Err("Origem não autorizada.".into());
                    }
                    if request.method() != tauri::http::Method::GET
                        && request.method() != tauri::http::Method::HEAD
                    {
                        return Err("Método não permitido.".into());
                    }
                    let id = request.uri().path().trim_start_matches('/');
                    let file = session
                        .library
                        .lock()
                        .map_err(|_| "Falha na sessão.")?
                        .get(id)?;
                    let ext = file
                        .path
                        .extension()
                        .and_then(|v| v.to_str())
                        .unwrap_or("")
                        .to_ascii_lowercase();
                    let mime = match ext.as_str() {
                        "mp4" | "m4v" => "video/mp4",
                        "webm" => "video/webm",
                        "mov" => "video/quicktime",
                        "ogv" => "video/ogg",
                        _ => return Err("Contêiner sem prévia no navegador.".into()),
                    };
                    let mut builder = tauri::http::Response::builder()
                        .header("Content-Type", mime)
                        .header("Accept-Ranges", "bytes")
                        .header("Access-Control-Allow-Origin", origin)
                        .header("Cache-Control", "no-store")
                        .header("X-Content-Type-Options", "nosniff");
                    if request.method() == tauri::http::Method::HEAD {
                        return builder
                            .header("Content-Length", file.view.size)
                            .body(Vec::new())
                            .map_err(|_| "Resposta inválida.".into());
                    }
                    let range = request.headers().get("range").and_then(|v| v.to_str().ok());
                    let (bytes, start, end, partial) =
                        reels_media_core::read_preview(&file, range)?;
                    if partial {
                        builder = builder.status(206).header(
                            "Content-Range",
                            format!("bytes {}-{}/{}", start, end, file.view.size),
                        );
                    }
                    builder
                        .header("Content-Length", bytes.len())
                        .body(bytes)
                        .map_err(|_| "Resposta inválida.".into())
                })();
                responder.respond(response.unwrap_or_else(|_| {
                    tauri::http::Response::builder()
                        .status(416)
                        .header("Cache-Control", "no-store")
                        .body(Vec::new())
                        .unwrap()
                }));
            });
        })
        .run(tauri::generate_context!())
        .expect("Não foi possível iniciar o Reels Studio");
}
