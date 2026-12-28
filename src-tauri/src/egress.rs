//! LiveKit Egress integration — server-side recording and RTMP streaming.
//!
//! Uses the official `livekit-api` crate's `EgressClient`, which handles auth
//! (it mints short-lived server tokens per request — the old manual
//! `roomRecord` server token is no longer needed), Twirp framing and the
//! protobuf wire types. Requires the LiveKit Egress service to be configured
//! on the server.
//!
//! The Tauri command signatures and the JSON shape returned to the frontend
//! (`EgressInfo`, status strings like `"EGRESS_ACTIVE"`) are unchanged.

use crate::servers::{self, NO_SERVER_CONFIGURED};
use livekit_api::services::egress::{EgressClient, EgressListFilter, EgressListOptions};
#[cfg(feature = "pro")]
use livekit_api::services::egress::{EgressOutput, RoomCompositeOptions};
// `encoding` and `StreamOutput` are only reachable from the streaming arm,
// which is a Pro feature (docs/decisions/0002) — importing them unconditionally
// makes a Community build warn about unused imports.
#[cfg(feature = "pro")]
use livekit_api::services::egress::encoding::{self, EncodingOptions};
#[cfg(feature = "pro")]
use livekit_protocol::{EncodedFileOutput, EncodedFileType};
use livekit_protocol::{EgressInfo as ProtoEgressInfo, EgressStatus};
#[cfg(feature = "pro")]
use livekit_protocol::StreamOutput;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::events::{self, VtEvent};
use crate::state::AppState;

/// Display name of the user whose app instance runs this egress session —
/// carried on `RecordingStatusChanged` so other windows can attribute the
/// notice without a second round-trip.
fn organizer_name(app: &AppHandle) -> String {
    app.try_state::<AppState>()
        .and_then(|state| state.read_data(|data| data.profile.display_name.clone()).ok())
        .unwrap_or_default()
}

/// Push a recording/streaming status change to every window of this instance.
fn emit_status(
    app: &AppHandle,
    status: &str,
    recording_id: &str,
    message: Option<String>,
    mode: &str,
) {
    events::emit(
        app,
        VtEvent::RecordingStatusChanged {
            status: status.to_string(),
            recording_id: recording_id.to_string(),
            message,
            mode: mode.to_string(),
            started_by: organizer_name(app),
        },
    );
}

/// Egress output type
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EgressOutputType {
    File,
    Stream,
}

/// File output configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileOutputConfig {
    pub file_type: String,
    pub filepath: String,
}

/// Stream output configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreamOutputConfig {
    pub urls: Vec<String>,
    pub preset: String,
}

/// Request to start room composite egress
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StartEgressRequest {
    pub room_name: String,
    pub output_type: EgressOutputType,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_config: Option<FileOutputConfig>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stream_config: Option<StreamOutputConfig>,
    /// The LiveKit URL this meeting is connected to, so the request resolves to
    /// that configured server rather than to whichever one is the default.
    #[serde(default)]
    pub meeting_url: Option<String>,
    pub custom_base_url: Option<String>,
    pub custom_api_key: Option<String>,
    pub custom_api_secret: Option<String>,
}

/// Egress info returned by the API
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EgressInfo {
    pub egress_id: String,
    pub room_name: String,
    pub status: String,
    pub started_at: i64,
    pub ended_at: i64,
    pub error: Option<String>,
}

/// Generate the LiveKit HTTP API URL from the WebSocket URL
pub(crate) fn api_url_from_ws(ws_url: &str) -> String {
    ws_url
        .replace("wss://", "https://")
        .replace("ws://", "http://")
        .trim_end_matches('/')
        .to_string()
}

