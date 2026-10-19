use super::Session;
use reels_media_core::{composition, storage::Store};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{collections::HashMap, sync::Arc};
use tauri::{Manager, State};
#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
pub enum Request {
    List,
    Save {
        id: Option<i64>,
        revision: Option<i64>,
        name: String,
        body: Value,
    },
    Load {
        id: i64,
    },
    Rename {
        id: i64,
        revision: i64,
        name: String,
    },
    Duplicate {
        id: i64,
        revision: i64,
        name: String,
    },
    Delete {
        id: i64,
        revision: i64,
    },
    SaveSession {
        body: Value,
    },
    RestoreSession {
        previous: bool,
    },
}
pub fn data_dir(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|_| "Diretório privado do aplicativo indisponível.")?;
    if dir.exists()
        && std::fs::symlink_metadata(&dir)
            .map_err(|_| "Armazenamento inacessível.")?
            .file_type()
            .is_symlink()
    {
        return Err("Diretório de dados não pode ser link.".into());
    }
    std::fs::create_dir_all(&dir)
        .map_err(|_| "Não foi possível criar armazenamento local. Verifique permissão/espaço.")?;
    Ok(dir)
}
pub fn initialize(app: &tauri::AppHandle) -> Result<Store, String> {
    Store::open(&data_dir(app)?.join("studio.sqlite3"))
}
#[tauri::command]
pub async fn storage_command(
    request: Request,
    session: State<'_, Arc<Session>>,
) -> Result<Value, String> {
    let session = session.inner().clone();
    tauri::async_runtime::spawn_blocking(move || execute(request, &session))
        .await
        .map_err(|_| {
            "Falha ao acessar armazenamento local; dados anteriores preservados.".to_string()
        })?
}
fn execute(request: Request, session: &Session) -> Result<Value, String> {
    let mut guard = session
        .store
        .lock()
        .map_err(|_| "Armazenamento indisponível.")?;
    let store = guard.as_mut().map_err(|e| e.clone())?;
    match request {
        Request::List => Ok(json!({"models":store.list()?,"hasSession":store.has_session()?})),
        Request::Save {
            id,
            revision,
            name,
            body,
        } => {
            if id.is_some_and(|n| n <= 0) {
                return Err("ID de modelo inválido.".into());
            }
            let images = resources(&body, false, session)?;
            Ok(json!(store.save(id, revision, &name, body, images, &[])?))
        }
        Request::SaveSession { body } => {
            let images = resources(&body, true, session)?;
            let videos = session
                .library
                .lock()
                .map_err(|_| "Sessão indisponível.")?
                .snapshot();
            Ok(json!(store.save(
                Some(0),
                None,
                "Última sessão",
                body,
                images,
                &videos
            )?))
        }
        Request::Rename { id, revision, name } => {
            store.rename(id, revision, &name)?;
            Ok(Value::Null)
        }
        Request::Duplicate { id, revision, name } => {
            Ok(json!(store.duplicate(id, revision, &name)?))
        }
        Request::Delete { id, revision } => {
            store.delete(id, revision)?;
            Ok(Value::Null)
        }
        Request::Load { id } => {
            if id <= 0 {
                return Err("ID de modelo inválido.".into());
            }
            load(store, id, session, false)
        }
        Request::RestoreSession { previous } => {
            load(store, if previous { -1 } else { 0 }, session, true)
        }
    }
}
fn resources(
    body: &Value,
    is_session: bool,
    session: &Session,
) -> Result<HashMap<String, Vec<u8>>, String> {
    let refs = composition::document(body, is_session)?;
    let artwork = session
        .artwork
        .lock()
        .map_err(|_| "Recursos indisponíveis.")?;
    let mut images = HashMap::new();
    let mut total = 0usize;
    for id in refs {
        let (bytes, _) = artwork.read(&id)?;
        total = total.saturating_add(bytes.len());
        if total > 128 * 1024 * 1024 {
            return Err("Recursos da sessão excedem 128 MiB.".into());
        }
        images.insert(id, bytes);
    }
    Ok(images)
}
fn load(store: &Store, id: i64, session: &Session, is_session: bool) -> Result<Value, String> {
    let mut loaded = store.load(id)?;
    let mut mapping = HashMap::new();
    let mut assets = Vec::new();
    {
        let mut artwork = session
            .artwork
            .lock()
            .map_err(|_| "Recursos indisponíveis.")?;
        for (key, bytes) in loaded.images {
            let asset = artwork.register_bytes(bytes)?;
            mapping.insert(key, asset.id.clone());
            assets.push(asset);
        }
    }
    composition::remap_images(&mut loaded.body, &mapping, is_session);
    let mut entries = Vec::new();
    let mut warnings = Vec::new();
    if is_session {
        let (restored, ids, errors) = session
            .library
            .lock()
            .map_err(|_| "Sessão indisponível.")?
            .restore_saved(&loaded.videos);
        super::export::protect_library(session);
        entries = restored;
        warnings = errors;
        let applied = loaded.body["applied"].as_object().unwrap();
        loaded.body["applied"] = json!(applied
            .iter()
            .filter_map(|(old, c)| ids.get(old).map(|new| (new.clone(), c.clone())))
            .collect::<serde_json::Map<String, Value>>());
        loaded.body["selected"] = json!(loaded.body["selected"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|id| ids.get(id.as_str().unwrap()))
            .collect::<Vec<_>>());
        loaded.body["activeId"] =
            json!(loaded.body["activeId"].as_str().and_then(|id| ids.get(id)));
    }
    Ok(json!({"body":loaded.body,"assets":assets,"entries":entries,"warnings":warnings}))
}
