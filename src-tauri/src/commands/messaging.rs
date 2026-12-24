use std::sync::OnceLock;
use std::time::Duration;

use keyring::v1::{Entry, Error as KeyringError};
use lettre::message::{header, Attachment, Mailbox, Message, MultiPart, SinglePart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Tokio1Executor};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use tauri::State;

use super::invitees::{is_valid_email, normalize_recipient_values, InviteDeliveryMethod};
use super::invites::{is_invite_link, AttendeeInvite};
use crate::settings::{MessagingConfig, SmtpSecurity};
use crate::state::AppState;

const KEYRING_SERVICE: &str = "com.katebg.visualtalk.messaging";
const SMTP_PASSWORD_KEY: &str = "smtp-password";
const TWILIO_AUTH_TOKEN_KEY: &str = "twilio-auth-token";
const TWILIO_API_BASE: &str = "https://api.twilio.com/2010-04-01/Accounts";
const MAX_MESSAGE_LENGTH: usize = 1_500;

/// `Content-ID` the HTML part points at (`cid:…`). It only has to be unique
/// inside one message, so a constant is enough — and it keeps the HTML part and
/// the inline part from drifting apart.
const QR_CONTENT_ID: &str = "visualtalk-invite-qr";

/// File name of the QR part. Used for the inline disposition *and* for the
/// second, plain attachment copy: a tappable file is the shortest path a guest
/// has to the code on a phone (ADR 0019).
const QR_FILE_NAME: &str = "visualtalk-invite-qr.png";

/// Pre-flight failures that repeat identically for every guest, so the bulk
/// dispatcher stops after the first one instead of piling up copies
/// (`stops_the_batch` compares against these exact strings). Each names the
/// place to fix it, because the alternative is a wall of text in the feedback
/// dialog with no clue where to start.
pub(super) const NO_SMTP_CONFIG: &str =
    "Configure the SMTP server, username, and sender address in Settings.";
pub(super) const NO_SMTP_PASSWORD: &str =
    "No SMTP password is saved on this device: open Settings → Invitations, paste your App Password, and send again.";
pub(super) const NO_TWILIO_CONFIG: &str =
    "Configure the Twilio Account SID and sender phone in Settings.";
pub(super) const NO_TWILIO_TOKEN: &str =
    "Save the Twilio authentication token in Settings before sending SMS.";

#[derive(Debug, Serialize)]
pub struct MessagingSettingsResponse {
    pub settings: MessagingConfig,
    pub smtp_password_configured: bool,
    pub twilio_auth_token_configured: bool,
}

#[derive(Debug, Deserialize)]
pub struct SendInviteRequest {
    pub invite: AttendeeInvite,
    pub meeting_title: String,
    pub meeting_room: String,
    pub meeting_date: String,
    pub meeting_time: String,
    pub share_link_label: String,
    /// Localised one-liner telling the guest what to do with the QR code. Empty
    /// — an older caller, or SMS — simply omits the line (ADR 0019).
    #[serde(default)]
    pub qr_hint: String,
}

#[tauri::command]
pub fn get_messaging_settings(
    state: State<'_, AppState>,
) -> Result<MessagingSettingsResponse, String> {
    let settings = state.read_data(|data| data.messaging.clone())?;
    Ok(MessagingSettingsResponse {
        settings,
        smtp_password_configured: get_secret(SMTP_PASSWORD_KEY)?.is_some(),
        twilio_auth_token_configured: get_secret(TWILIO_AUTH_TOKEN_KEY)?.is_some(),
    })
}

#[tauri::command]
pub fn update_messaging_settings(
    settings: MessagingConfig,
    smtp_password: Option<String>,
    clear_smtp_password: bool,
    twilio_auth_token: Option<String>,
    clear_twilio_auth_token: bool,
    state: State<'_, AppState>,
) -> Result<MessagingSettingsResponse, String> {
    let settings = validate_messaging_config(settings)?;

    update_secret(SMTP_PASSWORD_KEY, smtp_password, clear_smtp_password)?;
    update_secret(
        TWILIO_AUTH_TOKEN_KEY,
        twilio_auth_token,
        clear_twilio_auth_token,
    )?;

    let response = MessagingSettingsResponse {
        settings,
        smtp_password_configured: get_secret(SMTP_PASSWORD_KEY)?.is_some(),
        twilio_auth_token_configured: get_secret(TWILIO_AUTH_TOKEN_KEY)?.is_some(),
    };
    state.update_data(|data| data.messaging = response.settings.clone())?;
    Ok(response)
}

