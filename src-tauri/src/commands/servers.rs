//! Tauri commands for the configured meeting servers.
//!
//! Thin wrappers only: the store, the migration and every rule live in
//! `src-tauri/src/servers.rs`. Secrets stay in Rust — the view these commands
//! return carries `api_secret_configured`, never the value.

use tauri::AppHandle;

use super::invites::is_local_network_url;
use crate::servers::{self, ServerBook, ServerBookView, ServerInput};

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
pub async fn delete_server(app: AppHandle, server_id: String) -> Result<ServerBookView, String> {
    let mut book = servers::load(&app)?;
    book.remove(&server_id)?;
    servers::save(&app, &book)?;
    Ok(view(&book))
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
