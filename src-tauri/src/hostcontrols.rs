//! Organizer-only room administration ("host controls") over the LiveKit HTTP API.
//!
//! VisualTalk is bring-your-own-server, so "who is the organizer?" already has a
//! crisp answer: the app instance holding the LiveKit **API key and secret** for
//! the server this meeting runs on. A guest only ever holds a participant token —
//! minted into their invite link (ADR 0004) or redeemed at the external issuer
//! (ADR 0006) — and therefore cannot administer anything.
//!
//! Role is thus a *capability* check, never a self-declared flag:
//! [`organizer_role`] only answers yes when credentials exist **and** they point
//! at the same server the meeting is connected to. The URL guard matters because
//! a guest may well have their *own* LiveKit server configured; without it we
//! would fire admin calls at the wrong deployment and surface a baffling
//! "room not found" instead of "you are not the organizer".
//!
//! None of this is reachable from the webview: `livekit-client` exposes no
//! host-control API, so mute and removal go through
//! `livekit_api::services::room::RoomClient`, which signs a short-lived
//! `roomAdmin` token per request. LiveKit remains the final authority — this
//! module only refuses early and with better wording.
//!
//! Host controls are free in every edition (docs/decisions/0011): they are
//! moderation tooling like report & block, not a paid feature.

use crate::egress;
use livekit_api::services::room::{RemoveParticipantOptions, RoomClient};
use livekit_api::services::{ServerError, ServiceError};
use livekit_protocol::{ParticipantInfo, TrackInfo, TrackSource, TrackType};
use serde::Serialize;
use tauri::AppHandle;

/// Refusal text for a caller who does not administer this meeting's server.
const NOT_ORGANIZER: &str = "Only the meeting organizer can do that. Host controls need the \
     LiveKit API key and secret for the server this meeting runs on (Settings \u{2192} LiveKit), \
     and a guest who joined with an invite link does not have them.";

// ── Wire shapes ──────────────────────────────────────────────────────────────

/// Whether *this* app instance administers the meeting it is asking about.
#[derive(Debug, Clone, Serialize)]
pub struct MeetingRole {
    pub is_organizer: bool,
}

/// One published track, as the LiveKit server reports it.
#[derive(Debug, Clone, Serialize)]
pub struct RoomTrack {
    pub sid: String,
    /// `"audio"`, `"video"` or `"data"`.
    pub kind: String,
    pub muted: bool,
    /// True for screen-share video and its companion audio track.
    pub is_screen: bool,
}

/// One participant, from the server's authoritative roster.
///
/// Deliberately *not* the Rust `ParticipantManager` roster in `participant.rs`:
/// that one is local bookkeeping the frontend never reads, whereas this comes
/// straight from `ListParticipants` and carries the track SIDs a mute needs.
#[derive(Debug, Clone, Serialize)]
pub struct RoomParticipant {
    pub sid: String,
    pub identity: String,
    pub name: String,
    /// Seconds since the epoch, exactly as LiveKit reports it (0 if unknown).
    pub joined_at: i64,
    pub tracks: Vec<RoomTrack>,
}

/// One participant a mute could not be applied to.
#[derive(Debug, Clone, Serialize)]
pub struct MuteFailure {
    pub identity: String,
    pub reason: String,
}

/// Outcome of a mute/unmute pass.
///
/// Split three ways because the cases need different copy: `applied` really
/// changed, `skipped` had nothing to act on (a guest who joined with the
/// microphone off never published an audio track, so there is no SID to mute —
/// only the data-channel invitation in `useLiveKitRoom` can reach them), and
/// `failed` is a server refusal worth showing verbatim.
#[derive(Debug, Clone, Serialize)]
pub struct MuteResult {
    pub applied: Vec<String>,
    pub skipped: Vec<String>,
    pub failed: Vec<MuteFailure>,
}

impl MuteResult {
    fn empty() -> Self {
        Self {
            applied: Vec::new(),
            skipped: Vec::new(),
            failed: Vec::new(),
        }
    }
}

// ── Role resolution ──────────────────────────────────────────────────────────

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

/// The role decision, kept free of Tauri so it is unit-testable (the same DIP
/// shape `session.rs` uses for credential precedence).
///
/// `room_url` may be empty when the caller never learned the meeting's server;
/// the stored one is then the only candidate, so it stands in for it.
pub(crate) fn organizer_role(has_credentials: bool, stored_url: &str, room_url: &str) -> bool {
    if !has_credentials {
        return false;
    }
    room_url.trim().is_empty() || same_server(stored_url, room_url)
}

/// The user's saved server, or an error explaining that none is usable.
fn credentials(app: &AppHandle) -> Result<(String, String, String), String> {
    // egress.rs owns credential resolution today (store file, no env fallback).
    // Reusing it keeps one source of truth; the `None` overrides mean "whatever
    // the user saved", which is the only thing host controls may use.
    egress::resolve_credentials(app, &None, &None, &None)
}

