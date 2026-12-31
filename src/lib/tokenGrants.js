/**
 * What the token inside an invite link allows — read from the JWT itself.
 *
 * A meeting's access mode is minted into the guest's token by Rust
 * (`src-tauri/src/token.rs`, `TokenGrants`): a webinar attendee arrives with
 * `canPublish: false`, a waiting-room guest with `canSubscribe: false` and
 * `hidden: true`. LiveKit enforces those grants; this module only *mirrors*
 * them so the app can show a view-only badge or a "waiting to be admitted"
 * screen without asking the organizer anything. Reading the token means the
 * mode survives a forwarded link, an older client and a server restart.
 *
 * Anything unreadable or missing falls back to the permissive profile — a
 * parse failure must never lock a guest out of their own meeting.
 */

/** The grants an ordinary participant has, and the fallback for any doubt. */
export const FULL_ACCESS = Object.freeze({
  canPublish: true,
  canSubscribe: true,
  canPublishData: true,
  hidden: false,
});

/** Decode a base64url JWT segment to text, in a webview or in Node. */
function decodeBase64Url(segment) {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  if (typeof atob === "function") {
    // atob yields a binary string; rebuild the UTF-8 bytes before decoding.
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, "base64").toString("utf8");
}

/**
 * The `video` grants of a LiveKit participant token.
 *
 * @param {string} token the JWT from the invite link (or null for none)
 * @returns {{canPublish: boolean, canSubscribe: boolean, canPublishData: boolean, hidden: boolean}}
 */
export function parseTokenGrants(token) {
  if (typeof token !== "string") return { ...FULL_ACCESS };
  const parts = token.split(".");
  if (parts.length !== 3) return { ...FULL_ACCESS };
  try {
    const claims = JSON.parse(decodeBase64Url(parts[1]));
    const video = claims && typeof claims === "object" ? claims.video : null;
    if (!video || typeof video !== "object") return { ...FULL_ACCESS };
    return {
      canPublish: video.canPublish !== false,
      canSubscribe: video.canSubscribe !== false,
      canPublishData: video.canPublishData !== false,
      hidden: video.hidden === true,
    };
  } catch {
    return { ...FULL_ACCESS };
  }
}

/**
 * How this participant takes part, from the grants they were handed.
 *
 * @param {ReturnType<typeof parseTokenGrants>} grants
 * @returns {"open" | "webinar" | "lobby"}
 */
export function meetingAccessMode(grants) {
  const g = grants || FULL_ACCESS;
  // A waiting-room token is both hidden and denied subscriptions; either one
  // alone is read the same way, because a guest must not see the room early.
  if (g.hidden || !g.canSubscribe) return "lobby";
  if (!g.canPublish) return "webinar";
  return "open";
}
