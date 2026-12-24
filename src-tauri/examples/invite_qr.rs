//! Dev helper: render an invitation link as a QR PNG for device testing.
//!
//! Not shipped — `cargo run --example invite_qr -- <link> [out-dir]`. It calls
//! the same renderer the app and the invitation email use (ADR 0019), so the
//! file you put on a phone is byte-for-byte what a guest would receive.
//!
//! ```text
//! cargo run --example invite_qr                          # demo link
//! cargo run --example invite_qr -- "$(pbpaste)" ~/Desktop/qr
//! ```
//!
//! Exit codes: 0 written and verified, 1 bad arguments or unrenderable link,
//! 2 the written file did not decode back to the link.

use std::process::ExitCode;

/// A link that parses but points at no real server: enough for the gesture test
/// (Join dialog shows the room, connecting then fails as expected).
const DEMO_LINK: &str = concat!(
    "visualtalk://join?room=room-1234&url=wss%3A%2F%2Fdemo.livekit.cloud&token=",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
    ".eyJleHAiOjE3NjY2MTIzNDUsInN1YiI6Imd1ZXN0LWRlbW8iLCJ2aWRlbyI6eyJyb29tSm9pbiI6dHJ1ZX19",
    ".ZGVtby1zaWduYXR1cmUtbm90LXZhbGlkLWZvci1hbnktc2VydmVy"
);

fn main() -> ExitCode {
    let mut args = std::env::args().skip(1);
    let link = args.next().unwrap_or_else(|| DEMO_LINK.to_string());
    let out_dir = args
        .next()
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| std::env::temp_dir().join("visualtalk-qr"));

    let link = link.trim().to_string();
    if !link.starts_with("visualtalk://join?") {
        eprintln!("✗ not an invite link: {link}");
        return ExitCode::from(1);
    }

    let png = match visualtalk_lib::qr::render_png(&link) {
        Ok(png) => png,
        Err(error) => {
            eprintln!("✗ {error}");
            return ExitCode::from(1);
        }
    };

    if let Err(error) = std::fs::create_dir_all(&out_dir) {
        eprintln!("✗ cannot create {}: {error}", out_dir.display());
        return ExitCode::from(1);
    }
    let path = out_dir.join("invite-qr.png");
    if let Err(error) = std::fs::write(&path, &png) {
        eprintln!("✗ cannot write {}: {error}", path.display());
        return ExitCode::from(1);
    }

    // Same check the unit tests run: the file on disk must decode back to the
    // link, otherwise the "scan it" instruction would be a guess.
    match decode(&png) {
        Ok((width, height, decoded)) if decoded == link => {
            println!("✓ {}", path.display());
            println!("  {width}×{height} px, {} bytes", png.len());
            println!("  payload decodes back to the link");
        }
        Ok((_, _, decoded)) => {
            eprintln!("✗ wrong payload after decode: {decoded}");
            return ExitCode::from(2);
        }
        Err(error) => {
            eprintln!("✗ written file does not decode: {error}");
            return ExitCode::from(2);
        }
    }

    println!(
        "\nQR holds: room={} url={}",
        query_value(&link, "room").unwrap_or("?"),
        query_value(&link, "url").unwrap_or("?")
    );
    println!(
        "Move it to the phone (AirDrop) or serve it: python3 -m http.server --directory {} 8000",
        out_dir.display()
    );
    ExitCode::SUCCESS
}

/// Decodes the PNG we just wrote, exactly like a phone would.
fn decode(png: &[u8]) -> Result<(u32, u32, String), String> {
    let decoder = png::Decoder::new(std::io::Cursor::new(png));
    let mut reader = decoder.read_info().map_err(|e| e.to_string())?;
    let mut buffer = vec![0; reader.output_buffer_size().ok_or("unknown frame size")?];
    let info = reader.next_frame(&mut buffer).map_err(|e| e.to_string())?;
    buffer.truncate(info.buffer_size());

    let width = info.width as usize;
    let mut image =
        rqrr::PreparedImage::prepare_from_greyscale(width, info.height as usize, |x, y| {
            buffer[y * width + x]
        });
    let grids = image.detect_grids();
    if grids.len() != 1 {
        return Err(format!("expected one code, found {}", grids.len()));
    }
    let (_meta, content) = grids[0].decode().map_err(|e| e.to_string())?;
    Ok((info.width, info.height, content))
}

/// Reads one query parameter from an invite link (display only).
fn query_value<'a>(link: &'a str, key: &str) -> Option<&'a str> {
    link.split_once('?')?.1.split('&').find_map(|pair| {
        let (name, value) = pair.split_once('=')?;
        (name == key).then_some(value)
    })
}