/// Non-throwing organizer check, for the UI's "show the buttons or not" decision.
fn is_organizer(app: &AppHandle, room_url: &str) -> bool {
    match credentials(app) {
        Ok((_, _, stored_url)) => organizer_role(true, &stored_url, room_url),
        Err(_) => false,
    }
}

/// A `RoomClient` authorised for this meeting's server.
///
/// The URL guard is what stops a guest who has their *own* server configured
/// from administering someone else's meeting by accident.
async fn admin_client(app: &AppHandle, room_url: &str) -> Result<RoomClient, String> {
    let (api_key, api_secret, stored_url) = credentials(app)?;
    if !organizer_role(true, &stored_url, room_url) {
        return Err(NOT_ORGANIZER.to_string());
    }
    let host = egress::api_url_from_ws(&stored_url);
    Ok(RoomClient::with_api_key(&host, &api_key, &api_secret))
}

// ── Protocol mapping ─────────────────────────────────────────────────────────

fn track_kind(track: &TrackInfo) -> &'static str {
    if track.r#type == TrackType::Audio as i32 {
        "audio"
    } else if track.r#type == TrackType::Video as i32 {
        "video"
    } else {
        "data"
    }
}

fn is_screen_track(track: &TrackInfo) -> bool {
    track.source == TrackSource::ScreenShare as i32
        || track.source == TrackSource::ScreenShareAudio as i32
}

/// A microphone track: audio, and not the audio belonging to a screen share.
fn is_microphone(track: &TrackInfo) -> bool {
    track.r#type == TrackType::Audio as i32 && !is_screen_track(track)
}

fn to_room_participant(info: ParticipantInfo) -> RoomParticipant {
    RoomParticipant {
        sid: info.sid,
        identity: info.identity,
        name: info.name,
        joined_at: info.joined_at,
        tracks: info
            .tracks
            .iter()
            .map(|track| RoomTrack {
                sid: track.sid.clone(),
                kind: track_kind(track).to_string(),
                muted: track.muted,
                is_screen: is_screen_track(track),
            })
            .collect(),
    }
}

/// The Twirp error code, when the server returned one.
fn twirp_code(error: &ServiceError) -> Option<&str> {
    let ServiceError::Twirp(ServerError::Twirp(code)) = error else {
        return None;
    };
    Some(code.code.as_str())
}

/// Turn a service error into something an organizer can act on.
///
/// `permission_denied` on an *unmute* is almost always the server's
/// `room.enable_remote_unmute` being off — muting is the only direction LiveKit
/// enforces without it — so that case gets its own text instead of a bare
/// protocol string.
fn describe(context: &str, unmuting: bool, error: ServiceError) -> String {
    match twirp_code(&error) {
        Some("permission_denied") | Some("unauthenticated") if unmuting => format!(
            "{}: the LiveKit server refused to unmute remotely. Self-hosted servers need \
             `room.enable_remote_unmute: true`; without it, ask the participant to unmute \
             themselves. ({})",
            context, error
        ),
        Some("permission_denied") | Some("unauthenticated") => {
            format!(
                "{}: your LiveKit credentials were rejected by the server. ({})",
                context, error
            )
        }
        Some("room_not_found") => {
            format!(
                "{}: the meeting is no longer active on the server. ({})",
                context, error
            )
        }
        Some("participant_not_found") => {
            format!(
                "{}: that participant has already left. ({})",
                context, error
            )
        }
        _ => format!("{}: LiveKit API error: {}", context, error),
    }
}

/// Apply `muted` to every microphone track of `targets`.
///
/// Tracks already in the requested state are left alone, so `applied` counts only
/// real changes and a repeated "mute all" stays cheap. Failures are collected per
/// participant rather than aborting the pass: one unreachable guest must not cost
/// the organizer the other nine.
async fn apply_mute(
    client: &RoomClient,
    room: &str,
    targets: Vec<ParticipantInfo>,
    muted: bool,
) -> MuteResult {
    let mut result = MuteResult::empty();
    let verb = if muted { "mute" } else { "unmute" };

    for info in targets {
        let identity = info.identity.clone();
        let pending: Vec<&TrackInfo> = info
            .tracks
            .iter()
            .filter(|track| is_microphone(track) && track.muted != muted)
            .collect();

        if pending.is_empty() {
            // Nothing to act on. A guest who joined with the microphone off never
            // published an audio track, so there is no SID to mute: only the
            // data-channel invitation can reach them. Report that once.
            if !info.tracks.iter().any(|track| is_microphone(track)) {
                result.skipped.push(identity);
            }
            continue;
        }

        let mut changed = false;
        for track in pending {
            // The crate unwraps the response's `track` field; LiveKit always fills
            // it on success and returns a Twirp error otherwise, so the only
            // reachable outcomes here are Ok and Err.
            match client
                .mute_published_track(room, &identity, &track.sid, muted)
                .await
            {
                Ok(_) => changed = true,
                Err(err) => result.failed.push(MuteFailure {
                    identity: identity.clone(),
                    reason: describe(&format!("Could not {} {}", verb, identity), !muted, err),
                }),
            }
        }
        if changed {
            result.applied.push(identity);
        }
    }

    result
}

