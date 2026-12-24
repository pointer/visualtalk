//! Dev tool: prove — or disprove — that a LiveKit server is reachable by a
//! guest on *another* network.
//!
//! This is the §7 ladder of `docs/on-prem-livekit-remote-guests.md` as one
//! command: Name → Transport → Path → Relay. It answers the question a LAN
//! test cannot, and it fails with the layer that broke instead of "it did not
//! work".
//!
//! ```text
//! cargo run --example livekit_preflight -- wss://livekit.example.com
//! cargo run --example livekit_preflight -- ws://172.16.0.14:7880
//! cargo run --example livekit_preflight -- wss://host --media-host lan-host
//! ```
//!
//! Exit codes: 0 = everything checkable passed, 1 = a hard failure, 2 = usage.
//!
//! What it cannot check, by design: UDP media and TURN. There is no honest way
//! to probe an authenticated media port without joining, so the tool says so and
//! points at the real test (join from a phone on cellular).

use std::io::{Read, Write};
use std::net::{TcpStream, ToSocketAddrs};
use std::time::Duration;

use base64::{engine::general_purpose::STANDARD, Engine as _};
use url::Url;

/// Short enough to keep the tool snappy, long enough for a slow TLS handshake.
const TIMEOUT: Duration = Duration::from_secs(5);

/// LiveKit's ICE-TCP port: media over TCP when UDP is blocked.
const MEDIA_TCP_PORT: u16 = 7881;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Status {
    Pass,
    Warn,
    Fail,
}

impl Status {
    fn glyph(self) -> &'static str {
        match self {
            Status::Pass => "✓",
            Status::Warn => "▲",
            Status::Fail => "✗",
        }
    }
}

struct Check {
    status: Status,
    label: &'static str,
    detail: String,
}

impl Check {
    fn pass(label: &'static str, detail: impl Into<String>) -> Self {
        Check {
            status: Status::Pass,
            label,
            detail: detail.into(),
        }
    }
    fn warn(label: &'static str, detail: impl Into<String>) -> Self {
        Check {
            status: Status::Warn,
            label,
            detail: detail.into(),
        }
    }
    fn fail(label: &'static str, detail: impl Into<String>) -> Self {
        Check {
            status: Status::Fail,
            label,
            detail: detail.into(),
        }
    }
}

/// A parsed `ws://` / `wss://` endpoint.
struct Target {
    scheme: String,
    host: String,
    port: u16,
    media_host: String,
}

impl Target {
    fn is_tls(&self) -> bool {
        self.scheme == "wss"
    }

    /// `host:port`, with the port omitted when it is the scheme default — the
    /// form a reverse proxy expects in the `Host` header.
    fn authority(&self) -> String {
        let default = if self.is_tls() { 443 } else { 7880 };
        if self.port == default {
            self.host.clone()
        } else {
            format!("{}:{}", self.host, self.port)
        }
    }
}

fn parse_target(args: &[String]) -> Result<Target, String> {
    let mut url_arg: Option<&String> = None;
    let mut media_host: Option<String> = None;
    let mut index = 0;
    while index < args.len() {
        match args[index].as_str() {
            "--media-host" => {
                index += 1;
                media_host = Some(args.get(index).ok_or("--media-host needs a value")?.clone());
            }
            other if other.starts_with("--") => {
                return Err(format!("unknown option {other}"));
            }
            other => {
                if url_arg.is_some() {
                    return Err("only one server URL is accepted".to_string());
                }
                let _ = other;
                url_arg = Some(&args[index]);
            }
        }
        index += 1;
    }

    let raw = url_arg.ok_or("pass the server URL, e.g. wss://livekit.example.com")?;
    let parsed = Url::parse(raw.trim()).map_err(|error| format!("not a URL: {error}"))?;
    let scheme = parsed.scheme().to_string();
    if scheme != "ws" && scheme != "wss" {
        return Err(format!("expected ws:// or wss://, got {scheme}://"));
    }
    let host = parsed.host_str().ok_or("the URL has no host")?.to_string();
    let port = parsed
        .port()
        .unwrap_or(if scheme == "wss" { 443 } else { 7880 });
    Ok(Target {
        scheme,
        host: host.clone(),
        port,
        media_host: media_host.unwrap_or(host),
    })
}

/// Anything readable and writable: a plain socket, or a TLS one.
trait ReadWrite: Read + Write {}
impl<T: Read + Write> ReadWrite for T {}