/// Meeting-level details shared by every invitation in a batch.
///
/// Kept apart from `AttendeeInvite` (which is per-guest) so bulk sending does
/// not repeat the same strings on every row — that duplication is what made
/// `schedule::send_invitations` deserialize-fail once already.
#[derive(Debug)]
pub(super) struct InviteContext {
    pub meeting_title: String,
    pub meeting_room: String,
    pub meeting_date: String,
    pub meeting_time: String,
    pub share_link_label: String,
    /// Localised "on your phone, open the code" line; appended to email bodies
    /// only, and only when the code actually rendered (ADR 0019).
    pub qr_hint: String,
}

#[tauri::command]
pub async fn send_meeting_invite(
    request: SendInviteRequest,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let settings = validate_messaging_config(state.read_data(|data| data.messaging.clone())?)?;
    let context = InviteContext {
        meeting_title: request.meeting_title,
        meeting_room: request.meeting_room,
        meeting_date: request.meeting_date,
        meeting_time: request.meeting_time,
        share_link_label: request.share_link_label,
        qr_hint: request.qr_hint,
    };
    deliver_invite(&settings, &request.invite, &context).await
}

/// Validate one invitation and hand it to the transport its guest was invited
/// on.
///
/// Shared by `send_meeting_invite` (single row) and `schedule::send_invitations`
/// (bulk) so the two paths cannot drift on validation rules or message format.
/// One invitation, checked and rendered, ready for either transport.
///
/// Validation is split from delivery so the bulk dispatcher can settle every
/// row first: a guest the user must fix (no address, broken link) gets that
/// message even when the batch has already stopped on a credential failure.
pub(super) struct PreparedInvite {
    method: InviteDeliveryMethod,
    recipient: String,
    subject: String,
    body: String,
    /// Rendered QR code, email only: the SMS body carries text and nothing else.
    qr_png: Option<Vec<u8>>,
}

/// The per-invitation checks and the message body. No I/O, so this runs for
/// every row before the dispatcher decides whether the transport is worth
/// calling at all.
pub(super) fn prepare_invite(
    invite: &AttendeeInvite,
    context: &InviteContext,
) -> Result<PreparedInvite, String> {
    let recipient = invite
        .recipient
        .as_deref()
        .map(str::trim)
        .filter(|recipient| !recipient.is_empty())
        .ok_or("Add a recipient before sending this invitation.")?;
    let link = invite.invite_link.trim();
    if !is_invite_link(link) {
        return Err("The invitation link is invalid.".to_string());
    }
    let subject = context.meeting_title.trim();
    if subject.is_empty()
        || subject.len() > 200
        || subject.chars().any(char::is_control)
        || context.meeting_room.len() > 128
        || context.meeting_date.len() > 64
        || context.meeting_time.len() > 64
    {
        return Err("The invitation title or meeting details are invalid.".to_string());
    }

    // A QR code for the same link, so a guest reading the mail on a phone can
    // get to the meeting without selecting a 400-character token (ADR 0019).
    // A render failure degrades to a plain invitation: the link below still
    // works, and blocking the send would be worse than a missing picture.
    let qr_png = match invite.delivery_method {
        InviteDeliveryMethod::Email => crate::qr::render_png(link).ok(),
        InviteDeliveryMethod::Sms => None,
    };
    let hint = match (&qr_png, context.qr_hint.trim()) {
        (Some(_), hint) if !hint.is_empty() => format!("{hint}\n\n"),
        _ => String::new(),
    };

    let body = format!(
        "{}\n\n{} {}\n\n{}Room: {}\nDate: {} at {}\n",
        subject,
        context.share_link_label.trim(),
        link,
        hint,
        context.meeting_room.trim(),
        context.meeting_date.trim(),
        context.meeting_time.trim()
    );
    if body.chars().count() > MAX_MESSAGE_LENGTH {
        return Err(format!(
            "The invitation message exceeds the {MAX_MESSAGE_LENGTH}-character sending limit."
        ));
    }

    Ok(PreparedInvite {
        method: invite.delivery_method,
        recipient: recipient.to_string(),
        subject: subject.to_string(),
        body,
        qr_png,
    })
}

