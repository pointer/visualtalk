import { createSignal } from "solid-js";
import { invoke } from "./ipc";

/**
 * Organizer-only room administration (host controls).
 *
 * Two layers, because neither one is sufficient on its own:
 *
 *  1. **Server** — the Rust commands in `src-tauri/src/hostcontrols.rs` call the
 *     LiveKit HTTP API with the organizer's API key/secret. This is what actually
 *     enforces a mute (the SFU stops forwarding) and what removes a participant.
 *     The webview cannot do any of it: livekit-client has no host-control API.
 *  2. **Data channel** — a `YOU_MAY_SPEAK` / `MUTE_ALL` message sent by
 *     `useLiveKitRoom`, which makes the other person's *own* device and UI agree.
 *     For unmuting this is the only reliable path: LiveKit's remote unmute is off
 *     by default on self-hosted servers, and a guest who joined with the mic off
 *     has no audio track for the server to unmute at all.
 *
 * Who counts as the organizer is decided in Rust, not here: it is whichever app
 * instance holds API credentials for the server this meeting runs on.
 * `isOrganizer` only drives visibility — every command re-checks, and LiveKit has
 * the last word.
 *
 * @param {Object} options
 * @param {string} options.roomName - Room the meeting window connected to.
 * @param {string} [options.url] - LiveKit server URL of *this* meeting.
 * @param {string} [options.selfIdentity] - Our own identity, so "mute all" can
 *   spare us and removal can refuse to target us.
 * @param {string} [options.displayName] - Shown to guests as who muted them.
 * @param {Object} [options.room] - The `useLiveKitRoom()` instance, used only for
 *   the data-channel half.
 */