/// Steps 1–4 of the ladder: name, transport, TLS, WebSocket upgrade.
fn check_signalling(target: &Target) -> Vec<Check> {
    let mut checks = Vec::new();

    // 1 — NAME
    let addrs: Vec<_> = match (target.host.as_str(), target.port).to_socket_addrs() {
        Ok(iter) => iter.collect(),
        Err(error) => {
            checks.push(Check::fail(
                "name",
                format!("{} does not resolve: {error}", target.host),
            ));
            return checks;
        }
    };
    let Some(address) = addrs.first().copied() else {
        checks.push(Check::fail(
            "name",
            format!("{} resolved to no address", target.host),
        ));
        return checks;
    };
    checks.push(Check::pass("name", format!("{} → {address}", target.host)));

    // 2 — TRANSPORT (TCP)
    let stream = match TcpStream::connect_timeout(&address, TIMEOUT) {
        Ok(stream) => stream,
        Err(error) => {
            checks.push(Check::fail(
                "transport",
                format!(
                    "{}:{} refused: {error} — port forward, firewall, or the proxy is not listening",
                    target.host, target.port
                ),
            ));
            return checks;
        }
    };
    let _ = stream.set_read_timeout(Some(TIMEOUT));
    let _ = stream.set_write_timeout(Some(TIMEOUT));
    checks.push(Check::pass(
        "transport",
        format!("{}:{} accepted a connection", target.host, target.port),
    ));

    // 3 — TLS (wss only)
    let mut stream: Box<dyn ReadWrite> = if target.is_tls() {
        let connector = match native_tls::TlsConnector::new() {
            Ok(connector) => connector,
            Err(error) => {
                checks.push(Check::fail(
                    "tls",
                    format!("could not build a TLS client: {error}"),
                ));
                return checks;
            }
        };
        match connector.connect(&target.host, stream) {
            Ok(tls) => {
                let certificate = match tls.peer_certificate() {
                    Ok(_) => "a certificate was presented".to_string(),
                    Err(error) => format!("no usable certificate: {error}"),
                };
                checks.push(Check::pass("tls", certificate));
                Box::new(tls)
            }
            Err(error) => {
                checks.push(Check::fail(
                    "tls",
                    format!("handshake failed: {error} — expired, self-signed, or the wrong name"),
                ));
                return checks;
            }
        }
    } else {
        checks.push(Check::warn(
            "tls",
            "ws:// — cleartext; phones block this for public hostnames".to_string(),
        ));
        Box::new(stream)
    };

    // 4 — WEBSOCKET UPGRADE (does the proxy forward upgrades to /rtc?)
    checks.push(websocket_upgrade(stream.as_mut(), target));
    checks
}

/// Sends a real upgrade request: any HTTP answer proves the proxy forwards,
/// silence proves it does not.
fn websocket_upgrade(stream: &mut dyn ReadWrite, target: &Target) -> Check {
    let key = STANDARD.encode([7u8; 16]);
    let request = format!(
        "GET /rtc HTTP/1.1\r\nHost: {}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\
Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: {key}\r\n\r\n",
        target.authority()
    );
    if let Err(error) = stream.write_all(request.as_bytes()) {
        return Check::fail(
            "websocket",
            format!("could not send the upgrade request: {error}"),
        );
    }

    let mut buffer = [0u8; 512];
    let read = match stream.read(&mut buffer) {
        Ok(read) => read,
        Err(error) => {
            return Check::fail(
                "websocket",
                format!(
                    "no HTTP answer ({error}) — the proxy is not forwarding WebSocket upgrades, \
or its read timeout is too short"
                ),
            )
        }
    };
    let response = String::from_utf8_lossy(&buffer[..read]);
    let status_line = response.lines().next().unwrap_or("").trim().to_string();
    if !status_line.starts_with("HTTP/") {
        return Check::fail(
            "websocket",
            format!("not an HTTP answer ({status_line:?}) — something else is on this port"),
        );
    }
    // 101 (accepted) or any 4xx (no token) both prove the upgrade reached the
    // server; only a timeout or an empty answer means the proxy dropped it.
    Check::pass("websocket", format!("/rtc answered: {status_line}"))
}

/// Step 5 of the ladder: the ICE-TCP port, which is what saves a guest on a
/// network that blocks UDP.
fn check_media_tcp(target: &Target) -> Check {
    let addrs = match (target.media_host.as_str(), MEDIA_TCP_PORT).to_socket_addrs() {
        Ok(addrs) => addrs,
        Err(error) => {
            return Check::fail(
                "media (tcp)",
                format!("media host does not resolve: {error}"),
            );
        }
    };
    let Some(address) = addrs.into_iter().next() else {
        return Check::fail(
            "media (tcp)",
            "media host resolved to no address".to_string(),
        );
    };
    match TcpStream::connect_timeout(&address, TIMEOUT) {
        Ok(_) => Check::pass(
            "media (tcp)",
            format!("{}:{MEDIA_TCP_PORT} reachable", target.media_host),
        ),
        // Advisory, not a failure: a server with TURN enabled (LiveKit Cloud, or
        // a self-hosted one with turn configured) carries media over 443 and
        // never exposes this port. Without TURN, a guest whose network blocks
        // UDP will join and then see no media.
        Err(error) => Check::warn(
            "media (tcp)",
            format!(
                "{}:{MEDIA_TCP_PORT} refused: {error} — fine if TURN is enabled, a gap if it \
is not (guests on UDP-blocking networks then join with no media)",
                target.media_host
            ),
        ),
    }
}