/// Hand a prepared invitation to its transport.
pub(super) async fn deliver_prepared(
    settings: &MessagingConfig,
    prepared: &PreparedInvite,
) -> Result<(), String> {
    match prepared.method {
        InviteDeliveryMethod::Email => {
            send_email(
                settings,
                &prepared.recipient,
                &prepared.subject,
                &prepared.body,
                prepared.qr_png.as_deref(),
            )
            .await
        }
        InviteDeliveryMethod::Sms => send_sms(settings, &prepared.recipient, &prepared.body).await,
    }
}

pub(super) async fn deliver_invite(
    settings: &MessagingConfig,
    invite: &AttendeeInvite,
    context: &InviteContext,
) -> Result<(), String> {
    let prepared = prepare_invite(invite, context)?;
    deliver_prepared(settings, &prepared).await
}

pub(super) fn validate_messaging_config(
    mut settings: MessagingConfig,
) -> Result<MessagingConfig, String> {
    if settings.smtp_port == 0 {
        return Err("SMTP port must be between 1 and 65535.".to_string());
    }
    if settings.smtp_host.len() > 253
        || settings.smtp_host.chars().any(char::is_whitespace)
        || settings.smtp_host.contains("://")
    {
        return Err("Enter an SMTP host name without a URL scheme.".to_string());
    }
    settings.smtp_host = settings.smtp_host.trim().to_string();
    if settings
        .smtp_host
        .chars()
        .any(|character| character.is_control())
    {
        return Err("SMTP host contains invalid characters.".to_string());
    }
    settings.smtp_username = settings.smtp_username.trim().to_string();
    settings.smtp_from_email = settings.smtp_from_email.trim().to_string();
    settings.smtp_from_name = settings.smtp_from_name.trim().to_string();
    if settings.smtp_from_name.chars().any(char::is_control) {
        return Err("Sender name contains invalid characters.".to_string());
    }
    if !settings.smtp_from_email.is_empty() && !is_valid_email(&settings.smtp_from_email) {
        return Err("Enter a valid sender email address.".to_string());
    }

    settings.twilio_account_sid = settings.twilio_account_sid.trim().to_string();
    if !settings.twilio_account_sid.is_empty()
        && (!settings.twilio_account_sid.starts_with("AC")
            || settings.twilio_account_sid.len() != 34
            || !settings.twilio_account_sid[2..]
                .chars()
                .all(|character| character.is_ascii_hexdigit()))
    {
        return Err("Enter a valid Twilio Account SID.".to_string());
    }
    settings.twilio_from_phone = settings.twilio_from_phone.trim().to_string();
    if !settings.twilio_from_phone.is_empty() {
        let normalized = normalize_recipient_values(
            std::slice::from_ref(&settings.twilio_from_phone),
            InviteDeliveryMethod::Sms,
        )?
        .into_iter()
        .next()
        .ok_or("Enter a valid Twilio sender phone number.")?;
        if !normalized.starts_with('+') {
            return Err(
                "Twilio sender numbers must include the country code, beginning with +."
                    .to_string(),
            );
        }
        settings.twilio_from_phone = normalized;
    }
    Ok(settings)
}

async fn send_email(
    settings: &MessagingConfig,
    recipient: &str,
    subject: &str,
    body: &str,
    qr_png: Option<&[u8]>,
) -> Result<(), String> {
    if settings.smtp_host.is_empty()
        || settings.smtp_username.is_empty()
        || settings.smtp_from_email.is_empty()
    {
        return Err(NO_SMTP_CONFIG.to_string());
    }
    let password = get_secret(SMTP_PASSWORD_KEY)?
        .filter(|password| !password.is_empty())
        .ok_or(NO_SMTP_PASSWORD)?;
    // Applied at send time, not at save time: this also repairs a password
    // stored before the grouping was tolerated, with no re-save needed.
    let password = normalize_smtp_password(&password);
    if !is_valid_email(recipient) {
        return Err("The invitation recipient is not a valid email address.".to_string());
    }

    let from_address = settings
        .smtp_from_email
        .parse()
        .map_err(|error| format!("Invalid SMTP sender address: {error}"))?;
    let from = if settings.smtp_from_name.is_empty() {
        Mailbox::new(None, from_address)
    } else {
        Mailbox::new(Some(settings.smtp_from_name.clone()), from_address)
    };
    let to = recipient
        .parse::<Mailbox>()
        .map_err(|error| format!("Invalid invitation recipient: {error}"))?;
    let email = build_email_message(from, to, subject, body, qr_png)?;
    let credentials = Credentials::new(settings.smtp_username.clone(), password);

    let builder = match settings.smtp_security {
        SmtpSecurity::StartTls => {
            AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&settings.smtp_host)
        }
        SmtpSecurity::Tls => AsyncSmtpTransport::<Tokio1Executor>::relay(&settings.smtp_host),
    }
    .map_err(|error| format!("Invalid SMTP server settings: {error}"))?;
    let mailer = builder
        .port(settings.smtp_port)
        .credentials(credentials)
        .timeout(Some(Duration::from_secs(30)))
        .build();
    mailer.send(email).await.map_err(|error| {
        let raw = error.to_string();
        match authentication_hint(&settings.smtp_host) {
            Some(hint) if is_authentication_failure(&raw) => {
                format!("SMTP delivery failed: {raw}\n{hint}")
            }
            _ => format!("SMTP delivery failed: {raw}"),
        }
    })?;
    Ok(())
}