// ── Commands ─────────────────────────────────────────────────────────────────

/// Whether this app administers the meeting at `url`.
///
/// Never fails: a guest simply gets `is_organizer: false`, because "no
/// credentials" is an answer, not an error. The UI uses it to decide whether to
/// *show* host controls; every command below re-checks independently.
#[tauri::command]
pub async fn get_meeting_role(app: AppHandle, url: Option<String>) -> Result<MeetingRole, String> {
    Ok(MeetingRole {
        is_organizer: is_organizer(&app, url.as_deref().unwrap_or("")),
    })
}

/// The server's roster for `room`, including every track SID.
#[tauri::command]
pub async fn list_room_participants(
    app: AppHandle,
    room: String,
    url: Option<String>,
) -> Result<Vec<RoomParticipant>, String> {
    let client = admin_client(&app, url.as_deref().unwrap_or("")).await?;
    let participants = client
        .list_participants(&room)
        .await
        .map_err(|e| describe("Could not list participants", false, e))?;
    Ok(participants.into_iter().map(to_room_participant).collect())
}

/// Mute (or unmute) every participant in `room` except `exclude`.
///
/// "Mute all" passes the organizer's own identity in `exclude`, so pressing it
/// does not silence the person who pressed it.
#[tauri::command]
pub async fn mute_all_participants(
    app: AppHandle,
    room: String,
    url: Option<String>,
    exclude: Vec<String>,
    muted: bool,
) -> Result<MuteResult, String> {
    let client = admin_client(&app, url.as_deref().unwrap_or("")).await?;
    let participants = client
        .list_participants(&room)
        .await
        .map_err(|e| describe("Could not list participants", false, e))?;

    let targets: Vec<ParticipantInfo> = participants
        .into_iter()
        .filter(|p| !exclude.iter().any(|skip| skip == &p.identity))
        .collect();

    Ok(apply_mute(&client, &room, targets, muted).await)
}

/// Mute or unmute one participant's microphone.
///
/// Unmuting is best-effort by nature: LiveKit only enforces mute server-side, and
/// remote unmute needs `room.enable_remote_unmute`. The frontend pairs this with a
/// data-channel invitation so the guest's own device agrees either way.
#[tauri::command]
pub async fn mute_participant(
    app: AppHandle,
    room: String,
    url: Option<String>,
    identity: String,
    muted: bool,
) -> Result<MuteResult, String> {
    let id = identity.trim();
    if id.is_empty() {
        return Err("No participant selected".to_string());
    }
    let client = admin_client(&app, url.as_deref().unwrap_or("")).await?;
    let info = client
        .get_participant(&room, id)
        .await
        .map_err(|e| describe(&format!("Could not reach {}", id), false, e))?;

    Ok(apply_mute(&client, &room, vec![info], muted).await)
}

