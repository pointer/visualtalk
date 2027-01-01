import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Static guard for how the video grid learns about remote participants.
 *
 * livekit-client documents on `RoomEvent.ParticipantConnected`: "A
 * [[RemoteParticipant]] joins *after* the local participant. It will not emit
 * events for participants that are already in the room." So a client that joins
 * after somebody who publishes no tracks — a view-only webinar attendee, a guest
 * with camera and mic off — only ever sees that participant if it is seeded from
 * `room.remoteParticipants` after `connect()`.
 *
 * Without the seed the failure is invisible to every unit test and to any
 * two-client test where the silent side joins last: reported from a
 * three-device webinar run (2027-01-01) where the Android attendee saw only
 * itself and the organizer, and the desktop — joining last — saw only itself.
 *
 * Read the source rather than importing: the module pulls in livekit-client and
 * the Tauri IPC bridge.
 */
const source = readFileSync(
  fileURLToPath(new URL("./useLiveKitRoom.js", import.meta.url)),
  "utf8"
);

test("participants already in the room are seeded into the grid after connect", () => {
  assert.match(
    source,
    /newRoom\.remoteParticipants\.values\(\)/,
    "connect() must iterate newRoom.remoteParticipants — ParticipantConnected never fires for them"
  );
  const loopAt = source.indexOf("newRoom.remoteParticipants.values()");
  const connectAt = source.indexOf("await newRoom.connect(");
  assert.ok(connectAt > 0, "expected the connect() call");
  assert.ok(
    loopAt > connectAt,
    "the seed loop must run after connect() resolved, not before it"
  );
});

test("the seed loop and ParticipantConnected add tiles through the same helper", () => {
  assert.match(source, /const registerRemoteParticipant = /);
  // ParticipantConnected must not grow its own copy of the tile creation.
  assert.match(
    source,
    /RoomEvent\.ParticipantConnected,\s*\(participant\)\s*=>\s*\n?\s*registerRemoteParticipant\(participant\)/
  );
  // The seed does not re-announce our display name once per existing participant.
  assert.match(source, /registerRemoteParticipant\(participant, \{ announce: false \}\)/);
});
