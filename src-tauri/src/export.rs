//! Export IPC owns all path selection. Frontend supplies only authorized IDs and validated compositions.
use super::Session;
use reels_media_core::{
    composition,
    queue::{
        runner::{access, Runner},
        Policy,
    },
    render::{self, output::Destination},
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    sync::{atomic::Ordering, Arc},
};
use tauri::State;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Selection {
    id: String,
    body: Value,
}
#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
pub enum Request {
    Status {
        offset: i64,
        #[serde(default)]
        group: Option<String>,
    },
    Diagnostic,
    PickDestination,
    Enqueue {
        jobs: Vec<Selection>,
        pattern: String,
        #[serde(default)]
        start_index: Option<i64>,
        policy: Policy,
    },
    Cancel {
        id: i64,
    },
    CancelAll {
        confirm: bool,
        include_running: bool,
    },
    Retry {
        id: i64,
    },
    RetryInterrupted,
    ConfirmReplace {
        id: i64,
        revision: i64,
    },
    ClearFinished {
        confirm: bool,
    },
    OpenFolder {
        id: i64,
    },
    Shutdown,
}
fn runner(session: &Session) -> Result<Arc<Runner>, String> {
    Ok(session
        .exports
        .lock()
        .map_err(|_| "Fila indisponível.")?
        .clone())
}
pub fn protect_library(session: &Session) {
    let paths = session.library.lock().map(|lib| lib.protected_paths());
    if let (Ok(paths), Ok(runner)) = (paths, runner(session)) {
        let _ = access(&runner.store, |store| {
            let result = store.protect_sources(&paths);
            if result.is_err() {
                if let Ok(current) = runner.current.lock() {
                    if let Some((_, token)) = current.as_ref() {
                        token.store(true, Ordering::Release)
                    }
                }
            }
            result
        });
    }
}
#[tauri::command]
pub async fn export_command(
    request: Request,
    session: State<'_, Arc<Session>>,
) -> Result<Value, String> {
    let session = session.inner().clone();
    let runner = runner(&session)?;
    match request{
  Request::Diagnostic=>Ok(json!(render::diagnostic().await)),
  Request::Shutdown=>{
   let pending=access(&runner.store,|s|s.overview(0)).map(|v|v.active.is_some()||v.waiting>0).unwrap_or(false);
   if pending{let yes=tauri::async_runtime::spawn_blocking(||rfd::MessageDialog::new().set_title("Fechar Reels Studio?").set_description("A exportação atual será interrompida e poderá ser reiniciada do começo. A fila permanece salva; resultados concluídos e originais são preservados.").set_buttons(rfd::MessageButtons::YesNo).show()==rfd::MessageDialogResult::Yes).await.map_err(|_|"Confirmação de fechamento indisponível.")?;
    if !yes{return Err("Fechamento cancelado; fila preservada.".into())}
   }
   // A failed/uninitialized queue must not prevent closing the Mission 3 session.
   if pending||runner.active.load(Ordering::Acquire){runner.pause_for_close()?;let stop=tokio::time::timeout(std::time::Duration::from_secs(15),async{while runner.active.load(Ordering::Acquire){tokio::time::sleep(std::time::Duration::from_millis(50)).await}}).await;
    if stop.is_err(){runner.closing.store(false,Ordering::Release);return Err("Aguarde o encerramento do processo antes de fechar; sessão e fila preservadas.".into())}
   }Ok(Value::Null)
  },
  Request::PickDestination=>{
   if session.destination_picker.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err(){return Err("Seletor de destino já aberto.".into())}
   struct Guard(Arc<Session>);impl Drop for Guard{fn drop(&mut self){self.0.destination_picker.store(false,Ordering::Release);}}
   tauri::async_runtime::spawn_blocking(move||{let _guard=Guard(session.clone());let picked=rfd::FileDialog::new().set_title("Pasta de exportação — Reels Studio").pick_folder();if let Some(path)=picked{let dest=Destination::authorize(&path)?;let label=dest.path.to_string_lossy().into_owned();*session.destination.lock().map_err(|_|"Destino indisponível.")?=Some(dest);Ok(json!({"label":label}))}else{Ok(Value::Null)}}).await.map_err(|_|"Falha no seletor de destino.".to_string())?
  },
  Request::Enqueue{jobs,pattern,policy,start_index}=>{
   if runner.closing.load(Ordering::Acquire){return Err("Aplicativo encerrando; fila preservada.".into())}
   if jobs.is_empty()||jobs.len()>128{return Err("Envie de 1 a 128 tarefas por chamada. Lotes maiores são enviados progressivamente pela interface.".into())}
   let diag=render::diagnostic().await;if !diag.available{return Err(diag.message)}
   let added=tauri::async_runtime::spawn_blocking({let runner=runner.clone();move||{
    let dest=session.destination.lock().map_err(|_|"Destino indisponível.")?.clone().ok_or("Escolha uma pasta de destino pelo seletor.")?;
    let mut prepared=Vec::new();let mut images=HashMap::new();let mut total=0usize;
    let protected;
    {let library=session.library.lock().map_err(|_|"Biblioteca indisponível.")?;let artwork=session.artwork.lock().map_err(|_|"Imagens indisponíveis.")?;
     protected=library.protected_paths();
     for selected in jobs{let refs=composition::document(&selected.body,false)?;for id in refs{if !images.contains_key(&id){let(bytes,_)=artwork.read(&id)?;total+=bytes.len();if total>128*1024*1024{return Err("Recursos excedem 128 MiB por envio. Divida o lote de imagens.".into())}images.insert(id,bytes);}}prepared.push((library.authorized_snapshot(&selected.id)?,selected.body));}
    }
    access(&runner.store,|s|s.enqueue_numbered(&prepared,&images,&dest,&pattern,policy,&protected,start_index))
   }}).await.map_err(|_|"Não foi possível gravar o lote na fila.".to_string())??;
   runner.start();Ok(json!({"added":added}))
  },
  other=>tauri::async_runtime::spawn_blocking(move||match other{
   Request::Status{offset,group}=>{let overview=access(&runner.store,|s|s.overview_filtered(offset,group.as_deref()))?;let error=runner.error.lock().map_err(|_|"Fila indisponível.")?.clone();Ok(json!({"overview":overview,"error":error}))},
   Request::CancelAll{confirm,include_running}=>{if !confirm{return Err("Confirme o cancelamento do lote.".into())}runner.cancel_all(include_running)?;Ok(Value::Null)},
   Request::Cancel{id}=>{runner.cancel(id)?;Ok(Value::Null)},
   Request::Retry{id}=>{access(&runner.store,|s|s.retry(id))?;runner.start();Ok(Value::Null)},
   Request::RetryInterrupted=>{access(&runner.store,|s|s.retry_interrupted())?;runner.start();Ok(Value::Null)},
   Request::ConfirmReplace{id,revision}=>{access(&runner.store,|s|s.confirm(id,revision))?;runner.start();Ok(Value::Null)},
   Request::ClearFinished{confirm}=>{if !confirm{return Err("Confirme a limpeza do histórico; arquivos exportados nunca serão apagados.".into())}access(&runner.store,|s|s.clear_finished())?;Ok(Value::Null)},
   Request::OpenFolder{id}=>{let dest=access(&runner.store,|s|s.destination(id))?;open_folder(dest)?;Ok(Value::Null)},
   _=>Err("Operação indisponível.".into())
  }).await.map_err(|_|"Falha ao acessar fila local.".to_string())?,
 }
}
#[cfg(windows)]
fn open_folder(dest: Destination) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    dest.revalidate()?;
    let system = std::path::PathBuf::from(
        std::env::var_os("WINDIR").ok_or("Windows Explorer indisponível.")?,
    );
    if !system.is_absolute() {
        return Err("Pasta do Windows inválida.".into());
    }
    let value = dest.path.to_string_lossy();
    let argument = value.strip_prefix(r"\\?\").unwrap_or(&value);
    std::process::Command::new(system.join("explorer.exe"))
        .arg(argument)
        .creation_flags(0x08000000)
        .spawn()
        .map_err(|_| "Não foi possível abrir o destino no Explorer.")?;
    Ok(())
}
#[cfg(not(windows))]
fn open_folder(_: Destination) -> Result<(), String> {
    Err("Abrir pasta exige o aplicativo Windows. O resultado permanece na pasta autorizada.".into())
}
