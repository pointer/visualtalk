//! Saved contacts — a local address book for meeting invitations.
//!
//! Contacts live in `AppData` (`settings.json`) beside the profile, the notes
//! and the block list, and never leave the device: the Schedule dialog offers
//! them as tick-boxes in front of each address, and Settings → Contacts adds,
//! edits and removes them. Validation reuses the invitee rules from
//! `invitees.rs`, so every saved address is one `normalize_invitees` accepts
//! and a ticked contact can never fail at schedule time.

use serde::{Deserialize, Serialize};
use tauri::State;

use super::invitees::{is_valid_email, normalize_phone_number};
use crate::settings::SavedContact;
use crate::state::AppState;

/// Validate one contact draft and normalise its addresses.
///
/// A contact needs at least one address; each address present must pass the
/// same validation an invitation recipient passes.
fn validate_contact(name: &str, email: &str, phone: &str) -> Result<SavedContact, String> {
    let email = email.trim();
    let phone = phone.trim();
    if email.is_empty() && phone.is_empty() {
        return Err("A contact needs at least an email address or a phone number.".to_string());
    }
    let email = if email.is_empty() {
        String::new()
    } else {
        if !is_valid_email(email) {
            return Err(format!("Invalid email address: {email}"));
        }
        email.to_string()
    };
    let phone = if phone.is_empty() {
        String::new()
    } else {
        normalize_phone_number(phone)?
    };
    Ok(SavedContact {
        id: String::new(),
        name: name.trim().to_string(),
        email,
        phone,
    })
}

/// True when another contact (than the one being updated) already carries the
/// same normalised email, case-insensitively, or the same phone number.
fn is_duplicate(
    contacts: &[SavedContact],
    candidate: &SavedContact,
    ignore_id: Option<&str>,
) -> bool {
    contacts.iter().any(|existing| {
        if ignore_id == Some(existing.id.as_str()) {
            return false;
        }
        let same_email =
            !candidate.email.is_empty() && existing.email.eq_ignore_ascii_case(&candidate.email);
        let same_phone = !candidate.phone.is_empty() && existing.phone == candidate.phone;
        same_email || same_phone
    })
}

fn duplicate_message(candidate: &SavedContact) -> String {
    let kind = if !candidate.email.is_empty() {
        "email"
    } else {
        "phone"
    };
    format!("A contact with this {kind} is already saved.")
}

/// Clock-derived ids, re-rolled on the (in practice impossible) collision: no
/// new dependency for a list of tens of entries.
fn next_id(contacts: &[SavedContact]) -> String {
    let mut millis = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0);
    let mut id = format!("c{millis}");
    while contacts.iter().any(|contact| contact.id == id) {
        millis += 1;
        id = format!("c{millis}");
    }
    id
}

pub(crate) fn insert_contact(
    contacts: &mut Vec<SavedContact>,
    name: &str,
    email: &str,
    phone: &str,
) -> Result<(), String> {
    let mut contact = validate_contact(name, email, phone)?;
    if is_duplicate(contacts, &contact, None) {
        return Err(duplicate_message(&contact));
    }
    contact.id = next_id(contacts);
    contacts.push(contact);
    Ok(())
}

pub(crate) fn replace_contact(
    contacts: &mut Vec<SavedContact>,
    id: &str,
    name: &str,
    email: &str,
    phone: &str,
) -> Result<(), String> {
    let id = id.trim();
    if id.is_empty() {
        return Err("No contact selected".to_string());
    }
    let contact = validate_contact(name, email, phone)?;
    if !contacts.iter().any(|existing| existing.id == id) {
        return Err("Unknown contact".to_string());
    }
    if is_duplicate(contacts, &contact, Some(id)) {
        return Err(duplicate_message(&contact));
    }
    for existing in contacts.iter_mut() {
        if existing.id == id {
            *existing = SavedContact {
                id: id.to_string(),
                ..contact.clone()
            };
        }
    }
    Ok(())
}

pub(crate) fn delete_contact(contacts: &mut Vec<SavedContact>, id: &str) -> Result<(), String> {
    let id = id.trim();
    if !contacts.iter().any(|existing| existing.id == id) {
        return Err("Unknown contact".to_string());
    }
    contacts.retain(|existing| existing.id != id);
    Ok(())
}

