# Two-client test plan — contacts, host controls, streaming (2026-12-07)

Covers everything shipped since the last live two-client run that automation
could not prove: **host controls** (mute-all / let-them-speak / remove,
2026-11-30), **saved contacts** (tick-boxes, import, fold, quick-add,
2026-12-07) and **Pro RTMP streaming** (button, dialog, banner, events,
2026-12-07). Work top to bottom; write every failure in the notes table with
its exact error — a failing row with its message is worth more than a pass.

## Setup

1. **Local stack** (LiveKit + Egress): `python3 scripts/livekit-local.py up`
   from `docker/`. Confirm `docker compose ps` shows the egress service —
   streaming needs it.
2. **RTMP sink** (separate terminal): `scripts/rtmp-sink.sh` — prints a line
   per received chunk; `scripts/rtmp-sink.sh out.flv` keeps the stream.
3. **Organizer client**: `pnpm desktop:pro` — streaming is compile-gated Pro
   (ADR 0002), and host controls + contacts are free features, so one Pro run
   covers all three. ⚠️ This swaps the private E2EE implementation in:
   **`python3 scripts/setup-pro.py --revert` when the session ends.**
4. **Guest client**: a second device (phone on LAN with a mobile dev build)
   or a browser via `pnpm dev` with the invite-link parameters pasted into the
   URL. Two desktop windows of one instance do NOT work — one meeting window
   per app instance by design.
5. Organizer credentials: Settings → LiveKit pointed at the local stack
   (`ws://localhost:7880`, demo key/secret) so the organizer role applies.

## A — Saved contacts (organizer, before any meeting)

- [ ] Settings → Contacts: add two contacts (name+email; name+phone); a
      duplicate email (different case) is refused; an invalid email is
      refused with the Rust message; edit one name; delete one contact.
- [ ] `python3 scripts/generate-fake-contacts.py --count 12 --out /tmp/c.csv`
      then Import → summary says 12 added; list auto-folds (>8); unfold works.
- [ ] Schedule dialog: tick two contacts; quick-add one new address; paste a
      two-address blob (`a@x.com; b@x.com`) → both become ticked "not saved"
      rows; star one of them → it joins Settings → Contacts; untick one row.
- [ ] Schedule the meeting → the invitation list equals exactly the ticked
      rows (deduped), and Send works per recipient.
- [ ] Quit and relaunch: saved contacts persist; the unticked ad-hoc row is
      gone; the starred one is saved.

## B — Host controls (two clients)

- [ ] Organizer starts the meeting; guest joins via the invite link.
- [ ] Guest raises a hand → organizer's People button badge increments and the
      raised-hands bar names the guest (attributed to the packet sender).
- [ ] "Let them speak" → guest sees the invitation dialog; accepting opens the
      guest mic (and only accepting — no silent unmute).
- [ ] Mute all → guest is muted and sees the muted state; guest cannot unmute
      while muted-by-host? (expected: guest CAN unmute themselves — two-layer
      design; record what actually happens).
- [ ] Remove participant → guest disconnects with the "removed by organizer"
      wording, NOT the generic "you can rejoin" copy.
- [ ] A guest who is organizer on their own LiveKit server sees no host
      controls in this room (credential-scoped role, ADR 0011) — optional if a
      second server is available.

## C — Streaming (Pro organizer, two clients, sink running)

- [ ] Stream button visible to the organizer only; guests and CE builds never
      show it.
- [ ] Stream → dialog states the notice rules; paste
      `rtmp://host.docker.internal:1935/vt/test` (egress runs in Docker) →
      Start. Sink log starts receiving; toolbar button pulses with its own
      clock.
- [ ] Organizer AND guest banners read "This meeting is being streamed live";
      a guest who joins mid-stream sees the banner immediately (replay).
- [ ] Start a local recording while streaming → banner switches to "recorded
      and streamed live"; the two clocks run independently; stopping the
      recording leaves the stream banner and clock untouched.
- [ ] Stop the stream → sink goes quiet, banners clear everywhere, toolbar
      button returns to idle.
- [ ] Failure path: stop the sink mid-stream and start again with a bad URL →
      the error surfaces in the UI (recordingError), no phantom banner.

## D — Regressions (quick pass)

- [ ] Local recording: banner + late-joiner replay still correct.
- [ ] Pro chat E2EE round-trip + safety numbers render; file transfer works.
- [ ] CE build (`pnpm desktop`): no Stream button, no egress path, contacts
      and host controls fully functional.

## Cleanup

- `python3 scripts/setup-pro.py --revert` (mandatory after the Pro run).
- `python3 scripts/livekit-local.py down`; kill the sink.

## Notes / failures

| Item | What happened (exact error, build, stack version) |
|---|---|
| | |

**Sign-off.** A contacts: ☐ — B host controls: ☐ — C streaming: ☐ — D regressions: ☐

---

## Run log

**2026-12-07 — executed against the local stack** (LiveKit 1.13.10, egress
1.15.0, desktop Pro build, iPhone on the same Wi-Fi). Outcome: **pass** —
all four sections confirmed working by the owner.

Found and fixed **during** the run:

- The banner sub-line said "You started this recording" during a stream →
  mode-aware keys, title and started-by line (`0b1c74e`).
- A stream whose RTMP sink died first fails the egress job; pressing Stop then
  hit `failed_precondition: cannot be stopped` and stranded the toolbar
  button → both stop paths now treat that answer as "already over" and clear
  state (`e333fb5`).

Environment trap worth remembering: the phone could not connect because
`LIVEKIT_NODE_IP` still named the previous LAN address (192.168.1.23 while the
Mac was on 172.16.0.7). Fix: update `LIVEKIT_NODE_IP` in `docker/.env`,
`livekit-local.py restart --recording`, point Settings → LiveKit at the new
`ws://<lan-ip>:7880`, and create a **fresh** meeting — invite links embed the
URL they were created with. Also restart `scripts/rtmp-sink.sh` before each
stream (one publisher per run).
