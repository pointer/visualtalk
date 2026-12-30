//! Configured meeting servers — the LiveKit deployments the organizer can use.
//!
//! VisualTalk is bring-your-own-server, and an organizer may legitimately hold
//! more than one: the local Docker stack on their desk, LiveKit Cloud, an
//! on-prem appliance. This module is the single store for them. What earlier
//! builds kept as the *only* server (one record under `livekit_config` in
//! `livekit.json`) is now the first profile of a [`ServerBook`]; the legacy
//! record is read once for migration and never written again.
//!
//! Everything that needs credentials — token minting, invitations, egress, host
//! controls — resolves through [`ServerBook::resolve`] (an explicit choice) or
//! [`ServerBook::resolve_for_url`] (a meeting already in flight). No other
//! module reads the store directly.
//!
//! API secrets never leave Rust: [`ServerBookView`] reports
//! `api_secret_configured` instead of the value (docs/decisions/0004).

use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

/// Store file holding the user's own server configuration.
///
/// This must **not** be `settings.json`: that file is owned by `AppData`
/// (`settings.rs`), which rewrites it wholesale with `fs::write`. Sharing one
/// file between the two writers silently wiped the saved server whenever a
/// note or profile field was saved.
pub(crate) const STORE_FILE: &str = "livekit.json";
/// Key holding the [`ServerBook`] — the current shape.
pub(crate) const SERVER_BOOK_KEY: &str = "server_book";
/// Key holding the single server earlier builds wrote. Read for migration,
/// never written (a downgrade still finds its server where it left it).
pub(crate) const LEGACY_SETTINGS_KEY: &str = "livekit_config";

/// Shown when no usable server is configured, or the chosen one is gone.
///
/// VisualTalk ships **no** default server and **no** embedded credentials, and
/// never routes meetings through infrastructure operated by the licensor.
pub const NO_SERVER_CONFIGURED: &str = "No meeting server configured. Open Settings → Servers \
     and enter your own server URL, API key and API secret. VisualTalk provides no built-in server: \
     your audio, video and chat travel only to the server you choose.";

/// One configured LiveKit deployment with its credentials.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ServerProfile {
    pub id: String,
    pub name: String,
    pub url: String,
    pub api_key: String,
    pub api_secret: String,
    /// Optional external guest-token issuer (`packages/guest-token-issuer`,
    /// ADR 0006). Empty — the default — means the app mints a signed LiveKit
    /// token per guest and every invite link admits exactly one guest.
    #[serde(default)]
    pub token_issuer_url: String,
}

impl ServerProfile {
    /// A profile can only mint tokens when all three credential fields are set.
    pub fn is_usable(&self) -> bool {
        !self.url.trim().is_empty()
            && !self.api_key.trim().is_empty()
            && !self.api_secret.trim().is_empty()
    }
}

/// A deleted server kept in memory so the UI can offer an Undo.
///
/// The profile (with its API secret) never leaves Rust — the Undo is a command
/// that puts it back, not data the webview could re-submit (ADR 0024).
#[derive(Debug, Clone)]
pub struct RemovedServer {
    pub profile: ServerProfile,
    /// Whether it was the default server when it was removed.
    pub was_default: bool,
}

/// The servers the user has configured, plus which one is the default.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ServerBook {
    /// Name used for host tokens (the old "Your identity" field). Kept once
    /// for the whole book: it is the user's identity, not a server property.
    #[serde(default)]
    pub identity: String,
    #[serde(default)]
    pub default_server_id: String,
    #[serde(default)]
    pub servers: Vec<ServerProfile>,
}

/// The single-server shape earlier builds stored under `livekit_config`.
#[derive(Debug, Default, Deserialize)]
struct LegacySettings {
    #[serde(default)]
    url: String,
    #[serde(default)]
    api_key: String,
    #[serde(default)]
    api_secret: String,
    #[serde(default)]
    identity: String,
    #[serde(default)]
    token_issuer_url: String,
}

/// What `save_server` accepts: the editable fields. `id: None` adds a server.
#[derive(Debug, Deserialize)]
pub struct ServerInput {
    #[serde(default)]
    pub id: Option<String>,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub api_key: String,
    #[serde(default)]
    pub api_secret: String,
    #[serde(default)]
    pub token_issuer_url: String,
}

/// One server as the webview sees it — never the secret.
#[derive(Debug, Serialize)]
pub struct ServerView {
    pub id: String,
    pub name: String,
    pub url: String,
    pub api_key: String,
    pub api_secret_configured: bool,
    pub token_issuer_url: String,
    pub is_default: bool,
    /// True when the URL is only reachable from this machine's own network, so
    /// an invitation minted from it can never be used by a remote guest.
    pub local_network_only: bool,
}

