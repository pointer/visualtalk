/**
 * Safety numbers for E2EE key verification — the "no-regret" half of the
 * key-verification UX (see docs/decisions/0012 and the E2EE audit list).
 *
 * TOFU pinning warns when a key changes, but cannot detect an attacker who
 * was present at the very first exchange. A safety number closes that hole:
 * both sides derive the SAME short code from the two public keys, so reading
 * it aloud (or comparing in person) proves no one sits in the middle.
 *
 * Formula (deliberately simple, documented here and in the technical
 * brochure follow-up): SHA-256 over the domain-separated, lexicographically
 * sorted pair of base64 public keys; the first 24 bytes of the digest become
 * six 4-byte big-endian integers reduced mod 100000, printed as six
 * zero-padded 5-digit groups (~99.6 bits — comparison-grade, like Signal's).
 * No new crypto primitives: SHA-256 via WebCrypto only.
 */
const DOMAIN = "visualtalk-safety-v1";

/** Symmetric: safetyNumber(a, b) === safetyNumber(b, a). */
export async function safetyNumber(ownPublicKeyB64, peerPublicKeyB64) {
  const [a, b] = [ownPublicKeyB64, peerPublicKeyB64].sort();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${DOMAIN}\n${a}\n${b}\n`)
  );
  const bytes = new Uint8Array(digest).slice(0, 24);
  const groups = [];
  for (let i = 0; i + 4 <= bytes.length; i += 4) {
    const value =
      (bytes[i] * 2 ** 24 + bytes[i + 1] * 2 ** 16 + bytes[i + 2] * 2 ** 8 + bytes[i + 3]) %
      100000;
    groups.push(String(value).padStart(5, "0"));
  }
  return groups.join(" ");
}

/**
 * "Marked verified" is a local memo of the number the user compared, keyed
 * by peer identity. If the stored value ever differs from the current
 * number, the UI says so loudly — the cryptographic guarantee comes from the
 * comparison itself, not from this flag.
 */
const storeKey = (identity) => `visualtalk_safety_verified_${identity}`;

export function readVerified(identity) {
  try {
    return localStorage.getItem(storeKey(identity)) || "";
  } catch {
    return "";
  }
}

export function writeVerified(identity, number) {
  try {
    localStorage.setItem(storeKey(identity), number);
  } catch {
    // private mode etc. — the memo is best-effort by design
  }
}

export function clearVerified(identity) {
  try {
    localStorage.removeItem(storeKey(identity));
  } catch {
    // ignore
  }
}
