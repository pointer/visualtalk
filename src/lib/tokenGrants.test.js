import assert from "node:assert/strict";
import { test } from "node:test";
import { FULL_ACCESS, meetingAccessMode, parseTokenGrants } from "./tokenGrants.js";

/** Build a token-shaped string (header.payload.signature) with the given grants. */
function tokenWith(video) {
  const encode = (obj) =>
    Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
  return [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({ sub: "guest-1", video }),
    "signature-not-checked-here",
  ].join(".");
}

test("a normal participant token reads as full access", () => {
  const grants = parseTokenGrants(
    tokenWith({ roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true })
  );
  assert.deepEqual(grants, { ...FULL_ACCESS });
  assert.equal(meetingAccessMode(grants), "open");
});

test("a webinar token is view-only and still allowed to raise a hand", () => {
  const grants = parseTokenGrants(
    tokenWith({ roomJoin: true, canPublish: false, canSubscribe: true, canPublishData: true })
  );
  assert.equal(grants.canPublish, false);
  assert.equal(grants.canSubscribe, true);
  assert.equal(grants.canPublishData, true);
  assert.equal(meetingAccessMode(grants), "webinar");
});

test("a waiting-room token reads as lobby", () => {
  const grants = parseTokenGrants(
    tokenWith({ roomJoin: true, canPublish: false, canSubscribe: false, hidden: true })
  );
  assert.equal(grants.canSubscribe, false);
  assert.equal(grants.hidden, true);
  assert.equal(meetingAccessMode(grants), "lobby");
});

test("missing fields stay permissive — a short token never locks anyone out", () => {
  // The token grants only what it names; absent flags must not be read as false.
  const grants = parseTokenGrants(tokenWith({ roomJoin: true, room: "r1" }));
  assert.deepEqual(grants, { ...FULL_ACCESS });
  assert.equal(meetingAccessMode(grants), "open");
});

test("garbage, null and a claims-less payload all fall back to full access", () => {
  for (const bad of [null, undefined, "", "not-a-jwt", "a.b", "a.b.c.d", "a.!!!.c"]) {
    assert.deepEqual(parseTokenGrants(bad), { ...FULL_ACCESS }, `input: ${String(bad)}`);
  }
  // A payload whose JSON is not an object, and one with no video block.
  const encode = (v) => Buffer.from(JSON.stringify(v), "utf8").toString("base64url");
  assert.deepEqual(parseTokenGrants(`h.${encode("just a string")}.s`), { ...FULL_ACCESS });
  assert.deepEqual(parseTokenGrants(`h.${encode({ sub: "x" })}.s`), { ...FULL_ACCESS });
});

test("a hidden token without the subscribe flag is still read as a lobby", () => {
  assert.equal(
    meetingAccessMode(parseTokenGrants(tokenWith({ canPublish: true, hidden: true }))),
    "lobby"
  );
  // …and no-subscribe alone too.
  assert.equal(
    meetingAccessMode(parseTokenGrants(tokenWith({ canPublish: true, canSubscribe: false }))),
    "lobby"
  );
});
