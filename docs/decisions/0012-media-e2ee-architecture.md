# 0012: Media E2EE — architecture, Pro boundary and platform rollout

- Date: 2026-12-03
- Status: accepted — Decision 5 (platform rollout) amended by
  [0014](0014-windows-media-e2ee-go.md) (2026-12-06) to add Windows desktop;
  Decision 3's negotiation is extended by
  [0013](0013-linux-webrtc-gap.md)

## Context

The competitive battlecard (`Business Plan/market-section.md` §3) names
Jitsi's free media E2EE as the sharpest gap in our story. Phase 0
(`docs/e2ee-media-feasibility.md`) measured whether VisualTalk's actual
shells can run WebRTC Encoded Transform + LiveKit's SFrame path today:

- **iOS WKWebView: GO** (encrypted camera + screen-share round-tripped).
- **Android System WebView: GO** via the legacy insertable-streams path
  (no `RTCRtpScriptTransform` on WebView/Chrome 133).
- **macOS WKWebView: NO-GO today** — `connect()` stalls after
  `SignalConnected` although the same SDK path works on iOS WebKit, i.e. an
  OS-specific WebKit defect (repro in the feasibility doc).
- livekit-client 2.x does **not** spawn its transform worker (the app must
  pass one via `livekit-client/e2ee-worker`) and does **not** do key
  agreement; server-side egress cannot decrypt E2EE media.

## Decision

1. Media E2EE becomes a **Pro** feature, implemented on LiveKit SFrame with
   the app-supplied worker (`import E2EEWorker from
   "livekit-client/e2ee-worker?worker&inline"`, one instance per Room) and
   `ExternalE2EEKeyProvider`.
2. **Key agreement reuses the e2ee-pro Rust crypto**: the existing
   TOFU-pinned ECDH P-256 pairwise wrap keys wrap a per-room SFrame key
   distributed over the already-E2EE data channel. No new primitives;
   pinning, sender binding and replay protection extend to media keys.
3. **Per-room capability negotiation**: shells announce Encoded-Transform
   support on join (data channel); media E2EE activates only when *every*
   participant supports it. Mixed rooms stay transport-encrypted with an
   honest in-call badge — never silently partial.
4. **Mutual exclusion with server-side processing**: egress recording and
   streaming (ADR 0002) are refused inside E2EE rooms; local recording stays
   allowed (it taps pre-encryption media). ADR 0002's "streaming is not
   E2EE" wording is refined accordingly, not reversed.
5. **macOS ships later**: iOS + Android first; macOS activates once the
   WebKit stall is fixed upstream (or worked around) and re-verified with
   the Phase 0 probe, which stays until then.
6. The open **safety-numbers / key-verification UI** ships with media E2EE
   and covers chat/file and media keys alike.

## Consequences

- Pro's claim becomes "E2EE calls, chat and files"; copy follows (store
  listings, EULA-PRO, PRIVACY §7, SUPPORT).
- Compliance is a release gate, not a side task: media encryption changes
  the declared crypto characteristics ⇒ fresh ANSSI filing, export-control
  packet sync and counsel confirmation before Pro ships it.
- New runtime surface: capability announcement + room encryption state in
  the organizer UI; egress unavailable in E2EE rooms (accepted, same trade
  Jitsi makes); macOS without media E2EE at launch (accepted, badged).
- Open items: WebKit upstream report (repro in the feasibility doc);
  real-device Android run as a release check (field WebViews vary; the
  capability negotiation already handles it at runtime).
