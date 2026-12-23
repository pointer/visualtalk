/**
 * Return-key policy for the chat composer.
 *
 * The composer used to be an `<input type="text">` whose keydown handler was
 * `if (e.key === "Enter" && !e.shiftKey) send()`. Three faults followed from it:
 *
 * 1. the `!e.shiftKey` guard was dead code — an `input` cannot hold a newline,
 *    so multi-line messages were simply impossible;
 * 2. a Return that commits an IME/autocorrect candidate was treated as a send,
 *    publishing half-composed text;
 * 3. a held (or repeatedly tapped) Return re-published the same draft, because
 *    the draft is only cleared once the publish promise resolves.
 *
 * The composer is now a real `<textarea>`, so the keydown handler needs a
 * decision rather than a condition — and that decision lives here so it can be
 * tested without a DOM.
 */

/** Not a Return key at all — nothing to do, the textarea keeps typing. */
export const COMPOSER_IGNORE = "ignore";

/** Publish the draft. The caller must `preventDefault()` so no newline lands. */
export const COMPOSER_SEND = "send";

/** Let the textarea insert the newline (Shift+Enter). Default behaviour. */
export const COMPOSER_NEWLINE = "newline";

/** Leave the key to the browser: an IME/autocorrect candidate is being committed. */
export const COMPOSER_COMPOSING = "composing";

/** Swallow the Return without sending: a send is already in flight, or it repeats. */
export const COMPOSER_BLOCKED = "blocked";

/**
 * What a keydown in the chat composer should do.
 *
 * @param {object} event - the keyboard event, or any object with these fields
 * @param {string} [event.key]
 * @param {boolean} [event.shiftKey]
 * @param {boolean} [event.isComposing] - true while an IME composition is open
 * @param {number} [event.keyCode] - legacy signal; 229 means "an IME handled this"
 * @param {boolean} [event.repeat] - true for auto-repeat from a held key
 * @param {boolean} [busy] - a publish for this draft is still in flight
 * @returns {"ignore"|"send"|"newline"|"composing"|"blocked"}
 */
export function composerKeyAction(event = {}, busy = false) {
  const { key, shiftKey = false, isComposing = false, keyCode = 0, repeat = false } = event;

  // Order matters. An IME Return arrives with `isComposing` set (and, on some
  // WebKit builds, only as keyCode 229) — sending there ships half-typed text.
  if (isComposing || keyCode === 229) return COMPOSER_COMPOSING;
  if (key !== "Enter") return COMPOSER_IGNORE;
  // Shift+Enter wins over auto-repeat on purpose: holding it types newlines.
  if (shiftKey) return COMPOSER_NEWLINE;
  if (repeat || busy) return COMPOSER_BLOCKED;
  return COMPOSER_SEND;
}
