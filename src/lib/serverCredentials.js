/**
 * Parse a pasted `docker/.env` credentials block into the three values the
 * Add a server dialog needs.
 *
 * `python3 scripts/livekit-local.py creds --copy` puts this block on the
 * clipboard:
 *
 *     docker/.env:
 *     LIVEKIT_URL=ws://localhost:7880
 *     LIVEKIT_API_KEY=vt-…
 *     LIVEKIT_API_SECRET=…
 *
 * The dialog's paste handler runs whatever was pasted through this parser; it
 * returns only the recognised fields (`url`, `api_key`, `api_secret`), or
 * `null` when the text holds none of them — then an ordinary paste (a URL, a
 * single value) is left to the focused input. The handler exists because
 * single-line inputs drop line breaks, so a block pasted normally would land
 * concatenated.
 *
 * Parsing lives here (no new dependency, `node --test`-able); validation and
 * normalisation stay in Rust (`save_server` / `test_server`), the same split
 * the contact import uses.
 */

const KEYS = {
  LIVEKIT_URL: "url",
  LIVEKIT_API_KEY: "api_key",
  LIVEKIT_API_SECRET: "api_secret",
};

// A credentials block is three short lines; anything this large is a stray
// document paste and must not be scanned.
const MAX_LENGTH = 8192;

/**
 * @param {string} text - Raw clipboard text.
 * @returns {{url?: string, api_key?: string, api_secret?: string} | null}
 */
export function parseServerCredentials(text) {
  if (typeof text !== "string" || text.length === 0 || text.length > MAX_LENGTH) {
    return null;
  }
  const found = {};
  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (/^export\s+/.test(line)) line = line.slice(line.search(/\s/) + 1).trim();
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!Object.prototype.hasOwnProperty.call(KEYS, key)) continue;
    let value = line.slice(eq + 1).trim();
    if (
      value.length >= 2 &&
      (value[0] === '"' || value[0] === "'") &&
      value[value.length - 1] === value[0]
    ) {
      value = value.slice(1, -1);
    }
    if (value) found[KEYS[key]] = value;
  }
  return Object.keys(found).length > 0 ? found : null;
}