/// Builds the invitation message, with the QR code woven in when there is one
/// (ADR 0019).
///
/// Structure, deliberately the one mail clients handle best:
///
/// ```text
/// multipart/mixed            ← the tappable file copy of the code
/// ├── multipart/related      ← what the body renders
/// │   ├── multipart/alternative
/// │   │   ├── text/plain     ← the link, for clients that block images
/// │   │   └── text/html      ← same words + <img src="cid:…">
/// │   └── image/png (inline, Content-ID: visualtalk-invite-qr)
/// └── image/png (attachment: visualtalk-invite-qr.png)
/// ```
///
/// The plain-text twin is not decoration: a guest on a phone whose client strips
/// images still gets a working invitation, and the attachment is the shortest
/// gesture path for the same-phone QR flow.
fn build_email_message(
    from: Mailbox,
    to: Mailbox,
    subject: &str,
    body: &str,
    qr_png: Option<&[u8]>,
) -> Result<Message, String> {
    let builder = Message::builder().from(from).to(to).subject(subject.trim());
    let build_error =
        |error: lettre::error::Error| format!("Could not build the invitation email: {error}");

    let Some(png) = qr_png else {
        return builder.body(body.to_string()).map_err(build_error);
    };
    let png_type = header::ContentType::parse("image/png")
        .map_err(|error| format!("Could not declare the QR image type: {error}"))?;

    let related = MultiPart::related()
        .multipart(
            MultiPart::alternative()
                .singlepart(SinglePart::plain(body.to_string()))
                .singlepart(SinglePart::html(html_body(body))),
        )
        .singlepart(
            Attachment::new_inline_with_name(QR_CONTENT_ID.to_string(), QR_FILE_NAME.to_string())
                .body(png.to_vec(), png_type.clone()),
        );

    let mixed = MultiPart::mixed()
        .multipart(related)
        .singlepart(Attachment::new(QR_FILE_NAME.to_string()).body(png.to_vec(), png_type));

    builder.multipart(mixed).map_err(build_error)
}

/// The HTML twin of the plain-text body, plus the code.
///
/// Every line is escaped: the body carries user-supplied meeting titles, and a
/// title is never a markup vector.
fn html_body(body: &str) -> String {
    let mut html = String::from(
        "<div style=\"font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;\
font-size:15px;line-height:1.55;color:#1c1c1e\">",
    );
    for (index, line) in body.lines().enumerate() {
        if index > 0 {
            html.push_str("<br>");
        }
        html.push_str(&escape_html(line));
    }
    html.push_str(&format!(
        "<br><br><img src=\"cid:{QR_CONTENT_ID}\" alt=\"VisualTalk invitation QR code\" \
width=\"320\" style=\"width:320px;max-width:100%;height:auto;image-rendering:pixelated\">"
    ));
    html.push_str("</div>");
    html
}

fn escape_html(value: &str) -> String {
    let mut escaped = String::with_capacity(value.len());
    for character in value.chars() {
        match character {
            '&' => escaped.push_str("&amp;"),
            '<' => escaped.push_str("&lt;"),
            '>' => escaped.push_str("&gt;"),
            '"' => escaped.push_str("&quot;"),
            '\'' => escaped.push_str("&#39;"),
            other => escaped.push(other),
        }
    }
    escaped
}