/// Delete every contact whose id appears in `ids`; returns how many rows went.
///
/// Unknown ids are ignored on purpose: a bulk delete carries a selection the
/// UI captured earlier, and a row another window already removed must not make
/// the whole action fail. Repeating the same request is therefore a no-op.
pub(crate) fn delete_contacts(contacts: &mut Vec<SavedContact>, ids: &[String]) -> usize {
    let before = contacts.len();
    contacts.retain(|existing| !ids.iter().any(|id| id.trim() == existing.id));
    before - contacts.len()
}

/// Empty the address book (Settings → Contacts "Delete all"); returns how many
/// rows went. The rest of `AppData` — profile, notes, block list — is untouched.
pub(crate) fn delete_all_contacts(contacts: &mut Vec<SavedContact>) -> usize {
    let removed = contacts.len();
    contacts.clear();
    removed
}

/// The saved contact list, oldest first.
#[tauri::command]
pub fn get_contacts(state: State<'_, AppState>) -> Result<Vec<SavedContact>, String> {
    state.read_data(|data| data.contacts.clone())
}

/// Add one contact; returns the updated list so the UI applies it directly,
/// the same contract `set_participant_blocked` uses.
#[tauri::command]
pub fn add_contact(
    state: State<'_, AppState>,
    name: String,
    email: String,
    phone: String,
) -> Result<Vec<SavedContact>, String> {
    state.update_data(|data| {
        insert_contact(&mut data.contacts, &name, &email, &phone)?;
        Ok(data.contacts.clone())
    })?
}

/// Edit one contact by id; returns the updated list.
#[tauri::command]
pub fn update_contact(
    state: State<'_, AppState>,
    id: String,
    name: String,
    email: String,
    phone: String,
) -> Result<Vec<SavedContact>, String> {
    state.update_data(|data| {
        replace_contact(&mut data.contacts, &id, &name, &email, &phone)?;
        Ok(data.contacts.clone())
    })?
}

/// Delete one contact by id; returns the updated list.
#[tauri::command]
pub fn remove_contact(state: State<'_, AppState>, id: String) -> Result<Vec<SavedContact>, String> {
    state.update_data(|data| {
        delete_contact(&mut data.contacts, &id)?;
        Ok(data.contacts.clone())
    })?
}

/// Delete several contacts at once (the Settings → Contacts bulk selection);
/// returns the updated list. Ids that are no longer saved are skipped, so a
/// stale selection still succeeds instead of failing the whole action.
#[tauri::command]
pub fn remove_contacts(
    state: State<'_, AppState>,
    ids: Vec<String>,
) -> Result<Vec<SavedContact>, String> {
    state.update_data(|data| {
        delete_contacts(&mut data.contacts, &ids);
        Ok(data.contacts.clone())
    })?
}

/// Delete the whole saved-contact list; returns the (now empty) list. Only the
/// address book is cleared — profile, notes and the block list stay.
#[tauri::command]
pub fn remove_all_contacts(state: State<'_, AppState>) -> Result<Vec<SavedContact>, String> {
    state.update_data(|data| {
        delete_all_contacts(&mut data.contacts);
        Ok(data.contacts.clone())
    })?
}

/// One parsed row of a bulk import: the webview parses CSV / vCard, Rust
/// validates and dedupes so the invite rules stay the single source of truth.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct ContactDraft {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub phone: String,
}

/// Outcome of a bulk import.
#[derive(Debug, Default, Serialize)]
pub struct ImportReport {
    pub added: usize,
    pub duplicates: usize,
    /// Human-readable messages for the rows that failed validation.
    pub invalid: Vec<String>,
}

/// A file import is bounded so a mistaken multi-megabyte export fails fast
/// instead of holding the app-data lock through a very long update.
const MAX_IMPORT_ROWS: usize = 500;

fn import_contacts_into(
    contacts: &mut Vec<SavedContact>,
    drafts: &[ContactDraft],
) -> Result<ImportReport, String> {
    if drafts.len() > MAX_IMPORT_ROWS {
        return Err(format!(
            "An import can carry at most {MAX_IMPORT_ROWS} rows; the file had {}.",
            drafts.len()
        ));
    }
    let mut report = ImportReport::default();
    for (index, draft) in drafts.iter().enumerate() {
        if draft.name.trim().is_empty()
            && draft.email.trim().is_empty()
            && draft.phone.trim().is_empty()
        {
            continue;
        }
        match validate_contact(&draft.name, &draft.email, &draft.phone) {
            Ok(candidate) => {
                if is_duplicate(contacts, &candidate, None) {
                    report.duplicates += 1;
                } else {
                    let mut contact = candidate;
                    contact.id = next_id(contacts);
                    contacts.push(contact);
                    report.added += 1;
                }
            }
            Err(message) => report.invalid.push(format!("Row {}: {message}", index + 1)),
        }
    }
    Ok(report)
}

