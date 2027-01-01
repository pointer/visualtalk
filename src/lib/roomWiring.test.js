import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Static guards for the LiveKit Room lifecycle in `src/lib/useLiveKitRoom.js`.
 *
 * A waiting-room guest reconnects after being admitted: the lobby connection is
 * still open when the new Room joins with the same identity, and a LiveKit
 * server keeps only one connection per identity — so it drops the earlier one
 * with DUPLICATE_IDENTITY. That surfaced as a red "another participant joined
 * with the same identity" banner right after a successful admission, on a
 * meeting that was otherwise working. Two invariants prevent it:
 *
 *   1. `connectToMeeting` closes (and detaches) the previous Room *before* it
 *      creates the new one, so only one connection per identity ever exists.
 *   2. The Disconnected handler ignores any Room that is no longer the live one,
 *      so a superseded connection cannot write an error into — or wipe state
 *      from — the session that replaced it.
 *
 * Read the source instead of importing it: the module pulls in `livekit-client`
 * and the Tauri IPC bridge.
 */
const source = readFileSync(
  fileURLToPath(new URL("./useLiveKitRoom.js", import.meta.url)),
  "utf8",
);

/** The `connectToMeeting` body, up to the next top-level section. */
const connectBody = (() => {
  const start = source.indexOf("const connectToMeeting");
  const end = source.indexOf("// ---- Leave call", start);
  assert.ok(start > -1 && end > start, "connectToMeeting must still be found in the source");
  return source.slice(start, end);
})();

test("connectToMeeting closes the previous Room before creating the new one", () => {
  const detach = connectBody.indexOf("previous.removeAllListeners()");
  const disconnect = connectBody.indexOf("await previous.disconnect()");
  const created = connectBody.indexOf("new Room(");
  assert.ok(detach > -1, "the superseded Room's listeners must be detached");
  assert.ok(disconnect > -1, "the superseded Room must be disconnected");
  assert.ok(created > -1, "connectToMeeting must still create a Room");
  assert.ok(
    detach < disconnect && disconnect < created,
    "one connection per identity: detach and disconnect the old Room before the new one connects",
  );
});

test("the live Room is tracked so stale events can be told apart", () => {
  assert.match(
    connectBody,
    /liveRoom = newRoom;/,
    "the new Room has to become the live one as soon as it is created",
  );
});

test("the Disconnected handler ignores a superseded Room", () => {
  assert.match(
    connectBody,
    /newRoom\.on\(RoomEvent\.Disconnected,[\s\S]{0,600}?if \(newRoom !== liveRoom\) return;/,
    "a Room we replaced on purpose must not report into the session that replaced it",
  );
});