/// What the Settings screen and the Schedule picker both read.
#[derive(Debug, Serialize)]
pub struct ServerBookView {
    pub identity: String,
    pub default_server_id: String,
    pub servers: Vec<ServerView>,
}

impl ServerBook {
    /// The profile new meetings use when none is named: the saved default, or
    /// the first server when the default id is stale.
    pub fn default_profile(&self) -> Option<&ServerProfile> {
        self.servers
            .iter()
            .find(|s| s.id == self.default_server_id)
            .or_else(|| self.servers.first())
    }

    /// The profile a command asked for (`None` = the default), or the reason it
    /// cannot be used.
    pub fn resolve(&self, server_id: Option<&str>) -> Result<&ServerProfile, String> {
        let profile = match server_id.map(str::trim).filter(|id| !id.is_empty()) {
            Some(id) => self.servers.iter().find(|s| s.id == id).ok_or_else(|| {
                "That meeting server is no longer configured. Choose another one in Settings → \
                 Servers."
                    .to_string()
            })?,
            None => self
                .default_profile()
                .ok_or_else(|| NO_SERVER_CONFIGURED.to_string())?,
        };
        if !profile.is_usable() {
            return Err(NO_SERVER_CONFIGURED.to_string());
        }
        Ok(profile)
    }

    /// The configured server a meeting on `room_url` runs on.
    ///
    /// An empty URL means "the caller never learned the meeting's server", so
    /// the default stands in for it (the pre-multi-server behaviour). A URL
    /// that matches no usable profile answers `None` — never a *different*
    /// deployment, which is what keeps a guest with their own server from
    /// administering, recording or streaming someone else's room.
    pub fn resolve_for_url(&self, room_url: &str) -> Option<&ServerProfile> {
        if room_url.trim().is_empty() {
            return self.default_profile().filter(|s| s.is_usable());
        }
        self.servers
            .iter()
            .find(|s| s.is_usable() && same_server(&s.url, room_url))
    }

    /// Add a server (`input.id: None`) or update one in place.
    ///
    /// The form never receives the stored secret back, so a blank submission
    /// keeps it — the same rule the single-server form used.
    pub fn upsert(&mut self, input: ServerInput) -> Result<(), String> {
        let url = input.url.trim().to_string();
        if url.is_empty() {
            return Err("Enter the server URL.".to_string());
        }
        let api_key = input.api_key.trim().to_string();
        if api_key.is_empty() {
            return Err("Enter the API key.".to_string());
        }
        let name = if input.name.trim().is_empty() {
            suggested_name(&url)
        } else {
            input.name.trim().to_string()
        };
        let token_issuer_url = input.token_issuer_url.trim().to_string();

        let existing_id = input
            .id
            .as_deref()
            .map(str::trim)
            .filter(|id| !id.is_empty());
        let stored_secret = existing_id
            .and_then(|id| self.servers.iter().find(|s| s.id == id))
            .map(|s| s.api_secret.clone());
        let api_secret = resolve_api_secret(stored_secret.as_deref(), &input.api_secret)?;

        match existing_id {
            Some(id) => {
                let profile = self
                    .servers
                    .iter_mut()
                    .find(|s| s.id == id)
                    .ok_or_else(|| "That meeting server is no longer configured.".to_string())?;
                profile.name = name;
                profile.url = url;
                profile.api_key = api_key;
                profile.api_secret = api_secret;
                profile.token_issuer_url = token_issuer_url;
            }
            None => {
                let id = self.fresh_id();
                self.servers.push(ServerProfile {
                    id: id.clone(),
                    name,
                    url,
                    api_key,
                    api_secret,
                    token_issuer_url,
                });
                // The first server added becomes the default; a book whose
                // default id is stale or empty is repaired here too.
                if !self.servers.iter().any(|s| s.id == self.default_server_id) {
                    self.default_server_id = id;
                }
            }
        }
        Ok(())
    }

    /// Remove a server; the default moves to the first remaining one.
    pub fn remove(&mut self, server_id: &str) -> Result<(), String> {
        let before = self.servers.len();
        self.servers.retain(|s| s.id != server_id);
        if self.servers.len() == before {
            return Err("That meeting server is no longer configured.".to_string());
        }
        if !self.servers.iter().any(|s| s.id == self.default_server_id) {
            self.default_server_id = self
                .servers
                .first()
                .map(|s| s.id.clone())
                .unwrap_or_default();
        }
        Ok(())
    }

