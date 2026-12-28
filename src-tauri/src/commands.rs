use crate::state::AppState;
use crate::token;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};
use chrono::{NaiveDate, NaiveTime};
use icalendar::{Calendar, Component, Event, EventLike, Property};
use std::fs;

// ── Command modules ──────────────────────────────────────────────
//
// The #[tauri::command] wrappers used to live in lib.rs next to the app
// setup. They are grouped here by domain; lib.rs keeps one
// `generate_handler!` table because Tauri v2 overwrites (not extends)
// `Builder::invoke_handler`, so it can only be installed once.
pub mod contacts;
pub mod devices;
pub mod invitees;
pub mod invites;
pub mod layout;
pub mod meeting;
pub mod messaging;
pub mod participants;
pub mod profile;
pub mod safety;
pub mod schedule;
pub mod servers;
pub mod system;

// The payload used to create an iCalendar event.
#[derive(Debug, Serialize, Deserialize)]
pub struct ICalendarEvent {
    pub ics_id: String,
    pub ics_organizer: String,
    pub ics_attendees: Vec<String>,
    pub ics_room: String,
    pub ics_title: String,
    pub ics_summary: String,
    pub ics_description: String,
    pub ics_start_date: String,
    pub ics_start_time: String,
    pub ics_duration_minutes: u32,
    #[serde(default)]
    pub ics_invite_link: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct HostMeetingData {
    pub url: String,
    pub token: String,
}

/// The host token for `room`, minted on the chosen meeting server.
///
/// `server_id: None` (or absent) means the default server, which is what every
/// pre-multi-server caller asks for. The identity signed into the token is the
/// one saved with the servers; the profile identity stands in when that field
/// was left blank by an older install.
///
/// The API secret is only ever read here in Rust — it never crosses the IPC
/// boundary back into JavaScript (docs/decisions/0004).

#[tauri::command]
pub async fn get_host_meeting_data(
    app: AppHandle,
    room: String,
    server_id: Option<String>,
    state: State<'_, AppState>,
) -> Result<HostMeetingData, String> {
    let book = crate::servers::load(&app)?;
    let profile = book.resolve(server_id.as_deref())?;
    let profile_identity = state.read_data(|data| data.profile.identity.clone())?;
    let identity = host_identity(&book.identity, &profile_identity);

    // Token valid for 24 hours (86400 seconds), signed for the host's own
    // identity rather than a guest's.
    let host_token = token::generate_token(
        &profile.api_key,
        &profile.api_secret,
        &identity,
        &room,
        86400,
    )
    .map_err(|e| format!("Token generation failed: {}", e))?;

    Ok(HostMeetingData {
        url: profile.url.clone(),
        token: host_token,
    })
}

/// Saved server identity, else the profile identity, else a readable fallback —
/// a host token must never be signed for an empty subject.
fn host_identity(saved: &str, profile_identity: &str) -> String {
    if !saved.trim().is_empty() {
        return saved.trim().to_string();
    }
    if !profile_identity.trim().is_empty() {
        return profile_identity.trim().to_string();
    }
    "Host".to_string()
}

#[tauri::command]
pub async fn create_icalendar_event(app: AppHandle, ics: ICalendarEvent) -> Result<String, String> {
    use chrono::Duration;

    let start_date = NaiveDate::parse_from_str(&ics.ics_start_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid start date: {}", e))?;
    let start_time = NaiveTime::parse_from_str(&ics.ics_start_time, "%H:%M")
        .map_err(|e| format!("Invalid start time: {}", e))?;
    let start = start_date.and_time(start_time);

    // Compute end from start + duration
    let end = start + Duration::minutes(ics.ics_duration_minutes as i64);

    let mut event = Event::new();
    event
        .summary(&ics.ics_summary)
        .description(&ics.ics_description)
        .starts(start)
        .ends(end);

    event.append_property(Property::new("UID", ics.ics_id.as_str()));

    if !ics.ics_room.is_empty() {
        event.append_property(Property::new("LOCATION", ics.ics_room.as_str()));
    }

    if !ics.ics_organizer.is_empty() {
        let organizer = format!("mailto:{}", ics.ics_organizer);
        event.append_property(Property::new("ORGANIZER", organizer.as_str()));
    }

    // Add ATTENDEE properties so calendar apps (macOS Calendar, Outlook, etc.)
    // offer to email invitations to each guest when the .ics is opened.
    for attendee_email in &ics.ics_attendees {
        let email = attendee_email.trim();
        if !email.is_empty() {
            let mut attendee_prop = Property::new("ATTENDEE", format!("mailto:{}", email));
            attendee_prop
                .add_parameter("CN", email)
                .add_parameter("RSVP", "TRUE")
                .add_parameter("PARTSTAT", "NEEDS-ACTION")
                .add_parameter("ROLE", "REQ-PARTICIPANT");
            event.append_property(attendee_prop);
        }
    }

    if !ics.ics_invite_link.is_empty() {
        event.append_property(Property::new("URL", ics.ics_invite_link.as_str()));
    }

    let calendar = Calendar::new().push(event).done();

    // Write to the app config directory so the file persists across sessions
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Cannot resolve config dir: {}", e))?;
    let _ = std::fs::create_dir_all(&config_dir);

    let file_name = format!("{}.ics", ics.ics_id);
    let ics_path = config_dir.join(&file_name);
    fs::write(&ics_path, calendar.to_string())
        .map_err(|e| format!("Failed to write .ics file: {}", e))?;

    Ok(ics_path.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn host_identity_prefers_the_saved_server_identity() {
        assert_eq!(host_identity(" Organizer ", "profile-id"), "Organizer");
    }

    #[test]
    fn host_identity_falls_back_to_the_profile_identity_then_a_label() {
        assert_eq!(host_identity("  ", "profile-id"), "profile-id");
        assert_eq!(host_identity("", ""), "Host");
        assert_eq!(host_identity("   ", "  "), "Host");
    }
}
