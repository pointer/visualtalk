//! QR rendering for invitation handoff (ADR 0019).
//!
//! A phone cannot scan a code displayed on its own screen, so the QR is built to
//! be *photographed*: it is rasterised into the invitation email, and shown by
//! the organizer for an in-person scan. The payload is an ordinary invite link —
//! same bearer credential, same expiry, verified by LiveKit or the organizer's
//! issuer exactly as a pasted one would be.
//!
//! Everything here is pure computation: no I/O, no network, no settings, no
//! credential store access. The callers are `commands::invites` (the
//! `invite_qr_png` command) and `commands::messaging` (the inline email part).

use base64::{engine::general_purpose::STANDARD, Engine as _};
use qrcode::{Color, EcLevel, QrCode};

/// Longest payload we will encode. Live invite links are 300–500 characters;
/// this rejects anything pathological before the encoder walks up to QR
/// version 40 and allocates a large matrix.
pub const MAX_PAYLOAD_LEN: usize = 2_048;

/// Pixels per QR module. 8 keeps a dense (~85-module) direct invite near 750 px,
/// which survives a phone screenshot of an email and the downscale a mail client
/// applies to an inline image.
const MODULE_PIXELS: u32 = 8;

/// Quiet zone on every side, in modules. The specification asks for 4; a
/// screenshot crop eats the margin first, so it is rendered rather than assumed.
const QUIET_ZONE_MODULES: u32 = 4;

/// Rasterised code: square, row-major, one grayscale byte per pixel.
struct Bitmap {
    size: u32,
    gray: Vec<u8>,
}

/// Renders `payload` into a square grayscale bitmap, quiet zone included.
fn render_bitmap(payload: &str) -> Result<Bitmap, String> {
    let payload = payload.trim();
    if payload.is_empty() {
        return Err("Cannot render a QR code for an empty invite link.".to_string());
    }
    if payload.len() > MAX_PAYLOAD_LEN {
        return Err(format!(
            "This invite link is too long to encode as a QR code ({} characters, limit {MAX_PAYLOAD_LEN}).",
            payload.len()
        ));
    }

    // Error correction M: a photographed screen or a re-compressed mail image
    // costs modules, and M survives that while keeping the code small enough to
    // scan at arm's length.
    let code = QrCode::with_error_correction_level(payload.as_bytes(), EcLevel::M)
        .map_err(|error| format!("Could not encode the invite link as a QR code: {error}"))?;
    let width = code.width() as u32;
    let colors = code.to_colors();

    let modules = width + QUIET_ZONE_MODULES * 2;
    let size = modules * MODULE_PIXELS;
    let mut gray = vec![255u8; (size as usize) * (size as usize)];
    for row in 0..width {
        for column in 0..width {
            if colors[(row * width + column) as usize] != Color::Dark {
                continue;
            }
            let x0 = ((column + QUIET_ZONE_MODULES) * MODULE_PIXELS) as usize;
            let y0 = (row + QUIET_ZONE_MODULES) * MODULE_PIXELS;
            for y in y0..y0 + MODULE_PIXELS {
                let start = (y as usize) * (size as usize) + x0;
                gray[start..start + MODULE_PIXELS as usize].fill(0);
            }
        }
    }

    Ok(Bitmap { size, gray })
}

/// PNG encoder for [`Bitmap`]. Grayscale 8-bit keeps a dense invite under a few
/// kilobytes, which matters for the inline email part.
fn encode_png(bitmap: &Bitmap) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    {
        let mut encoder = png::Encoder::new(&mut out, bitmap.size, bitmap.size);
        encoder.set_color(png::ColorType::Grayscale);
        encoder.set_depth(png::BitDepth::Eight);
        let mut writer = encoder
            .write_header()
            .map_err(|error| format!("Could not start the QR image: {error}"))?;
        writer
            .write_image_data(&bitmap.gray)
            .map_err(|error| format!("Could not write the QR image: {error}"))?;
    }
    Ok(out)
}

/// Renders an invite link as a PNG image.
pub fn render_png(payload: &str) -> Result<Vec<u8>, String> {
    encode_png(&render_bitmap(payload)?)
}