/// Resolve the server an egress request talks to: (api_key, api_secret, url).
///
/// Precedence, first match wins:
///   1. a fully-specified override (`custom_key` + `custom_secret`) — callers
///      that already know the server, unchanged from the single-server days;
///   2. the configured server matching `custom_url`, else the one matching the
///      meeting's own URL. A meeting on a non-default profile must never be
///      recorded or streamed through a different deployment, so a named URL
///      that matches nothing is an error rather than a silent fallback;
///   3. the default server.
///
/// Environment variables are deliberately not consulted.
pub(crate) fn resolve_credentials(
    app: &AppHandle,
    meeting_url: Option<&str>,
    custom_url: &Option<String>,
    custom_key: &Option<String>,
    custom_secret: &Option<String>,
) -> Result<(String, String, String), String> {
    let book = servers::load(app)?;

    if let (Some(key), Some(secret)) = (
        custom_key.as_deref().filter(|k| !k.trim().is_empty()),
        custom_secret.as_deref().filter(|s| !s.trim().is_empty()),
    ) {
        let url = custom_url
            .clone()
            .filter(|u| !u.trim().is_empty())
            .or_else(|| book.default_profile().map(|p| p.url.clone()))
            .unwrap_or_default();
        if url.is_empty() {
            return Err(NO_SERVER_CONFIGURED.to_string());
        }
        return Ok((key.trim().to_string(), secret.trim().to_string(), url));
    }

    let named_url = custom_url.as_deref().filter(|u| !u.trim().is_empty());
    let meeting = meeting_url.filter(|u| !u.trim().is_empty());
    let profile = named_url
        .and_then(|url| book.resolve_for_url(url))
        .or_else(|| meeting.and_then(|url| book.resolve_for_url(url)))
        // Only when the caller named no server at all does the default stand in.
        .or_else(|| {
            if meeting.is_none() {
                book.default_profile().filter(|p| p.is_usable())
            } else {
                None
            }
        });

    let Some(profile) = profile else {
        return Err(if meeting.is_some() {
            "No configured meeting server matches this meeting. Add its API credentials under \
             Settings → Servers."
                .to_string()
        } else {
            NO_SERVER_CONFIGURED.to_string()
        });
    };
    Ok((
        profile.api_key.clone(),
        profile.api_secret.clone(),
        profile.url.clone(),
    ))
}

/// Start room composite egress (records the entire room)
#[tauri::command]
pub async fn start_room_egress(
    app: AppHandle,
    request: StartEgressRequest,
) -> Result<EgressInfo, String> {
    // Recording and streaming are paid Pro features (docs/decisions/0002 and
    // 0008). The implementation lives in `start_room_egress_pro` so a Community
    // binary carries no egress-start code path at all.
    #[cfg(not(feature = "pro"))]
    {
        let _ = (&app, &request);
        return Err(
            "Recording and streaming are available in VisualTalk Pro only. This \
             Community Edition can host and join meetings, but it cannot record \
             or broadcast them."
                .to_string(),
        );
    }
    #[cfg(feature = "pro")]
    start_room_egress_pro(app, request).await
}

#[cfg(feature = "pro")]
async fn start_room_egress_pro(
    app: AppHandle,
    request: StartEgressRequest,
) -> Result<EgressInfo, String> {
    // "stream" or "recording": the event payload and the failure notices need
    // to say which kind of capture began, and only the request knows here.
    let mode = if matches!(request.output_type, EgressOutputType::Stream) {
        "stream"
    } else {
        "recording"
    };
    let (api_key, api_secret, livekit_url) = resolve_credentials(
        &app,
        request.meeting_url.as_deref(),
        &request.custom_base_url,
        &request.custom_api_key,
        &request.custom_api_secret,
    )?;

    let client = EgressClient::with_api_key(&api_url_from_ws(&livekit_url), &api_key, &api_secret);

    let (output, options) = match request.output_type {
        EgressOutputType::File => {
            let cfg = request.file_config.unwrap_or(FileOutputConfig {
                file_type: "MP4".to_string(),
                filepath: format!(
                    "/recordings/{}-{}.mp4",
                    request.room_name,
                    chrono::Utc::now().timestamp()
                ),
            });
            let mut file_output = EncodedFileOutput {
                filepath: cfg.filepath,
                ..Default::default()
            };
            file_output.set_file_type(file_type_from_str(&cfg.file_type));
            (
                EgressOutput::File(file_output),
                RoomCompositeOptions {
                    layout: "grid".to_string(),
                    ..Default::default()
                },
            )
        }
        // RTMP streaming is a paid Pro feature (docs/decisions/0002). The gate
        // is compile-time on purpose: a Community binary carries no streaming
        // code path at all, so the feature cannot be reached by driving IPC
        // directly.
        EgressOutputType::Stream => {
            let cfg = request.stream_config.unwrap_or(StreamOutputConfig {
                urls: vec![],
                preset: "FULL_HD_1080".to_string(),
            });
            if cfg.urls.is_empty() {
                return Err("At least one RTMP URL is required for streaming.".to_string());
            }
            let encoding = encoding_for_preset(&cfg.preset);
            (
                EgressOutput::Stream(StreamOutput {
                    urls: cfg.urls,
                    ..Default::default()
                }),
                RoomCompositeOptions {
                    layout: "grid".to_string(),
                    encoding,
                    ..Default::default()
                },
            )
        }
    };

    let info = client
        .start_room_composite_egress(&request.room_name, vec![output], options)
        .await
        .map_err(|e| {
            let message = format!("LiveKit API error: {}", e);
            emit_status(&app, "failed", "", Some(message.clone()), mode);
            message
        })?;

    // A capture nobody can see is a covert capture: tell every window of this
    // instance now; the frontend mirrors it to the room over `vt-recording`.
    let egress_id = info.egress_id.clone();
    emit_status(&app, "started", &egress_id, None, mode);

    Ok(to_api_info(info))
}