/// Remove a participant from the room, revoking the token they joined with.
///
/// `self_identity` is the caller's own identity, so an organizer cannot lock
/// themselves out by accident. Removal disconnects the guest, whose client sees
/// `DisconnectReason.PARTICIPANT_REMOVED` (see `src/lib/disconnectReasons.js`).
///
/// Note what this does *not* do: a guest holding a still-valid invite link can
/// redeem it for a fresh identity and rejoin. Only the token in use right now is
/// revoked — full lockout means revoking the invitation itself.
#[tauri::command]
pub async fn remove_participant_from_room(
    app: AppHandle,
    room: String,
    url: Option<String>,
    identity: String,
    self_identity: String,
) -> Result<(), String> {
    let id = identity.trim();
    if id.is_empty() {
        return Err("No participant selected".to_string());
    }
    if !self_identity.trim().is_empty() && id == self_identity.trim() {
        return Err(
            "You cannot remove yourself from your own meeting — use Leave instead.".to_string(),
        );
    }

    let client = admin_client(&app, url.as_deref().unwrap_or("")).await?;
    client
        .remove_participant_with_options(
            &room,
            id,
            RemoveParticipantOptions {
                // Milliseconds: revoke every token issued to this participant
                // before now, so the 24h token in their invite link stops working.
                revoke_token_ts: chrono::Utc::now().timestamp_millis(),
            },
        )
        .await
        .map_err(|e| describe(&format!("Could not remove {}", id), false, e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_server_ignores_case_slash_and_default_port() {
        assert_eq!(
            normalize_server("wss://LiveKit.Example.COM/").as_deref(),
            Some("wss://livekit.example.com")
        );
        assert_eq!(
            normalize_server("wss://livekit.example.com:443").as_deref(),
            normalize_server("wss://livekit.example.com").as_deref()
        );
        assert_eq!(
            normalize_server("ws://127.0.0.1:7880/").as_deref(),
            Some("ws://127.0.0.1:7880")
        );
        assert_eq!(normalize_server("   "), None);
        assert_eq!(normalize_server("not a url"), None);
    }

    #[test]
    fn same_server_keeps_scheme_and_port_significant() {
        assert!(same_server("wss://lk.example", "wss://lk.example/"));
        assert!(same_server("wss://lk.example", "WSS://LK.EXAMPLE"));
        assert!(same_server("ws://127.0.0.1:7880", "ws://127.0.0.1:7880"));
        // A different transport or a different deployment is a different server,
        // even when the host matches.
        assert!(!same_server("ws://lk.example", "wss://lk.example"));
        assert!(!same_server("wss://lk.example", "wss://other.example"));
        assert!(!same_server("ws://127.0.0.1:7880", "ws://127.0.0.1:7881"));
        // Unparseable but identical still matches itself; empty never does.
        assert!(same_server("weird url", "WEIRD URL"));
        assert!(!same_server("", ""));
    }

    #[test]
    fn organizer_needs_credentials_and_a_matching_server() {
        // No credentials: a guest, whatever the URL.
        assert!(!organizer_role(false, "", "wss://lk.example"));
        assert!(!organizer_role(
            false,
            "wss://lk.example",
            "wss://lk.example"
        ));

        // Credentials for this very server: the organizer.
        assert!(organizer_role(
            true,
            "wss://lk.example",
            "wss://lk.example/"
        ));
        assert!(organizer_role(true, "wss://lk.example", "wss://LK.EXAMPLE"));

        // Credentials for a *different* server: not the organizer of this one.
        // This is the guest-with-their-own-LiveKit case the guard exists for.
        assert!(!organizer_role(
            true,
            "wss://mine.example",
            "wss://theirs.example"
        ));

        // No URL to compare against: the stored server is the only candidate.
        assert!(organizer_role(true, "wss://lk.example", ""));
    }

    fn track(sid: &str, kind: TrackType, source: TrackSource, muted: bool) -> TrackInfo {
        TrackInfo {
            sid: sid.to_string(),
            r#type: kind as i32,
            source: source as i32,
            muted,
            ..Default::default()
        }
    }

    #[test]
    fn microphone_detection_excludes_screen_share_audio() {
        let mic = track("TR_micro", TrackType::Audio, TrackSource::Microphone, false);
        let screen_audio = track(
            "TR_screenaudio",
            TrackType::Audio,
            TrackSource::ScreenShareAudio,
            false,
        );
        let camera = track("TR_camera", TrackType::Video, TrackSource::Camera, false);

        assert!(is_microphone(&mic));
        // "Mute all" silences microphones, not the soundtrack of a shared screen.
        assert!(!is_microphone(&screen_audio));
        assert!(!is_microphone(&camera));
        assert!(is_screen_track(&screen_audio));
        assert!(!is_screen_track(&mic));

        assert_eq!(track_kind(&mic), "audio");
        assert_eq!(track_kind(&camera), "video");
    }

    #[test]
    fn roster_mapping_keeps_identity_tracks_and_join_time() {
        let info = ParticipantInfo {
            sid: "PA_1".to_string(),
            identity: "guest-abc".to_string(),
            name: "Alice".to_string(),
            joined_at: 1_700_000_000,
            tracks: vec![
                track("TR_mic", TrackType::Audio, TrackSource::Microphone, true),
                track("TR_cam", TrackType::Video, TrackSource::Camera, false),
            ],
            ..Default::default()
        };

        let mapped = to_room_participant(info);
        assert_eq!(mapped.identity, "guest-abc");
        assert_eq!(mapped.name, "Alice");
        assert_eq!(mapped.joined_at, 1_700_000_000);
        assert_eq!(mapped.tracks.len(), 2);
        assert_eq!(mapped.tracks[0].sid, "TR_mic");
        assert_eq!(mapped.tracks[0].kind, "audio");
        assert!(mapped.tracks[0].muted);
        assert!(!mapped.tracks[1].is_screen);
    }

    #[test]
    fn mute_result_starts_empty() {
        let result = MuteResult::empty();
        assert!(result.applied.is_empty());
        assert!(result.skipped.is_empty());
        assert!(result.failed.is_empty());
    }
}