export function useHostControls(options = {}) {
  const { roomName, url, selfIdentity, displayName, room } = options;

  const [isOrganizer, setIsOrganizer] = createSignal(false);
  /** @type {import("../models").RoomParticipant[]} */
  const [roster, setRoster] = createSignal([]);
  const [busy, setBusy] = createSignal(false);
  const [hostError, setHostError] = createSignal("");
  /** Identities a mute could not reach (no mic track) — surfaced, not hidden. */
  const [unreachable, setUnreachable] = createSignal([]);

  const fail = (err) => {
    const message = typeof err === "string" ? err : (err && err.message) || String(err);
    setHostError(message);
    return null;
  };

  /** Ask Rust whether this app administers this meeting's server. */
  const resolveRole = async () => {
    try {
      const role = await invoke("get_meeting_role", { url: url || null });
      setIsOrganizer(!!(role && role.is_organizer));
    } catch {
      // A guest has no credentials and the command answers false rather than
      // throwing; anything else means "assume no authority" — fail closed.
      setIsOrganizer(false);
    }
    return isOrganizer();
  };

  /** Pull the server's roster (identities, names, track SIDs, mute state). */
  const refreshRoster = async () => {
    if (!isOrganizer()) return [];
    try {
      const list = await invoke("list_room_participants", { room: roomName, url: url || null });
      setRoster(Array.isArray(list) ? list : []);
      setHostError("");
    } catch (err) {
      fail(err);
    }
    return roster();
  };

  /** Apply one MuteResult to the local state and report what changed. */
  const absorb = (result) => {
    if (!result) return null;
    setUnreachable(Array.isArray(result.skipped) ? result.skipped : []);
    if (Array.isArray(result.failed) && result.failed.length > 0) {
      // Show the first refusal verbatim: Rust already turned the Twirp code into
      // something an organizer can act on (e.g. the enable_remote_unmute hint).
      setHostError(result.failed[0].reason);
    } else {
      setHostError("");
    }
    return result;
  };

  /**
   * Mute everyone except us.
   *
   * The data-channel notice goes out even when the server pass changed nothing,
   * because the participants with no microphone track are exactly the ones the
   * server could not touch.
   */
  const muteAll = async () => {
    if (!isOrganizer()) return null;
    setBusy(true);
    try {
      const result = absorb(
        await invoke("mute_all_participants", {
          room: roomName,
          url: url || null,
          exclude: selfIdentity ? [selfIdentity] : [],
          muted: true,
        })
      );
      await room?.notifyMuted?.({ by: selfIdentity, byName: displayName });
      await refreshRoster();
      return result;
    } catch (err) {
      return fail(err);
    } finally {
      setBusy(false);
    }
  };

  /** Mute or unmute one participant (server first, then tell their client). */
  const setMuted = async (identity, muted) => {
    if (!isOrganizer() || !identity) return null;
    if (!muted) {
      // Unmuting *is* "let them speak": a webinar attendee's token cannot
      // publish, so an invitation on its own left them unable to open their
      // microphone — the organizer pressed Unmute, the guest accepted, and
      // nothing happened. `letThemSpeak` grants publishing first, then invites.
      return letThemSpeak(identity);
    }
    setBusy(true);
    try {
      const result = absorb(
        await invoke("mute_participant", {
          room: roomName,
          url: url || null,
          identity,
          muted: true,
        })
      );
      await room?.notifyMuted?.({ to: [identity], by: selfIdentity, byName: displayName });
      await refreshRoster();
      return result;
    } catch (err) {
      return fail(err);
    } finally {
      setBusy(false);
    }
  };

  /**
   * Answer a raised hand: open the floor to one participant.
   *
   * The server-side unmute is best-effort and may be refused (remote unmute is
   * opt-in on self-hosted LiveKit); the invitation is what the guest acts on, and
   * their microphone only opens once they accept it. Nobody's mic is switched on
   * remotely without a tap on their side.
   */
  const letThemSpeak = async (identity) => {
    if (!isOrganizer() || !identity) return false;
    setBusy(true);
    try {
      // A webinar attendee's token has canPublish=false, so the invitation
      // alone would leave them unable to open their microphone. Grant the
      // right server-side first (harmless in an ordinary meeting, where it is
      // already true), then invite.
      try {
        await invoke("set_participant_can_publish", {
          room: roomName,
          url: url || null,
          identity,
          canPublish: true,
        });
      } catch (err) {
        // Not fatal on its own: in a normal meeting the guest can already
        // publish. The invitation below is what tells them the floor is theirs.
        console.warn("[host] could not grant publish rights:", err);
      }
      // Invitation next: it works on every server, and the unmute below can
      // legitimately fail without leaving the guest uninformed.
      const delivered = await room?.inviteToSpeak?.(identity, {
        by: selfIdentity,
        byName: displayName,
      });
      try {
        await invoke("mute_participant", {
          room: roomName,
          url: url || null,
          identity,
          muted: false,
        });
      } catch (err) {
        // Expected when the server forbids remote unmute. Only complain if the
        // invitation did not get through either — otherwise the floor is open.
        if (!delivered) fail(err);
      }
      await refreshRoster();
      // Strict: if the room object was gone there is nothing to invite, and
      // reporting success would leave the organizer waiting on a guest who
      // never got the message.
      return delivered === true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy(false);
    }
  };

  /**
   * Admit a waiting-room guest.
   *
   * Rust grants publish + subscribe and un-hides them, then mints a fresh
   * full-rights token; the data-channel message carries that token so the guest
   * reconnects with it (their waiting-room token can neither publish nor
   * subscribe). Denying is `removeParticipant` — the same removal that revokes
   * the invitation.
   */
  const admit = async (identity) => {
    if (!isOrganizer() || !identity) return false;
    setBusy(true);
    try {
      const admitted = await invoke("admit_participant", {
        room: roomName,
        url: url || null,
        identity,
      });
      const token = admitted && typeof admitted.token === "string" ? admitted.token : "";
      const delivered = await room?.sendHostControl?.("YOU_ARE_ADMITTED", [identity], {
        by: selfIdentity,
        byName: displayName,
        token,
      });
      await refreshRoster();
      if (!delivered) {
        setHostError(
          "Admitted on the server, but the guest could not be told to reconnect — they may still be waiting."
        );
      }
      return delivered === true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy(false);
    }
  };

  /**
   * Remove a participant from the meeting.
   *
   * Their token is revoked as part of the call, so the invite link they used
   * stops working; a still-valid *shared* invite could still mint them a new one.
   */
  const removeParticipant = async (identity) => {
    if (!isOrganizer() || !identity) return false;
    setBusy(true);
    try {
      await invoke("remove_participant_from_room", {
        room: roomName,
        url: url || null,
        identity,
        selfIdentity: selfIdentity || "",
      });
      setHostError("");
      setRoster((prev) => prev.filter((p) => p.identity !== identity));
      return true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy(false);
    }
  };

  /** Mute state of one identity, from the last roster refresh. */
  const isMutedOnServer = (identity) => {
    const entry = roster().find((p) => p.identity === identity);
    if (!entry) return false;
    const mic = entry.tracks.find((t) => t.kind === "audio" && !t.is_screen);
    return mic ? mic.muted : false;
  };

  /** Forget the roster (leaving, or the meeting ended). */
  const reset = () => {
    setRoster([]);
    setUnreachable([]);
    setHostError("");
    setIsOrganizer(false);
  };

  return {
    isOrganizer,
    roster,
    busy,
    hostError,
    unreachable,
    clearError: () => setHostError(""),
    resolveRole,
    refreshRoster,
    muteAll,
    setMuted,
    letThemSpeak,
    admit,
    removeParticipant,
    isMutedOnServer,
    reset,
  };
}