    /// Undo of a [`ServerBook::remove`]: put the profile back (and make it the
    /// default again when it was one).
    pub fn restore(&mut self, removed: RemovedServer) -> Result<(), String> {
        if self.servers.iter().any(|s| s.id == removed.profile.id) {
            return Err("That meeting server is already configured.".to_string());
        }
        let id = removed.profile.id.clone();
        self.servers.push(removed.profile);
        if removed.was_default || self.default_server_id.trim().is_empty() {
            self.default_server_id = id;
        }
        Ok(())
    }

    /// The API secret to use for `server_id` when the caller submitted a blank
    /// one — the edit dialog never shows the stored secret.
    pub fn secret_for(&self, server_id: Option<&str>, submitted: &str) -> Result<String, String> {
        let stored = server_id
            .and_then(|id| self.servers.iter().find(|s| s.id == id))
            .map(|s| s.api_secret.clone());
        resolve_api_secret(stored.as_deref(), submitted)
    }

    /// Make `server_id` the default, or explain that it does not exist.
    pub fn set_default(&mut self, server_id: &str) -> Result<(), String> {
        if !self.servers.iter().any(|s| s.id == server_id) {
            return Err("That meeting server is no longer configured.".to_string());
        }
        self.default_server_id = server_id.to_string();
        Ok(())
    }

    /// The webview-facing projection. `is_local` is injected so the invite rule
    /// (`is_local_network_url`, owned by the invites module) stays in one place.
    pub fn view(&self, is_local: impl Fn(&str) -> bool) -> ServerBookView {
        let default_id = self
            .default_profile()
            .map(|p| p.id.clone())
            .unwrap_or_default();
        ServerBookView {
            identity: self.identity.clone(),
            default_server_id: default_id.clone(),
            servers: self
                .servers
                .iter()
                .map(|p| ServerView {
                    id: p.id.clone(),
                    name: p.name.clone(),
                    url: p.url.clone(),
                    api_key: p.api_key.clone(),
                    api_secret_configured: !p.api_secret.trim().is_empty(),
                    token_issuer_url: p.token_issuer_url.clone(),
                    is_default: p.id == default_id,
                    local_network_only: is_local(&p.url),
                })
                .collect(),
        }
    }

    /// Convert the single-server record an earlier build saved.
    ///
    /// A record that only ever carried the identity keeps that identity and
    /// produces no phantom server row.
    fn from_legacy(legacy: LegacySettings) -> Self {
        let identity = legacy.identity.trim().to_string();
        if legacy.url.trim().is_empty()
            && legacy.api_key.trim().is_empty()
            && legacy.api_secret.trim().is_empty()
        {
            return ServerBook {
                identity,
                ..Default::default()
            };
        }
        let profile = ServerProfile {
            id: "srv-default".to_string(),
            name: suggested_name(&legacy.url),
            url: legacy.url.trim().to_string(),
            api_key: legacy.api_key.trim().to_string(),
            api_secret: legacy.api_secret.trim().to_string(),
            token_issuer_url: legacy.token_issuer_url.trim().to_string(),
        };
        ServerBook {
            identity,
            default_server_id: profile.id.clone(),
            servers: vec![profile],
        }
    }

    fn fresh_id(&self) -> String {
        loop {
            let candidate = format!("srv-{:08x}", rand::random::<u32>());
            if !self.servers.iter().any(|s| s.id == candidate) {
                return candidate;
            }
        }
    }
}

/// Uses the submitted secret, or keeps the stored one when the submission is
/// blank. Never resolves to an empty secret: signing would then fail later,
/// far from the field the user actually left empty.
fn resolve_api_secret(stored: Option<&str>, submitted: &str) -> Result<String, String> {
    if !submitted.trim().is_empty() {
        return Ok(submitted.trim().to_string());
    }
    stored
        .map(str::trim)
        .filter(|secret| !secret.is_empty())
        .map(str::to_string)
        .ok_or_else(|| "Enter the LiveKit API secret; none is stored yet.".to_string())
}

/// A readable default name for a server the user added without one.
pub(crate) fn suggested_name(url: &str) -> String {
    let Ok(parsed) = url::Url::parse(url.trim()) else {
        return "Meeting server".to_string();
    };
    let Some(host) = parsed.host_str() else {
        return "Meeting server".to_string();
    };
    let host = host.to_ascii_lowercase();
    if host.ends_with(".livekit.cloud") || host == "livekit.cloud" {
        return "LiveKit Cloud".to_string();
    }
    if host == "localhost" || host == "127.0.0.1" || host == "::1" {
        return "Local server".to_string();
    }
    host
}