/// Google prints app passwords grouped in fours — `abcd efgh ijkl mnop` — while
/// SMTP expects the 16 characters unbroken, so the value exactly as the web page
/// shows it is what a user pastes and what the server then rejects. Drop the
/// spaces for that shape only; every other secret is returned untouched, so a
/// password that legitimately contains spaces still works.
fn normalize_smtp_password(password: &str) -> String {
    let compact: String = password.chars().filter(|c| !c.is_whitespace()).collect();
    let grouped_in_fours = password
        .split_whitespace()
        .map(str::len)
        .collect::<Vec<_>>()
        == [4, 4, 4, 4];
    if grouped_in_fours && compact.len() == 16 && compact.chars().all(|c| c.is_ascii_alphabetic()) {
        compact
    } else {
        password.to_string()
    }
}

/// True when the SMTP error is a credential rejection rather than a network or
/// TLS problem: retrying with the same credentials can only fail again, so the
/// message is worth explaining. 535 / 5.7.8 are the standard replies Gmail,
/// Microsoft 365 and most other relays send for "wrong username or password".
///
/// `pub(super)` because the bulk dispatcher uses it to stop a batch: one bad
/// password would otherwise be replayed against the server once per guest.
pub(super) fn is_authentication_failure(error: &str) -> bool {
    let lower = error.to_ascii_lowercase();
    error.contains("535")
        || error.contains("5.7.8")
        || lower.contains("username and password not accepted")
        || lower.contains("invalid credentials")
        || lower.contains("authentication failed")
}

/// One actionable sentence for a refused sign-in, tailored to the host.
///
/// The provider's own text ("535 5.7.8 Username and Password not accepted … go
/// to support.google.com") names the symptom but not the cause, and the cause
/// is nearly always the same mistake: the account password was used where an
/// app password is required. Kept to a single line because one bad credential
/// fails every invitation in a batch — the step-by-step lives in
/// Settings → Invitations.
fn authentication_hint(host: &str) -> Option<&'static str> {
    let host = host.to_ascii_lowercase();
    if host.contains("gmail") || host.contains("google") {
        Some(
            "Gmail rejects your account password — use a 16-character App Password (steps in Settings → Invitations).",
        )
    } else if host.contains("outlook") || host.contains("office365") || host.contains("microsoft") {
        Some(
            "Microsoft 365 refuses password sign-in — enable SMTP AUTH on the mailbox or use an App Password (steps in Settings → Invitations).",
        )
    } else {
        None
    }
}

/// True when every remaining row of a batch would fail for the same reason, so
/// the dispatcher should stop instead of repeating it once per guest: the
/// transport is not configured, the credential is missing, or the provider
/// rejected the sign-in. A bad recipient or a rejected message is per-row and
/// deliberately does not match.
pub(super) fn stops_the_batch(error: &str) -> bool {
    if error == NO_SMTP_CONFIG
        || error == NO_SMTP_PASSWORD
        || error == NO_TWILIO_CONFIG
        || error == NO_TWILIO_TOKEN
    {
        return true;
    }
    is_authentication_failure(error)
}

async fn send_sms(settings: &MessagingConfig, recipient: &str, body: &str) -> Result<(), String> {
    let account_sid = settings.twilio_account_sid.trim();
    let from = settings.twilio_from_phone.trim();
    let auth_token = get_secret(TWILIO_AUTH_TOKEN_KEY)?
        .filter(|token| !token.is_empty())
        .ok_or(NO_TWILIO_TOKEN)?;
    if account_sid.is_empty() || from.is_empty() {
        return Err(NO_TWILIO_CONFIG.to_string());
    }
    let recipient =
        normalize_recipient_values(&[recipient.to_string()], InviteDeliveryMethod::Sms)?
            .into_iter()
            .next()
            .ok_or("Enter a valid SMS recipient.")?;
    if !recipient.starts_with('+') {
        return Err(
            "Twilio requires recipient phone numbers with a country code, beginning with +."
                .to_string(),
        );
    }

    let client = Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|error| format!("Could not initialize SMS delivery: {error}"))?;
    let response = client
        .post(format!("{TWILIO_API_BASE}/{account_sid}/Messages.json"))
        .basic_auth(account_sid, Some(auth_token))
        .form(&[("From", from), ("To", recipient.as_str()), ("Body", body)])
        .send()
        .await
        .map_err(|error| format!("SMS delivery failed: {error}"))?;
    let status = response.status();
    if !status.is_success() {
        let provider_message = response.text().await.map_err(|error| {
            format!("SMS provider returned {status}; could not read its response: {error}")
        })?;
        return Err(format!(
            "SMS provider rejected the message ({status}): {provider_message}"
        ));
    }
    Ok(())
}