/// The one thing to fix first, for the layer that failed.
fn next_step(label: &str) -> Option<&'static str> {
    match label {
        "name" => Some("DNS: add the A record, then wait for it to propagate"),
        "transport" => Some("TCP: port forward 443, open the firewall, start the proxy"),
        "tls" => Some("TLS: issue or renew the certificate, and use the name it covers"),
        "websocket" => {
            Some("proxy: forward the Upgrade/Connection headers and raise the read timeout")
        }
        "media (tcp)" => Some("media: forward 7881/tcp and 7882/udp to the server"),
        _ => None,
    }
}

fn main() -> std::process::ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.is_empty() || args.iter().any(|arg| arg == "-h" || arg == "--help") {
        eprintln!(
            "usage: cargo run --example livekit_preflight -- <ws|wss>://host[:port] [--media-host HOST]"
        );
        return std::process::ExitCode::from(u8::from(args.is_empty()) * 2);
    }

    let target = match parse_target(&args) {
        Ok(target) => target,
        Err(error) => {
            eprintln!("✗ {error}");
            return std::process::ExitCode::from(2);
        }
    };

    println!(
        "Pre-flight for {}://{}:{} (N-T-P-T)\n",
        target.scheme, target.host, target.port
    );

    let mut checks = check_signalling(&target);
    checks.push(check_media_tcp(&target));

    // A private address cannot be reached from another network whatever the
    // ports say — the same rule the app uses to warn before handing out a link.
    if visualtalk_lib::is_local_network_url(&format!("{}://{}", target.scheme, target.host)) {
        checks.insert(
            0,
            Check::warn(
                "reachability",
                "private address: only guests on this network can join, however green the rest is",
            ),
        );
    }

    let mut failed = false;
    for check in &checks {
        println!(
            "  {} {:<12} {}",
            check.status.glyph(),
            check.label,
            check.detail
        );
        failed |= check.status == Status::Fail;
    }

    println!();
    match checks.iter().find(|check| check.status == Status::Fail) {
        Some(first) => {
            println!("VERDICT: not reachable — fix \"{}\" first.", first.label);
            if let Some(step) = next_step(first.label) {
                println!("NEXT:    {step}");
            }
        }
        None => println!("VERDICT: signalling looks reachable from here."),
    }
    println!(
        "NOT PROBED: UDP media (7882) and TURN — only a join from a phone on cellular proves \
them (§7 step 6 of docs/on-prem-livekit-remote-guests.md)."
    );

    std::process::ExitCode::from(u8::from(failed))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(items: &[&str]) -> Vec<String> {
        items.iter().map(|item| item.to_string()).collect()
    }

    #[test]
    fn parses_scheme_host_and_default_ports() {
        let tls = parse_target(&args(&["wss://livekit.example.com"])).unwrap();
        assert_eq!(
            (tls.scheme.as_str(), tls.host.as_str(), tls.port),
            ("wss", "livekit.example.com", 443)
        );
        let plain = parse_target(&args(&["ws://172.16.0.14"])).unwrap();
        assert_eq!(plain.port, 7880);
    }

    #[test]
    fn honours_explicit_ports_and_media_host() {
        let target = parse_target(&args(&["wss://host:8443", "--media-host", "10.0.0.9"])).unwrap();
        assert_eq!(target.port, 8443);
        assert_eq!(target.media_host, "10.0.0.9");
        // A non-default port must appear in the Host header a proxy sees.
        assert_eq!(target.authority(), "host:8443");
    }

    #[test]
    fn rejects_wrong_scheme_and_bad_arguments() {
        assert!(parse_target(&args(&["https://host"])).is_err());
        assert!(parse_target(&args(&[])).is_err());
        assert!(parse_target(&args(&["wss://host", "--media-host"])).is_err());
        assert!(parse_target(&args(&["wss://a", "wss://b"])).is_err());
    }

    #[test]
    fn websocket_keys_are_16_bytes_of_base64() {
        // Sec-WebSocket-Key must be base64 of 16 bytes: 24 characters.
        assert_eq!(STANDARD.encode([7u8; 16]).len(), 24);
    }

    #[test]
    fn every_failure_layer_has_a_next_step() {
        for label in ["name", "transport", "tls", "websocket", "media (tcp)"] {
            assert!(next_step(label).is_some(), "{label} needs a hint");
        }
    }
}