/// Load the server book, migrating the legacy single-server record on first use.
///
/// The legacy key is left in place (copy-only, like the `settings.json`
/// migration in `lib.rs`), so an older build still finds its server.
pub(crate) fn load(app: &AppHandle) -> Result<ServerBook, String> {
    let store = app.store(STORE_FILE).map_err(|e| e.to_string())?;
    if let Some(value) = store.get(SERVER_BOOK_KEY) {
        return serde_json::from_value(value).map_err(|e| e.to_string());
    }
    let legacy = store
        .get(LEGACY_SETTINGS_KEY)
        .and_then(|value| serde_json::from_value::<LegacySettings>(value).ok());
    let Some(legacy) = legacy else {
        return Ok(ServerBook::default());
    };
    let book = ServerBook::from_legacy(legacy);
    store.set(
        SERVER_BOOK_KEY,
        serde_json::to_value(&book).map_err(|e| e.to_string())?,
    );
    let _ = store.save();
    Ok(book)
}

pub(crate) fn save(app: &AppHandle, book: &ServerBook) -> Result<(), String> {
    let store = app.store(STORE_FILE).map_err(|e| e.to_string())?;
    store.set(
        SERVER_BOOK_KEY,
        serde_json::to_value(book).map_err(|e| e.to_string())?,
    );
    store.save().map_err(|e| e.to_string())
}

/// Check that a server answers with the given credentials.
///
/// One authenticated LiveKit HTTP API call (list rooms — cheap and harmless)
/// proves that the URL (scheme included), the API key and the secret all work,
/// so a typo is caught in the dialog instead of in a failed meeting.
///
/// The request is a plain Twirp POST signed the way `livekit_api` signs one,
/// not `RoomClient::list_rooms`: the LiveKit server answers a wrong API key
/// (`401 invalid API key`) and a wrong secret (`401 invalid authorization
/// token: … signature is invalid`) as *text*, which the wrapper cannot decode
/// and reports as "error decoding response body" (field report 2026-12-30).
/// Reading the status and the body lets the dialog name the actual mistake.
pub async fn probe(url: &str, api_key: &str, api_secret: &str) -> Result<(), String> {
    let host = crate::egress::api_url_from_ws(url);
    if !(host.starts_with("http://") || host.starts_with("https://")) {
        return Err("Enter the server URL (ws:// or wss://).".to_string());
    }
    let token = livekit_api::access_token::AccessToken::with_api_key(api_key, api_secret)
        .with_grants(livekit_api::access_token::VideoGrants {
            room_list: true,
            ..Default::default()
        })
        .to_jwt()
        .map_err(|e| format!("The API key or secret cannot sign a request: {e}"))?;
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Could not prepare the request: {e}"))?;
    let response = client
        .post(format!("{host}/twirp/livekit.RoomService/ListRooms"))
        .bearer_auth(token)
        .json(&serde_json::json!({}))
        .send()
        .await
        .map_err(|e| {
            if e.is_connect() || e.is_timeout() {
                "Could not reach the server — check the URL and that the server is running."
                    .to_string()
            } else {
                format!("The server did not answer as expected: {e}")
            }
        })?;
    let status = response.status();
    if status.is_success() {
        return Ok(());
    }
    let body = response.text().await.unwrap_or_default();
    Err(describe_probe_rejection(status.as_u16(), &body))
}

/// One sentence for a non-2xx answer from the LiveKit HTTP API.
///
/// Split out (and unit-tested) because the wording is the point of the Test
/// connection button: the server names the two credential mistakes in its
/// body (`invalid API key` vs a signature complaint), so the dialog can say
/// which field is wrong instead of quoting a decode error.
fn describe_probe_rejection(status: u16, body: &str) -> String {
    let lower = body.to_ascii_lowercase();
    if lower.contains("invalid api key") {
        return "The server does not know this API key — check the API key.".to_string();
    }
    if lower.contains("signature") || lower.contains("invalid authorization token") {
        return "The API key is recognised, but the API secret is wrong — check the API secret."
            .to_string();
    }
    if lower.contains("unauthenticated") || lower.contains("permission") {
        return "The server refused the API key and secret — check both.".to_string();
    }
    let snippet: String = body.trim().chars().take(160).collect();
    if snippet.is_empty() {
        format!("The server did not answer as expected: HTTP {status}.")
    } else {
        format!("The server did not answer as expected: HTTP {status}: {snippet}")
    }
}