/// What one secret update should do.
///
/// Split out from `update_secret` because the ordering bug this replaces was
/// invisible: `clear` used to win over a typed value, so ticking "Remove saved
/// credential" and pasting a new password deleted the saved one and threw the
/// pasted value away — the save still reported success, and the next send said
/// "Save the SMTP password in Settings".
#[derive(Debug, PartialEq)]
enum SecretAction {
    Store(String),
    Delete,
    Keep,
}

/// Decide from the two form fields what happens to one secret.
///
/// A typed value always wins: the field and the checkbox answer the same
/// question, and the field is emptied after every save, so a value can only be
/// new. `clear` therefore only deletes when nothing was typed.
fn secret_action(value: Option<String>, clear: bool) -> Result<SecretAction, String> {
    if let Some(value) = value.filter(|value| !value.trim().is_empty()) {
        if value.len() > 2_048 || value.chars().any(char::is_control) {
            return Err("Credential values must be under 2048 characters and contain no control characters.".to_string());
        }
        return Ok(SecretAction::Store(value));
    }
    Ok(if clear {
        SecretAction::Delete
    } else {
        SecretAction::Keep
    })
}

fn update_secret(key: &str, value: Option<String>, clear: bool) -> Result<(), String> {
    match secret_action(value, clear)? {
        SecretAction::Store(value) => set_secret(key, &value),
        SecretAction::Delete => delete_secret(key),
        SecretAction::Keep => Ok(()),
    }
}

fn get_secret(key: &str) -> Result<Option<String>, String> {
    initialize_credential_store()?;
    let entry = Entry::new(KEYRING_SERVICE, key).map_err(|error| error.to_string())?;
    match entry.get_password() {
        Ok(secret) => Ok(Some(secret)),
        Err(KeyringError::NoEntry) => Ok(None),
        Err(error) => Err(format!(
            "Could not read the credential from the OS secure store: {error}"
        )),
    }
}

fn set_secret(key: &str, secret: &str) -> Result<(), String> {
    initialize_credential_store()?;
    let entry = Entry::new(KEYRING_SERVICE, key).map_err(|error| error.to_string())?;
    entry
        .set_password(secret)
        .map_err(|error| format!("Could not save the credential to the OS secure store: {error}"))
}

fn delete_secret(key: &str) -> Result<(), String> {
    initialize_credential_store()?;
    let entry = Entry::new(KEYRING_SERVICE, key).map_err(|error| error.to_string())?;
    match entry.delete_credential() {
        Ok(()) | Err(KeyringError::NoEntry) => Ok(()),
        Err(error) => Err(format!(
            "Could not remove the credential from the OS secure store: {error}"
        )),
    }
}

