//! Meeting lifecycle: session creation, the meeting window, and teardown.
//!
//! Extracted from lib.rs so command registration is not the only thing
//! that lives there; the domain logic stays in the sibling module it wraps.

use tauri::{AppHandle, State};

use crate::events::{emit as emit_event, VtEvent};
use crate::session::{create_session, MeetingSession};
use crate::state::AppState;
use crate::window;

/// Resolve the session credentials for `room` on the chosen meeting server.
///
/// `server_id: None` (or absent) means the default server — the case for every
/// instant meeting and for a guest joining by room code.
#[tauri::command]
pub fn get_meeting_session(
    room: String,
    server_id: Option<String>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<MeetingSession, String> {
    let data = state.read_data(|data| data.clone())?;

    create_session(room, server_id, &data, &app)
}

#[tauri::command]
pub async fn open_meeting_window(
    app: AppHandle,
    room: String,
    token: Option<String>,
    url: Option<String>,
    identity: Option<String>,
    display_name: Option<String>,
    width: Option<f64>,
    height: Option<f64>,
) -> Result<String, String> {
    // WebView2 builds its controller through a COM completion that is only
    // dispatched on the thread pumping the UI message loop. Tauri runs
    // *synchronous* commands on a worker thread, so on Windows the meeting
    // window opened blank: its webview sat at about:blank forever (reproduced
    // 2026-12-26 on Windows 11 / WebView2 159 via the remote-debugging port)
    // and the host process could later hang. WKWebView on macOS tolerates the
    // off-main creation, which is why every other platform leg passed.
    let (tx, rx) = tokio::sync::oneshot::channel();
    let app_for_main = app.clone();
    let room_for_event = room.clone();
    app.run_on_main_thread(move || {
        let result = window::spawn_meeting_window(
            &app_for_main,
            room,
            token,
            url,
            identity,
            display_name,
            width,
            height,
        );
        let _ = tx.send(result);
    })
    .map_err(|e| format!("Failed to schedule the meeting window on the main thread: {e}"))?;

    // [CONCERN: We emit MeetingStarted only if the window was created
    //  successfully.  If spawn fails, no event is emitted — correct
    //  behavior.  But the main window has no way to know the meeting
    //  window *failed* to open other than the invoke rejection.]
    let result = rx
        .await
        .map_err(|_| "The meeting window creation was dropped before it finished".to_string())?;
    if result.is_ok() {
        emit_event(
            &app,
            VtEvent::MeetingStarted {
                room: room_for_event,
            },
        );
    }

    result
}

/// Called from the meeting window's JS (`useLiveKitRoom.js`) when the meeting
/// is ending, *before* the window closes.  Emits `MeetingEnded` so the main
/// window can update its state without polling.
///
/// Force-quits and crashes are covered too: `window::spawn_meeting_window`
/// registers a native `Destroyed` hook that emits `MeetingEnded` whenever this
/// command never ran.  The ended-labels registry in `window.rs` guarantees the
/// event is emitted exactly once per meeting window.
///
/// The `window` parameter is injected by Tauri (the *calling* window), so the
/// JS side keeps invoking this with just `{ room }`.
#[tauri::command]
pub fn notify_meeting_ended(
    app: AppHandle,
    window: tauri::WebviewWindow,
    room: String,
) -> Result<(), String> {
    if window::mark_meeting_ended(&window.label()) {
        emit_event(&app, VtEvent::MeetingEnded { room });
    }
    Ok(())
}

/// Collapse/restore the meeting window into a floating presenting bar while
/// the local user shares their screen, so the captured display shows their
/// real desktop instead of an infinite self-mirror.
#[tauri::command]
pub fn set_presenting_mode(window: tauri::WebviewWindow, enabled: bool) -> Result<(), String> {
    if enabled {
        crate::window::enter_presenting(&window)
    } else {
        crate::window::exit_presenting(&window)
    }
}