/// Stop an active egress session
#[tauri::command]
pub async fn stop_egress(
    app: AppHandle,
    egress_id: String,
    mode: String,
    meeting_url: Option<String>,
    custom_base_url: Option<String>,
    custom_api_key: Option<String>,
    custom_api_secret: Option<String>,
) -> Result<EgressInfo, String> {
    let (api_key, api_secret, livekit_url) = resolve_credentials(
        &app,
        meeting_url.as_deref(),
        &custom_base_url,
        &custom_api_key,
        &custom_api_secret,
    )?;

    let client = EgressClient::with_api_key(&api_url_from_ws(&livekit_url), &api_key, &api_secret);

    let info = client
        .stop_egress(&egress_id)
        .await
        .map_err(|e| {
            let message = format!("LiveKit API error: {}", e);
            emit_status(&app, "failed", &egress_id, Some(message.clone()), &mode);
            message
        })?;

    emit_status(&app, "stopped", &egress_id, None, &mode);
    Ok(to_api_info(info))
}

/// List active egress sessions for a room
#[tauri::command]
pub async fn list_egress(
    app: AppHandle,
    room_name: Option<String>,
    meeting_url: Option<String>,
    custom_base_url: Option<String>,
    custom_api_key: Option<String>,
    custom_api_secret: Option<String>,
) -> Result<Vec<EgressInfo>, String> {
    let (api_key, api_secret, livekit_url) = resolve_credentials(
        &app,
        meeting_url.as_deref(),
        &custom_base_url,
        &custom_api_key,
        &custom_api_secret,
    )?;

    let client = EgressClient::with_api_key(&api_url_from_ws(&livekit_url), &api_key, &api_secret);

    let filter = match room_name.filter(|r| !r.is_empty()) {
        Some(room) => EgressListFilter::Room(room),
        None => EgressListFilter::All,
    };

    let items = client
        .list_egress(EgressListOptions {
            filter,
            ..Default::default()
        })
        .await
        .map_err(|e| format!("LiveKit API error: {}", e))?;

    Ok(items.into_iter().map(to_api_info).collect())
}

// ── proto → serde mapping (keeps the frontend wire format unchanged) ──

/// Map the SDK's `EgressStatus` enum back to the SCREAMING_SNAKE strings the
/// old JSON/Twirp responses carried, so the frontend sees identical values.
fn status_str(status: EgressStatus) -> &'static str {
    match status {
        EgressStatus::EgressStarting => "EGRESS_STARTING",
        EgressStatus::EgressActive => "EGRESS_ACTIVE",
        EgressStatus::EgressEnding => "EGRESS_ENDING",
        EgressStatus::EgressComplete => "EGRESS_COMPLETE",
        EgressStatus::EgressFailed => "EGRESS_FAILED",
        EgressStatus::EgressAborted => "EGRESS_ABORTED",
        EgressStatus::EgressLimitReached => "EGRESS_LIMIT_REACHED",
    }
}

/// Convert the protobuf `EgressInfo` returned by the SDK into this module's
/// serde struct (identical JSON shape as before the migration).
fn to_api_info(info: ProtoEgressInfo) -> EgressInfo {
    let status = status_str(info.status()).to_string();
    let error = if info.error.is_empty() {
        None
    } else {
        Some(info.error)
    };
    EgressInfo {
        egress_id: info.egress_id,
        room_name: info.room_name,
        status,
        started_at: info.started_at,
        ended_at: info.ended_at,
        error,
    }
}

/// Map the file-type strings used by the settings UI to protobuf enums.
#[cfg(feature = "pro")]
fn file_type_from_str(s: &str) -> EncodedFileType {
    match s.to_uppercase().as_str() {
        "MP4" => EncodedFileType::Mp4,
        "OGG" => EncodedFileType::Ogg,
        _ => EncodedFileType::DefaultFiletype,
    }
}

/// Map a stream preset name from the frontend ("FULL_HD_1080" by default) to
/// the SDK's built-in encoding presets.
#[cfg(feature = "pro")]
#[cfg(feature = "pro")]
fn encoding_for_preset(preset: &str) -> EncodingOptions {
    match preset {
        "HD_720" | "H264_720P_30" => encoding::H264_720P_30,
        // "FULL_HD_1080" (the frontend default) and anything else → 1080p30.
        _ => encoding::H264_1080P_30,
    }
}