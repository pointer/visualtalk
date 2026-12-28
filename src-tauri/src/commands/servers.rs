//! Tauri commands for the configured meeting servers.
//!
//! Thin wrappers only: the store, the migration and every rule live in
//! `src-tauri/src/servers.rs`. Secrets stay in Rust — the view these commands
//! return carries `api_secret_configured`, never the value.

use tauri::{AppHandle, State};

use super::invites::is_local_network_url;
use crate::servers::{self, RemovedServer, ServerBook, ServerBookView, ServerInput};
use crate::state::AppState;

/// The book as the webview may see it: the LAN-only advisory is computed here
/// because that rule belongs to the invitations (`is_local_network_url`).
fn view(book: &ServerBook) -> ServerBookView {
    book.view(is_local_network_url)
}

#[tauri::command]
pub async fn list_servers(app: AppHandle) -> Result<ServerBookView, String> {
    let book = servers::load(&app)?;
    Ok(view(&book))
}

/// Add a server (`server.id: null`) or update one. A blank API secret keeps the
/// stored one, so editing the name or URL never requires re-typing it.
#[tauri::command]
pub async fn save_server(app: AppHandle, server: ServerInput) -> Result<ServerBookView, String> {
    let mut book = servers::load(&app)?;
    book.upsert(server)?;
    servers::save(&app, &book)?;
    Ok(view(&book))
}

#[tauri::command]
pub async fn delete_server(
    app: AppHandle,
    state: State<'_, AppState>,
    server_id: String,
) -> Result<ServerBookView, String> {
    let mut book = servers::load(&app)?;
    // Remember what is about to be removed — in Rust only — so `restore_server`
    // can undo the delete; the API secret never travels to the webview.
    let removed = book.servers.iter().find(|s| s.id == server_id).cloned();
    let was_default = book.default_server_id == server_id;
    book.remove(&server_id)?;
    if let Some(profile) = removed {
        if let Ok(mut slot) = state.last_removed_server.lock() {
            *slot = Some(RemovedServer {
                profile,
                was_default,
            });
        }
    }
    servers::save(&app, &book)?;
    Ok(view(&book))
}

/// Undo of the last `delete_server`: put the removed profile back, default and
/// all. One-shot — the slot is emptied, so a second Undo is refused.
#[tauri::command]
pub async fn restore_server(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ServerBookView, String> {
    let mut book = servers::load(&app)?;
    let removed = {
        let mut slot = state
            .last_removed_server
            .lock()
            .map_err(|_| "Failed to read the last deleted server.".to_string())?;
        slot.take()
    }
    .ok_or_else(|| "Nothing to restore.".to_string())?;
    book.restore(removed)?;
    servers::save(&app, &book)?;
    Ok(view(&book))
}

/// Check the credentials typed in the add/edit dialog without saving them: does
/// a LiveKit server really answer for this URL, key and secret?
///
/// A blank `api_secret` on an existing server (`id`) uses the stored one, which
/// is what the edit dialog shows (it never displays the secret).
#[tauri::command]
pub async fn test_server(app: AppHandle, server: ServerInput) -> Result<(), String> {
    let book = servers::load(&app)?;
    let url = server.url.trim().to_string();
    if url.is_empty() {
        return Err("Enter the server URL.".to_string());
    }
    let api_key = server.api_key.trim().to_string();
    if api_key.is_empty() {
        return Err("Enter the API key.".to_string());
    }
    let api_secret = book.secret_for(server.id.as_deref(), &server.api_secret)?;
    servers::probe(&url, &api_key, &api_secret).await
}

#[tauri::command]
pub async fn set_default_server(
    app: AppHandle,
    server_id: String,
) -> Result<ServerBookView, String> {
    let mut book = servers::load(&app)?;
    book.set_default(&server_id)?;
    servers::save(&app, &book)?;
    Ok(view(&book))
}

/// The identity used for host tokens ("Your identity" in the old form).
#[tauri::command]
pub async fn set_server_identity(
    app: AppHandle,
    identity: String,
) -> Result<ServerBookView, String> {
    let mut book = servers::load(&app)?;
    book.identity = identity.trim().to_string();
    servers::save(&app, &book)?;
    Ok(view(&book))
}