fn initialize_credential_store() -> Result<(), String> {
    static RESULT: OnceLock<Result<(), String>> = OnceLock::new();
    RESULT
        .get_or_init(|| {
            let result = if cfg!(target_os = "android") {
                keyring::cli::use_named_store("android")
            } else if cfg!(target_os = "ios") {
                keyring::cli::use_named_store("protected")
            } else if cfg!(target_os = "macos") {
                keyring::cli::use_named_store("keychain")
            } else if cfg!(target_os = "windows") {
                keyring::cli::use_named_store("windows")
            } else if cfg!(target_os = "linux") {
                keyring::cli::use_named_store("secret-service")
            } else {
                return Err(
                    "Secure credential storage is not supported on this platform.".to_string(),
                );
            };
            result.map_err(|error| format!("Could not initialize the OS secure store: {error}"))
        })
        .clone()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn messaging_settings_reject_invalid_addresses_and_unsafe_hosts() {
        let mut settings = MessagingConfig::default();
        settings.smtp_host = "smtp.example.com".to_string();
        settings.smtp_from_email = "bad address".to_string();
        assert!(validate_messaging_config(settings).is_err());

        let mut settings = MessagingConfig::default();
        settings.smtp_host = "https://smtp.example.com".to_string();
        assert!(validate_messaging_config(settings).is_err());
    }

    #[test]
    fn twilio_sender_number_requires_e164_country_code() {
        let mut settings = MessagingConfig::default();
        settings.twilio_from_phone = "4155550100".to_string();
        assert!(validate_messaging_config(settings).is_err());

        let mut settings = MessagingConfig::default();
        settings.twilio_from_phone = "+1 (415) 555-0100".to_string();
        assert_eq!(
            validate_messaging_config(settings)
                .unwrap()
                .twilio_from_phone,
            "+14155550100"
        );
    }

    #[test]
    fn messaging_settings_default_wire_shape_omits_secrets() {
        let json = serde_json::to_value(MessagingConfig::default()).unwrap();
        assert_eq!(json["smtp_port"], 587);
        assert!(json.get("smtp_password").is_none());
        assert!(json.get("twilio_auth_token").is_none());
    }

    /// Google shows app passwords grouped in fours; the server wants them
    /// unbroken. Pasting what Google shows is the single most common cause of
    /// `535 5.7.8 Username and Password not accepted`, so it is tolerated.
    #[test]
    fn a_google_app_password_pasted_with_spaces_is_accepted() {
        assert_eq!(
            normalize_smtp_password("abcd efgh ijkl mnop"),
            "abcdefghijklmnop"
        );
        // Google's own copy-paste button keeps the spaces but not the case.
        assert_eq!(
            normalize_smtp_password("ABCD EFGH IJKL MNOP"),
            "ABCDEFGHIJKLMNOP"
        );
    }

    /// Only Google's exact shape is rewritten: a real password that happens to
    /// contain spaces, or a 16-character secret without them, is left alone.
    #[test]
    fn other_smtp_passwords_are_never_rewritten() {
        for password in [
            "my secret pass phrase",
            "correct horse battery staple",
            "abcdefghijklmnop",
            "abcd efgh ijkl",           // three groups: not an app password
            "abcd efgh ijkl mnop qrst", // five groups
            "abc1 efg2 ijk3 mnp4",      // groups contain digits
            "",
        ] {
            assert_eq!(normalize_smtp_password(password), password);
        }
    }

    /// The exact reply from the failure report this fixes, verbatim.
    #[test]
    fn gmail_535_is_recognised_as_an_authentication_failure() {
        let reply = "permanent error (535): 5.7.8 Username and Password not accepted. \
                     For more information, go to https://support.google.com/mail/?p=BadCredentials";
        assert!(is_authentication_failure(reply));
        // Transport problems are not credential problems and get no hint.
        assert!(!is_authentication_failure(
            "connection refused (os error 61)"
        ));
        assert!(!is_authentication_failure(
            "permanent error (554): 5.7.1 message rejected as spam"
        ));
    }

    #[test]
    fn the_authentication_hint_matches_the_smtp_host() {
        let gmail = authentication_hint("smtp.gmail.com").expect("gmail hint");
        assert!(gmail.contains("App Password"));
        assert!(
            authentication_hint("SMTP.GMAIL.COM").is_some(),
            "host is case-insensitive"
        );
        assert!(authentication_hint("smtp.office365.com").is_some());
        assert!(authentication_hint("smtp-mail.outlook.com").is_some());
        // A self-hosted relay gets the provider's own message and nothing else.
        assert!(authentication_hint("smtp.example.com").is_none());
    }

    /// The bug behind "Save the SMTP password in Settings before sending email":
    /// `clear` used to run first, so ticking "Remove saved credential" and
    /// pasting a new password deleted the saved one and threw the pasted value
    /// away while the save reported success.
    #[test]
    fn a_typed_secret_wins_over_the_clear_check_box() {
        assert_eq!(
            secret_action(Some("new-app-password".to_string()), true).unwrap(),
            SecretAction::Store("new-app-password".to_string())
        );
    }

    #[test]
    fn clearing_only_deletes_when_nothing_was_typed() {
        // Checkbox ticked, field empty: forget the saved credential.
        assert_eq!(secret_action(None, true).unwrap(), SecretAction::Delete);
        // Field blanked out to whitespace counts as nothing typed.
        assert_eq!(
            secret_action(Some("   ".to_string()), true).unwrap(),
            SecretAction::Delete
        );
        // Neither: the saved credential stays, so re-saving other fields is safe.
        assert_eq!(secret_action(None, false).unwrap(), SecretAction::Keep);
        assert_eq!(
            secret_action(Some(String::new()), false).unwrap(),
            SecretAction::Keep
        );
    }

    #[test]
    fn a_typed_secret_is_stored_verbatim() {
        // Internal spaces are significant (an app password may carry them) and
        // must not be trimmed on the way in; send-time handles the grouping.
        assert_eq!(
            secret_action(Some("abcd efgh ijkl mnop".to_string()), false).unwrap(),
            SecretAction::Store("abcd efgh ijkl mnop".to_string())
        );
    }

    #[test]
    fn an_unusable_secret_is_rejected_instead_of_stored() {
        assert!(secret_action(Some("a".repeat(2_049)), false).is_err());
        assert!(secret_action(Some("app\npassword".to_string()), false).is_err());
        // ...even when the clear box is ticked: silently deleting the saved
        // credential on a rejected value would be the same silent-loss bug.
        assert!(secret_action(Some("app\npassword".to_string()), true).is_err());
    }

    /// A batch must stop on failures every guest would hit, and keep going on
    /// the ones only that guest did.
    #[test]
    fn only_batch_wide_failures_stop_the_dispatch() {
        assert!(stops_the_batch(NO_SMTP_PASSWORD));
        assert!(stops_the_batch(NO_SMTP_CONFIG));
        assert!(stops_the_batch(NO_TWILIO_TOKEN));
        assert!(stops_the_batch(NO_TWILIO_CONFIG));
        assert!(stops_the_batch(
            "SMTP delivery failed: permanent error (535): 5.7.8 Username and Password not accepted."
        ));
        // Per-row problems must not abort the remaining guests.
        assert!(!stops_the_batch(
            "The invitation recipient is not a valid email address."
        ));
        assert!(!stops_the_batch(
            "SMS provider rejected the message (400 Bad Request): {\"code\": 21211}"
        ));
        assert!(!stops_the_batch("connection refused (os error 61)"));
    }

    /// Long links are split by the mail transport's transfer encoding, so the
    /// fixtures stay short: the assertion is about the MIME tree, not the token.
    const SHORT_LINK: &str = "visualtalk://join?room=r&url=x&token=abc";

    fn mailboxes() -> (Mailbox, Mailbox) {
        (
            "\"Host\" <host@example.com>".parse().expect("from"),
            "guest@example.com".parse().expect("to"),
        )
    }

    /// The invitation email must carry the code three ways at once (ADR 0019):
    /// inline for rendering, as a tappable file for a phone, and as a plain-text
    /// link for clients that block images entirely.
    #[test]
    fn an_email_invitation_carries_the_qr_three_ways() {
        let (from, to) = mailboxes();
        let body = format!("Weekly sync\n\nShare this link: {SHORT_LINK}\n\nRoom: demo\n");
        let png = crate::qr::render_png(SHORT_LINK).expect("a QR image");
        let message =
            build_email_message(from, to, "Weekly sync", &body, Some(&png)).expect("a message");
        let raw = String::from_utf8_lossy(&message.formatted()).to_string();

        assert!(raw.contains("multipart/mixed"), "attachment container");
        assert!(raw.contains("multipart/related"), "inline container");
        assert!(raw.contains("multipart/alternative"), "text + html twin");
        assert!(
            raw.contains(&format!("Content-ID: <{QR_CONTENT_ID}>")),
            "the HTML part's cid must be resolvable"
        );
        assert!(
            raw.contains(&format!("cid:{QR_CONTENT_ID}")),
            "html reference"
        );
        assert!(raw.contains("image/png"));
        assert!(
            raw.contains(&format!("filename=\"{QR_FILE_NAME}\"")),
            "the tappable attachment copy"
        );
        assert!(raw.contains("text/plain"), "clients that block images");
        assert!(raw.contains(SHORT_LINK), "the plain-text link survives");
    }

    /// No QR (SMS, or a renderer failure) leaves exactly the message this app
    /// sent before: one unwrapped body, no multipart, no image part.
    #[test]
    fn without_a_qr_the_invitation_is_a_plain_text_message() {
        let (from, to) = mailboxes();
        let message =
            build_email_message(from, to, "Weekly sync", "Hello", None).expect("a message");
        let raw = String::from_utf8_lossy(&message.formatted()).to_string();
        assert!(!raw.contains("multipart"), "raw was:\n{raw}");
        assert!(!raw.contains("image/png"));
        assert!(!raw.contains("Content-ID"));
        // lettre leaves a single-part body as the implicit text/plain body.
        assert!(raw.trim_end().ends_with("Hello"), "raw was:\n{raw}");
    }

    /// A meeting title is user input: it must never reach the HTML part raw.
    #[test]
    fn the_html_twin_escapes_the_meeting_title() {
        let html = html_body("<b>Standup</b> & \"sync\"");
        assert!(html.contains("&lt;b&gt;Standup&lt;/b&gt; &amp; &quot;sync&quot;"));
        assert!(!html.contains("<b>Standup</b>"));
        assert!(html.contains(&format!("cid:{QR_CONTENT_ID}")));
    }
}