/// Bulk-add contacts from a parsed file; skips duplicates and reports invalid
/// rows instead of failing the whole import.
#[tauri::command]
pub fn import_contacts(
    state: State<'_, AppState>,
    drafts: Vec<ContactDraft>,
) -> Result<ImportReport, String> {
    state.update_data(|data| import_contacts_into(&mut data.contacts, &drafts))?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn contact(email: &str, phone: &str) -> SavedContact {
        SavedContact {
            id: format!("c-{email}-{phone}"),
            name: "Test".to_string(),
            email: email.to_string(),
            phone: phone.to_string(),
        }
    }

    #[test]
    fn a_contact_needs_at_least_one_address() {
        let err = validate_contact("Alice", "", "").unwrap_err();
        assert!(err.contains("at least an email"));
    }

    #[test]
    fn addresses_are_validated_and_normalised() {
        let saved = validate_contact(" Alice ", "Alice@Example.com", "+33 (6) 12 34 56 78").unwrap();
        assert_eq!(saved.name, "Alice");
        assert_eq!(saved.email, "Alice@Example.com");
        assert_eq!(saved.phone, "+33612345678");
        assert!(validate_contact("Bob", "not-an-email", "").is_err());
        assert!(validate_contact("Bob", "", "123-ABC").is_err());
    }

    #[test]
    fn duplicates_match_case_insensitive_email_or_same_phone() {
        let list = vec![contact("Alice@example.com", "+33612345678")];
        let by_email = validate_contact("Other", "alice@EXAMPLE.com", "").unwrap();
        let by_phone = validate_contact("Other", "", "+33612345678").unwrap();
        let fresh = validate_contact("Other", "bob@example.com", "+442079460000").unwrap();
        assert!(is_duplicate(&list, &by_email, None));
        assert!(is_duplicate(&list, &by_phone, None));
        assert!(!is_duplicate(&list, &fresh, None));
        // Updating the owner of an address is not a duplicate of itself.
        assert!(!is_duplicate(&list, &by_email, Some(list[0].id.as_str())));
    }

    #[test]
    fn insert_replace_delete_round_trip() {
        let mut list = Vec::new();
        insert_contact(&mut list, "Alice", "alice@example.com", "").unwrap();
        assert_eq!(list.len(), 1);
        assert!(!list[0].id.is_empty());
        assert!(insert_contact(&mut list, "", "ALICE@example.com", "").is_err());

        let id = list[0].id.clone();
        replace_contact(&mut list, &id, "Alice B", "", "+14155550100").unwrap();
        assert_eq!(list[0].name, "Alice B");
        assert_eq!(list[0].email, "");
        assert_eq!(list[0].phone, "+14155550100");

        assert!(delete_contact(&mut list, "nope").is_err());
        delete_contact(&mut list, &id).unwrap();
        assert!(list.is_empty());
    }

    #[test]
    fn next_id_stays_unique_when_the_clock_collides() {
        let taken = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis();
        let list = vec![SavedContact {
            id: format!("c{taken}"),
            ..Default::default()
        }];
        let id = next_id(&list);
        assert_ne!(id, list[0].id);
    }

    /// Old settings.json files (written before contacts existed) must still
    /// deserialize: the field is `#[serde(default)]`.
    #[test]
    fn settings_without_a_contacts_key_still_load() {
        let mut value = serde_json::to_value(crate::settings::AppData::default()).unwrap();
        value.as_object_mut().unwrap().remove("contacts");
        let loaded: crate::settings::AppData = serde_json::from_value(value).unwrap();
        assert!(loaded.contacts.is_empty());
    }

    /// Command-level persistence: an inserted contact survives a reload from
    /// disk — the property the Settings UI relies on when it re-reads.
    #[test]
    fn added_contacts_survive_a_reload() {
        let dir = std::env::temp_dir().join(format!("vt-contacts-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let state = AppState::new(dir.clone());
        state
            .update_data(|data| insert_contact(&mut data.contacts, "Alice", "alice@example.com", ""))
            .unwrap()
            .unwrap();
        let reloaded = AppState::new(dir.clone());
        let contacts = reloaded.read_data(|data| data.contacts.clone()).unwrap();
        assert_eq!(contacts.len(), 1);
        assert_eq!(contacts[0].email, "alice@example.com");
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Three contacts with distinct addresses — the fixture the bulk-delete
    /// tests share.
    fn three_contacts() -> Vec<SavedContact> {
        let mut list = Vec::new();
        insert_contact(&mut list, "Alice", "alice@example.com", "").unwrap();
        insert_contact(&mut list, "Bob", "bob@example.com", "").unwrap();
        insert_contact(&mut list, "Cara", "cara@example.com", "").unwrap();
        list
    }

    #[test]
    fn bulk_delete_removes_only_the_selected_rows() {
        let mut list = three_contacts();
        let doomed = vec![list[0].id.clone(), list[2].id.clone()];
        assert_eq!(delete_contacts(&mut list, &doomed), 2);
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].email, "bob@example.com");
    }

    #[test]
    fn bulk_delete_ignores_unknown_and_repeated_ids() {
        let mut list = three_contacts();
        let ids = vec![
            list[1].id.clone(),
            "already-gone".to_string(),
            "  ".to_string(),
        ];
        assert_eq!(delete_contacts(&mut list, &ids), 1);
        // Replaying the same request is a no-op, not an error: the UI may hold
        // a selection from before another window deleted the row.
        assert_eq!(delete_contacts(&mut list, &ids), 0);
        assert_eq!(list.len(), 2);
    }

    #[test]
    fn deleting_all_contacts_empties_the_list() {
        let mut list = three_contacts();
        assert_eq!(delete_all_contacts(&mut list), 3);
        assert!(list.is_empty());
        // ...and an already-empty book stays a clean no-op.
        assert_eq!(delete_all_contacts(&mut list), 0);
    }

    #[test]
    fn bulk_delete_and_delete_all_persist_to_disk() {
        let dir = std::env::temp_dir().join(format!("vt-contacts-bulk-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let state = AppState::new(dir.clone());
        state
            .update_data(|data| {
                data.contacts = three_contacts();
                data.notes = "keep me".to_string();
            })
            .unwrap();

        let keep = state.read_data(|data| data.contacts[1].id.clone()).unwrap();
        state
            .update_data(|data| {
                let other = data
                    .contacts
                    .iter()
                    .filter(|contact| contact.id != keep)
                    .map(|contact| contact.id.clone())
                    .collect::<Vec<_>>();
                delete_contacts(&mut data.contacts, &other);
            })
            .unwrap();

        let reloaded = AppState::new(dir.clone());
        let contacts = reloaded.read_data(|data| data.contacts.clone()).unwrap();
        assert_eq!(contacts.len(), 1);
        assert_eq!(contacts[0].id, keep);

        reloaded
            .update_data(|data| delete_all_contacts(&mut data.contacts))
            .unwrap();
        let again = AppState::new(dir.clone());
        assert!(again
            .read_data(|data| data.contacts.clone())
            .unwrap()
            .is_empty());
        // Clearing the address book must not reset anything else.
        assert_eq!(
            again.read_data(|data| data.notes.clone()).unwrap(),
            "keep me"
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn import_adds_valid_rows_skips_duplicates_and_reports_invalid() {
        let mut list = Vec::new();
        let drafts = vec![
            ContactDraft {
                name: "Alice".into(),
                email: "alice@example.com".into(),
                phone: String::new(),
            },
            ContactDraft {
                name: "Alice dup".into(),
                email: "ALICE@example.com".into(),
                phone: String::new(),
            },
            ContactDraft {
                name: "Bad".into(),
                email: "not-an-email".into(),
                phone: String::new(),
            },
            ContactDraft {
                name: "Bob".into(),
                email: String::new(),
                phone: "+14155550100".into(),
            },
            ContactDraft::default(),
        ];
        let report = import_contacts_into(&mut list, &drafts).unwrap();
        assert_eq!(report.added, 2);
        assert_eq!(report.duplicates, 1);
        assert_eq!(report.invalid.len(), 1);
        assert!(report.invalid[0].contains("Row 3"));
        assert_eq!(list.len(), 2);
    }

    #[test]
    fn import_refuses_oversized_batches() {
        let mut list = Vec::new();
        let drafts = vec![ContactDraft::default(); MAX_IMPORT_ROWS + 1];
        let err = import_contacts_into(&mut list, &drafts).unwrap_err();
        assert!(err.contains("at most"));
        assert!(list.is_empty());
    }
}
