import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Static guard for the "unmute a webinar attendee" path.
 *
 * A webinar attendee's token has `canPublish:false`, so the data-channel
 * invitation alone leaves them unable to open their microphone: the organizer
 * pressed Unmute, the guest accepted, and nothing happened (reported
 * 2027-01-01). The fix is that unmuting goes through `letThemSpeak`, which
 * grants publishing (`set_participant_can_publish`) before inviting.
 */
const source = readFileSync(
  fileURLToPath(new URL("./useHostControls.js", import.meta.url)),
  "utf8"
);

test("unmuting delegates to letThemSpeak (grant, then invite)", () => {
  // The !muted branch of setMuted must return letThemSpeak(...).
  assert.match(
    source,
    /if\s*\(!muted\)\s*\{[\s\S]{0,600}?return letThemSpeak\(identity\);/
  );
});

test("letThemSpeak grants publishing before it invites", () => {
  const grant = source.indexOf('invoke("set_participant_can_publish"');
  const invite = source.indexOf("inviteToSpeak?.(", grant);
  assert.ok(grant > 0, "expected the publish-rights grant");
  assert.ok(invite > grant, "the grant must happen before the invitation");
});