/// Renders an invite link as a `data:image/png;base64,…` URI.
///
/// The webview draws it with a plain `<img src>`: no frontend QR dependency, and
/// the code reaches the DOM as an image rather than as markup to be parsed.
pub fn data_uri(payload: &str) -> Result<String, String> {
    Ok(format!(
        "data:image/png;base64,{}",
        STANDARD.encode(render_png(payload)?)
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A realistic direct invite: room, server URL and a JWT-shaped token, i.e.
    /// roughly the longest payload the app ships today.
    const LINK: &str = concat!(
        "visualtalk://join?room=room-1234&url=wss%3A%2F%2Flivekit.example.com&token=",
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
        ".eyJleHAiOjE3NjY2MTIzNDUsImlzcyI6IkFQSW43eDJrdjl3WnEzIiwibmJmIjoxNzY2NTI1OTQ1",
        "LCJzdWIiOiJndWVzdC0wMTIzNDU2Nzg5YWJjZGVmMDEyMzQ1Njc4OWFiY2RlZiIsInZpZGVvIjp7",
        "ImNhbkZha2UiOnRydWV9LCJzaGEyNTYiOiIifQ",
        ".Zm9vYmFyYmF6cXV4Zm9vYmFyYmF6cXV4Zm9vYmFyYmF6cXV4"
    );

    /// Decodes the PNG back to pixels, asserting the format mail clients and the
    /// phone's own image pipeline will receive.
    fn decode_png(bytes: &[u8]) -> (u32, u32, Vec<u8>) {
        let mut decoder = png::Decoder::new(std::io::Cursor::new(bytes));
        let mut reader = decoder.read_info().expect("valid PNG header");
        let mut buffer = vec![0; reader.output_buffer_size().expect("known frame size")];
        let info = reader.next_frame(&mut buffer).expect("valid PNG frame");
        assert_eq!(info.color_type, png::ColorType::Grayscale);
        assert_eq!(info.bit_depth, png::BitDepth::Eight);
        buffer.truncate(info.buffer_size());
        (info.width, info.height, buffer)
    }

    #[test]
    fn renders_a_png_that_decodes_back_to_the_invite_link() {
        let png = render_png(LINK).expect("render");
        assert_eq!(&png[..8], b"\x89PNG\r\n\x1a\n", "PNG signature");

        let (width, height, gray) = decode_png(&png);
        assert_eq!(width, height, "QR images are square");
        // The quiet zone is rendered, so every edge pixel is white.
        assert!(
            gray[..width as usize].iter().all(|pixel| *pixel == 255),
            "top row must be the quiet zone"
        );

        // Round trip through a real decoder: if this fails the image is not
        // scannable, whatever it looks like.
        let mut image =
            rqrr::PreparedImage::prepare_from_greyscale(width as usize, height as usize, |x, y| {
                gray[y * width as usize + x]
            });
        let grids = image.detect_grids();
        assert_eq!(grids.len(), 1, "exactly one code in the image");
        let (_meta, content) = grids[0].decode().expect("decode");
        assert_eq!(content, LINK);
    }

    #[test]
    fn data_uri_is_a_base64_png() {
        let uri = data_uri(LINK).expect("render");
        let encoded = uri
            .strip_prefix("data:image/png;base64,")
            .expect("data URI prefix");
        let png = STANDARD.decode(encoded).expect("base64 payload");
        assert_eq!(&png[..8], b"\x89PNG\r\n\x1a\n");
    }

    #[test]
    fn empty_and_oversized_payloads_are_rejected() {
        assert!(render_png("   ").is_err());
        let oversized = "visualtalk://join?token=".to_string() + &"a".repeat(MAX_PAYLOAD_LEN);
        let error = render_png(&oversized).unwrap_err();
        assert!(error.contains("too long"), "unexpected error: {error}");
    }

    /// A compact payload must stay small: the point of the short form is a code
    /// a phone camera can read off a screenshot.
    #[test]
    fn a_short_link_renders_a_much_smaller_image() {
        let short = "visualtalk://join?room=room-1234&url=wss%3A%2F%2Fx.y&token=a.b.c";
        let short_width = decode_png(&render_png(short).unwrap()).0;
        let long_width = decode_png(&render_png(LINK).unwrap()).0;
        assert!(
            short_width < long_width,
            "short {short_width}px should be smaller than long {long_width}px"
        );
    }
}