// ── Server identity, for comparison only ─────────────────────────────────────
//
// Moved here from `hostcontrols.rs`: with several servers configured, "is this
// the same deployment?" is asked by more than host controls.

/// Canonical form of a LiveKit endpoint, for comparison only.
///
/// Scheme, host and port are what identify a deployment; a trailing slash, the
/// host's letter case and a spelled-out default port are not. Returns `None`
/// when the string is not a usable URL, so callers can fall back to an exact
/// comparison instead of silently treating garbage as "the same server".
pub(crate) fn normalize_server(raw: &str) -> Option<String> {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return None;
    }
    let parsed = url::Url::parse(trimmed).ok()?;
    let scheme = parsed.scheme().to_ascii_lowercase();
    let host = parsed.host_str()?.to_ascii_lowercase();
    // `url` already drops a spelled-out default port (`port()` returns None),
    // which is what makes `wss://x:443` compare equal to `wss://x`.
    let port = parsed.port().map(|p| format!(":{}", p)).unwrap_or_default();
    let path = parsed.path().trim_end_matches('/');
    Some(format!("{}://{}{}{}", scheme, host, port, path))
}

/// True when two endpoint strings name the same LiveKit deployment.
///
/// Falls back to a case-insensitive exact comparison when either side is not
/// parseable, so an unusual-but-consistent URL still matches itself.
pub(crate) fn same_server(a: &str, b: &str) -> bool {
    match (normalize_server(a), normalize_server(b)) {
        (Some(left), Some(right)) => left == right,
        _ => !a.trim().is_empty() && a.trim().eq_ignore_ascii_case(b.trim()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn profile(id: &str, name: &str, url: &str) -> ServerProfile {
        ServerProfile {
            id: id.to_string(),
            name: name.to_string(),
            url: url.to_string(),
            api_key: format!("key-{id}"),
            api_secret: format!("secret-{id}-long-enough-for-hs256"),
            token_issuer_url: String::new(),
        }
    }

    fn book() -> ServerBook {
        ServerBook {
            identity: "Organizer".to_string(),
            default_server_id: "a".to_string(),
            servers: vec![
                profile("a", "Cloud", "wss://example.livekit.cloud"),
                profile("b", "Local", "ws://192.168.1.20:7880"),
            ],
        }
    }

    fn input(id: Option<&str>, name: &str, url: &str) -> ServerInput {
        ServerInput {
            id: id.map(str::to_string),
            name: name.to_string(),
            url: url.to_string(),
            api_key: "new-key".to_string(),
            api_secret: String::new(),
            token_issuer_url: String::new(),
        }
    }

    #[test]
    fn legacy_single_server_becomes_the_default_profile() {
        let migrated = ServerBook::from_legacy(LegacySettings {
            url: "wss://example.livekit.cloud".to_string(),
            api_key: "key".to_string(),
            api_secret: "secret".to_string(),
            identity: "Organizer".to_string(),
            token_issuer_url: "https://issuer.example/v1/token".to_string(),
        });

        assert_eq!(migrated.identity, "Organizer");
        assert_eq!(migrated.servers.len(), 1);
        let only = &migrated.servers[0];
        assert_eq!(only.url, "wss://example.livekit.cloud");
        assert_eq!(only.api_key, "key");
        assert_eq!(only.api_secret, "secret");
        assert_eq!(only.token_issuer_url, "https://issuer.example/v1/token");
        assert_eq!(only.name, "LiveKit Cloud");
        assert_eq!(migrated.default_server_id, only.id);
        assert_eq!(migrated.default_profile().unwrap().id, only.id);
    }

    #[test]
    fn legacy_record_without_credentials_keeps_only_the_identity() {
        let migrated = ServerBook::from_legacy(LegacySettings {
            identity: "Organizer".to_string(),
            ..Default::default()
        });
        assert_eq!(migrated.identity, "Organizer");
        assert!(migrated.servers.is_empty());
        assert!(migrated.default_profile().is_none());
        assert!(migrated.resolve(None).is_err());
    }

    #[test]
    fn resolve_picks_the_named_server_or_the_default() {
        let book = book();
        assert_eq!(book.resolve(None).unwrap().id, "a");
        assert_eq!(book.resolve(Some("")).unwrap().id, "a");
        assert_eq!(book.resolve(Some("b")).unwrap().id, "b");
        let err = book.resolve(Some("gone")).unwrap_err();
        assert!(err.contains("no longer configured"), "{err}");
    }

    #[test]
    fn resolve_refuses_a_server_missing_credentials() {
        let mut book = book();
        book.servers[0].api_secret = "   ".to_string();
        assert!(book
            .resolve(None)
            .unwrap_err()
            .contains("No meeting server"));
        // The other profile is still a working choice.
        assert_eq!(book.resolve(Some("b")).unwrap().id, "b");
    }

    #[test]
    fn resolve_for_url_matches_the_deployment_not_the_spelling() {
        let book = book();
        assert_eq!(
            book.resolve_for_url("WSS://EXAMPLE.LIVEKIT.CLOUD/")
                .unwrap()
                .id,
            "a"
        );
        assert_eq!(
            book.resolve_for_url("ws://192.168.1.20:7880").unwrap().id,
            "b"
        );
        // Unknown deployment: never a fallback to a different server.
        assert!(book
            .resolve_for_url("wss://someone-else.livekit.cloud")
            .is_none());
        // Empty URL means the caller never learned it — the default stands in.
        assert_eq!(book.resolve_for_url("").unwrap().id, "a");
    }

    // ── edits and the default pointer ──
    #[test]
    fn adding_a_server_requires_a_secret_and_makes_it_the_default_when_first() {
        let mut book = ServerBook::default();
        let err = book
            .upsert(input(None, "Cloud", "wss://x.livekit.cloud"))
            .unwrap_err();
        assert!(err.contains("API secret"), "{err}");

        let mut add = input(None, "Cloud", "wss://x.livekit.cloud");
        add.api_secret = " secret-value ".to_string();
        book.upsert(add).unwrap();

        assert_eq!(book.servers.len(), 1);
        assert_eq!(book.servers[0].api_secret, "secret-value");
        assert_eq!(book.default_server_id, book.servers[0].id);
    }

    #[test]
    fn adding_a_second_server_keeps_the_existing_default() {
        let mut book = book();
        let mut add = input(None, "Office", "wss://office.example");
        add.api_secret = "secret".to_string();
        book.upsert(add).unwrap();
        assert_eq!(book.servers.len(), 3);
        assert_eq!(book.default_server_id, "a");
    }

    #[test]
    fn editing_with_a_blank_secret_keeps_the_stored_one() {
        let mut book = book();
        let before = book.servers[0].api_secret.clone();
        book.upsert(ServerInput {
            id: Some("a".to_string()),
            name: "Cloud renamed".to_string(),
            url: "wss://example.livekit.cloud".to_string(),
            api_key: "key-a".to_string(),
            api_secret: String::new(),
            token_issuer_url: String::new(),
        })
        .unwrap();

        assert_eq!(book.servers[0].api_secret, before);
        assert_eq!(book.servers[0].name, "Cloud renamed");
    }

    #[test]
    fn editing_an_unknown_server_is_an_error_not_a_new_row() {
        let mut book = book();
        let mut edit = input(Some("nope"), "X", "wss://x.livekit.cloud");
        edit.api_secret = "secret".to_string();
        assert!(book.upsert(edit).is_err());
        assert_eq!(book.servers.len(), 2);
    }

    #[test]
    fn a_server_without_a_key_or_url_is_rejected() {
        let mut book = ServerBook::default();
        let mut no_key = input(None, "Cloud", "wss://x.livekit.cloud");
        no_key.api_key = "  ".to_string();
        no_key.api_secret = "secret".to_string();
        assert!(book.upsert(no_key).unwrap_err().contains("API key"));

        let mut no_url = input(None, "Cloud", "   ");
        no_url.api_secret = "secret".to_string();
        assert!(book.upsert(no_url).unwrap_err().contains("server URL"));
        assert!(book.servers.is_empty());
    }

    #[test]
    fn a_blank_name_falls_back_to_the_host() {
        let mut book = ServerBook::default();
        let mut add = input(None, "", "wss://meet.example.org:7880");
        add.api_secret = "secret".to_string();
        book.upsert(add).unwrap();
        assert_eq!(book.servers[0].name, "meet.example.org");
    }

    #[test]
    fn removing_the_default_promotes_the_first_remaining_server() {
        let mut book = book();
        book.remove("a").unwrap();
        assert_eq!(book.servers.len(), 1);
        assert_eq!(book.default_server_id, "b");
        assert!(book.remove("a").is_err());

        book.remove("b").unwrap();
        assert!(book.servers.is_empty());
        assert_eq!(book.default_server_id, "");
        assert!(book.resolve(None).is_err());
    }

    #[test]
    fn restore_puts_a_removed_server_back_as_it_was() {
        let mut book = book();
        let removed = RemovedServer {
            profile: book.servers[0].clone(),
            was_default: true,
        };
        book.remove("a").unwrap();
        assert_eq!(book.default_server_id, "b");

        book.restore(removed).unwrap();
        let restored = book.servers.iter().find(|s| s.id == "a").unwrap();
        assert_eq!(restored.api_secret, "secret-a-long-enough-for-hs256");
        assert_eq!(book.default_server_id, "a", "it was the default again");

        // Restoring twice is refused, not a duplicate row.
        let again = RemovedServer {
            profile: profile("a", "Cloud", "wss://example.livekit.cloud"),
            was_default: false,
        };
        assert!(book.restore(again).is_err());
        assert_eq!(book.servers.len(), 2);
    }

    #[test]
    fn restoring_a_non_default_server_keeps_the_current_default() {
        let mut book = book();
        let removed = RemovedServer {
            profile: book.servers[1].clone(),
            was_default: false,
        };
        book.remove("b").unwrap();
        book.restore(removed).unwrap();
        assert_eq!(book.default_server_id, "a");
        assert_eq!(book.servers.len(), 2);
    }

    #[test]
    fn secret_for_keeps_the_stored_secret_when_none_is_submitted() {
        let book = book();
        assert_eq!(
            book.secret_for(Some("a"), "").unwrap(),
            "secret-a-long-enough-for-hs256"
        );
        assert_eq!(book.secret_for(Some("a"), " fresh ").unwrap(), "fresh");
        assert!(book.secret_for(None, "").is_err(), "a new server needs one");
    }

    #[test]
    fn set_default_needs_an_existing_server() {
        let mut book = book();
        book.set_default("b").unwrap();
        assert_eq!(book.default_server_id, "b");
        assert!(book.set_default("nope").is_err());
        assert_eq!(book.default_server_id, "b");
    }

    // ── the webview-facing view and the comparison helpers ──
    #[test]
    fn view_never_carries_the_secret_and_marks_the_default() {
        let book = book();
        let view = book.view(|url| url.starts_with("ws://192.168."));
        let json = serde_json::to_string(&view).unwrap();

        assert!(!json.contains("secret-a"), "{json}");
        assert!(!json.contains("secret-b"), "{json}");
        assert_eq!(view.default_server_id, "a");
        assert_eq!(view.identity, "Organizer");
        assert!(view.servers[0].is_default);
        assert!(view.servers[0].api_secret_configured);
        assert!(!view.servers[0].local_network_only);
        assert!(!view.servers[1].is_default);
        assert!(view.servers[1].local_network_only);
        assert_eq!(view.servers[0].api_key, "key-a");
    }

    #[test]
    fn view_reports_the_default_even_when_the_saved_id_is_stale() {
        let mut book = book();
        book.default_server_id = "vanished".to_string();
        let view = book.view(|_| false);
        assert_eq!(view.default_server_id, "a");
        assert!(view.servers[0].is_default);
    }

    #[test]
    fn suggested_names_prefer_a_readable_label() {
        assert_eq!(suggested_name("wss://proj.livekit.cloud"), "LiveKit Cloud");
        assert_eq!(suggested_name("ws://localhost:7880"), "Local server");
        assert_eq!(suggested_name("ws://127.0.0.1:7880"), "Local server");
        assert_eq!(suggested_name("wss://meet.example.org"), "meet.example.org");
        assert_eq!(suggested_name("not a url"), "Meeting server");
    }

    #[test]
    fn normalize_server_ignores_case_slash_and_default_port() {
        assert_eq!(
            normalize_server(" WSS://Example.COM/ ").as_deref(),
            Some("wss://example.com")
        );
        assert_eq!(
            normalize_server("wss://example.com:443").as_deref(),
            Some("wss://example.com")
        );
        assert_eq!(
            normalize_server("ws://192.168.1.20:7880/rtc").as_deref(),
            Some("ws://192.168.1.20:7880/rtc")
        );
        assert!(normalize_server("   ").is_none());
        assert!(normalize_server("not a url").is_none());
    }

    #[test]
    fn same_server_keeps_scheme_and_port_significant() {
        assert!(same_server("wss://lk.example", "wss://lk.example/"));
        assert!(same_server("wss://lk.example", "WSS://LK.EXAMPLE"));
        assert!(same_server("ws://127.0.0.1:7880", "ws://127.0.0.1:7880"));
        // Scheme and port identify the deployment.
        assert!(!same_server("ws://lk.example", "wss://lk.example"));
        assert!(!same_server("wss://lk.example", "wss://other.example"));
        assert!(!same_server("ws://127.0.0.1:7880", "ws://127.0.0.1:7881"));
        // Unparseable strings fall back to a case-insensitive exact comparison.
        assert!(same_server("weird url", "WEIRD URL"));
        assert!(!same_server("", ""));
    }

    #[test]
    fn a_blank_secret_is_rejected_instead_of_being_saved_empty() {
        assert!(resolve_api_secret(None, "").is_err());
        assert!(resolve_api_secret(Some("   "), " ").is_err());
    }

    #[test]
    fn submitted_secret_replaces_the_stored_one_and_is_trimmed() {
        assert_eq!(
            resolve_api_secret(Some("old-secret"), " new-secret ").unwrap(),
            "new-secret"
        );
        assert_eq!(
            resolve_api_secret(None, "new-secret").unwrap(),
            "new-secret"
        );
    }

    /// Live round trip for [`probe`]: it needs a running LiveKit server, so it
    /// is ignored by default and skips nothing silently — run it explicitly:
    ///
    ///   LIVEKIT_URL=ws://127.0.0.1:7880 LIVEKIT_API_KEY=… LIVEKIT_API_SECRET=…
    ///   cargo test --lib probe_against_a_live_server -- --ignored
    #[test]
    #[ignore = "needs a live LiveKit server (LIVEKIT_URL / LIVEKIT_API_KEY / LIVEKIT_API_SECRET)"]
    fn probe_against_a_live_server() {
        let url = std::env::var("LIVEKIT_URL").expect("LIVEKIT_URL");
        let key = std::env::var("LIVEKIT_API_KEY").expect("LIVEKIT_API_KEY");
        let secret = std::env::var("LIVEKIT_API_SECRET").expect("LIVEKIT_API_SECRET");

        tauri::async_runtime::block_on(probe(&url, &key, &secret))
            .expect("the local server should answer with the configured credentials");

        // A wrong secret for a known key must be refused, and named as such.
        let refused = tauri::async_runtime::block_on(probe(
            &url,
            &key,
            "wrong-secret-wrong-secret-wrong-secret",
        ))
        .expect_err("a wrong secret must fail");
        assert!(refused.contains("API secret is wrong"), "{refused}");

        // A key the server does not know gets its own message.
        let unknown_key = tauri::async_runtime::block_on(probe(
            &url,
            "not-a-known-key",
            "wrong-secret-wrong-secret-wrong-secret",
        ))
        .expect_err("an unknown API key must fail");
        assert!(
            unknown_key.contains("does not know this API key"),
            "{unknown_key}"
        );

        // A wrong port too — the "typo in the URL" case.
        let unreachable =
            tauri::async_runtime::block_on(probe("ws://127.0.0.1:19880", &key, &secret))
                .expect_err("an unreachable port must fail");
        assert!(
            unreachable.contains("Could not reach the server"),
            "{unreachable}"
        );
    }

    #[test]
    fn probe_rejections_name_the_wrong_field() {
        let unknown = describe_probe_rejection(401, "invalid API key");
        assert!(unknown.contains("does not know this API key"), "{unknown}");

        let secret = describe_probe_rejection(
            401,
            "invalid authorization token: token signature is invalid: signature is invalid",
        );
        assert!(secret.contains("API secret is wrong"), "{secret}");

        let refused = describe_probe_rejection(
            401,
            r#"{"code":"unauthenticated","msg":"permissions denied"}"#,
        );
        assert!(
            refused.contains("refused the API key and secret"),
            "{refused}"
        );
    }

    #[test]
    fn probe_rejections_fall_back_to_status_and_a_short_body() {
        let message = describe_probe_rejection(502, &"x".repeat(600));
        assert!(message.contains("HTTP 502"), "{message}");
        assert!(message.len() < 260, "snippet not capped: {}", message.len());
        assert_eq!(
            describe_probe_rejection(503, ""),
            "The server did not answer as expected: HTTP 503."
        );
    }

    #[test]
    fn probe_refuses_a_url_without_a_scheme() {
        // No network: the guard returns before any request is made.
        let err = tauri::async_runtime::block_on(probe("localhost:7880", "key", "secret"))
            .expect_err("a schemeless URL must be refused");
        assert!(err.contains("Enter the server URL"), "{err}");
    }

    #[test]
    fn blank_submission_keeps_the_stored_api_secret() {
        assert_eq!(
            resolve_api_secret(Some("stored-secret"), "").unwrap(),
            "stored-secret"
        );
        assert_eq!(
            resolve_api_secret(Some("stored-secret"), "   ").unwrap(),
            "stored-secret"
        );
    }
}
