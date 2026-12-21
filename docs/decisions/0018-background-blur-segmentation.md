# 0018: Background blur is a segmentation model, Pro-only and lazily loaded

- Date: 2026-12-21
- Status: accepted

## Context

The pre-join picker offered "Blur", but all it did was set a CSS `filter: blur()` on
the camera picture. Two things were wrong with that:

- it only worked on platforms where the `<video>` element is composited, so on
  macOS/iOS nothing happened at all (the frame is mirrored into a `<canvas>` there,
  `src/lib/canvasVideoFallback.js`);
- once it did show, it blurred **everything** — the participant included. That is not
  what "background blur" means, and it is what the owner reported from a real build.

Only the background may be softened, so something has to decide per pixel whether a
pixel belongs to a person. No platform API is available to the webview for that
(WebKit exposes no person-segmentation, and the Chromium-only `backgroundBlur`
constraint does not exist in Safari). The effect therefore needs a model running
in-process.

Constraints that shape the decision:

- Offline. The app is a store app; a runtime download of a model or of WebAssembly
  from a CDN is not acceptable, and `connect-src` does not allow it.
- Cross-platform. macOS, iOS, Windows, Linux and Android all run the same JSX.
- "Dependencies are a decision" (AGENTS.md) and backgrounds are a Pro feature
  ([0008](0008-pro-feature-gates.md)), so a ~14 MB runtime must not enter a
  Community binary.
- `docs/decisions/0003` set the tone on binary size (~17 MB client); this is the
  first dependency that meaningfully moves that number.

## Decision

1. **Google MediaPipe Tasks — `ImageSegmenter` with the selfie segmenter model**
   (`@mediapipe/tasks-vision` 1.5.0, Apache-2.0; model `selfie_segmenter.tflite`
   float16, Apache-2.0, sha256 `191ac95…6658b`, committed at
   `src/assets/mediapipe/selfie_segmenter.tflite`). Chosen over TF.js/body-pix
   (bigger, slower) and over a native macOS Vision bridge (macOS-only, and frames
   would have to cross the IPC boundary every 33 ms).
2. **Pro-only, enforced by alias, not by dead-code elimination.** `vite.config.js`
   rewrites `../lib/backgroundSegmenter` to `backgroundSegmenter.disabled.js`
   whenever `VITE_EDITION !== "pro"` — the same technique as the media-E2EE probe.
   A dynamic `import()` is not reliably tree-shaken, and a CE bundle must contain
   neither the code nor the assets. Verified: CE `dist/` has no `.wasm`/`.tflite`.
3. **Lazy.** The renderer is imported on the first Blur selection. The WASM and the
   model are `?url` assets of that chunk, so they are only fetched when the user asks
   for the effect. Until the model is ready the plain camera picture is drawn, so the
   preview never freezes or shows a blurred face while loading.
4. **Composite on the canvas that already exists.** The sharp frame is painted first, a
   blurred copy of it on top (a real Gaussian through `ctx.filter` where the engine has
   it — Chromium/WebView2 — and the downscale round-trip where it does not: **WebKit,
   i.e. macOS and iOS, has no `CanvasRenderingContext2D.filter`**), then the person cut
   out of the sharp frame with `destination-in` and the mask. Two knobs, and their
   directions differ: `BLUR_PX` (26, px at a 768-wide preview, bigger = blurrier) for the
   Gaussian, `BLUR_DIVISOR` (20, **bigger = blurrier**, because it shrinks the intermediate
   canvas) for the fallback that all Apple builds actually use — set to **30** after
   tuning on a real camera (corner detail 1.4/0.1 vs 2.4/0.4 for the sharp frame).
   The canvas is shown for Blur on every platform, not just WKWebView.
4a. **The model's input is a canvas, never the `<video>`.** Each inference copies the
   frame with `drawImage(video → source)` first, because that is the one camera path this
   app already relies on (it paints the preview on WKWebView), whereas handing the raw
   `<video>` to MediaPipe segmented a black frame in the Tauri webview on 2026-12-21:
   `first mask … person 18 %` followed by `person 0 %` forever, on both delegates. A
   16×16 brightness probe of that canvas is logged with the first mask (`input N/255`),
   so a black camera is never mistaken for a segmentation failure.
5. **Cost control:** mask refresh ~15 Hz (video stays 30 fps), composition capped at
   device pixel ratio 2, one shared segmenter per app run, and a delegate ladder
   (CPU first — see 5a) so the effect survives every WebKit build.
5a. **Self-healing and loud, but never guessing.** Delegates are tried **CPU first** (its
   mask is a plain `Float32Array`; a GPU mask has to be read back through a WebGL
   texture) then GPU. Only *hard* failures demote: creation errors, a delegate that
   throws during inference, and no mask at all within 8 s. Mask **content** is never
   judged: an all-zero mask means nobody is in frame, and the honest result is a fully
   blurred picture — treating that as a broken backend (as an earlier revision did) turned
   an empty room into a red pill and a *sharp* preview. If every delegate fails, the
   preview shows `preJoin.backgroundUnavailable` **over the video** — the panel closes as
   soon as a swatch is picked, so a message inside it would never be read. The console
   carries `[background] segmenter ready (delegate=…)`,
   `[background] first mask WxH, person N%, peak P, input B/255`, or the failing reason.
5b. **Exactly one painter per canvas.** `startCanvasVideo` (the WKWebView mirror) and
   `startBackgroundBlurPreview` both claim the canvas through
   `Symbol.for("visualtalk.preview-painter")` and stop the previous owner, with a
   module-level `activeStop` as a second guard for the shared `ImageSegmenter`. Two
   loops are not cosmetic: they interleave frames, so a stale mirror repaints sharp
   frames over the composite — the 2026-12-21 "blur works, preview is sharp" report —
   and two segmenter loops starve each other because only one receives masks. The
   element-level marker (rather than module state) also survives a hot reload, whose
   old loop would otherwise keep painting forever. `selectBackground` additionally
   stops re-emitting an unchanged selection, since every signal change restarts the
   renderer.
5c. **One-shot diagnostics.** ~1.5 s after the composite starts, the renderer logs
   `canvas WxH (css …, display=…, opacity=…, connected=…), video opacity=…, blur=…,
   corner detail canvas=X/Y source=Z/W`. The two numbers are the top corners (backdrop on
   any normal call) of the composite and of a same-size reference built from the camera
   frame with the same cover crop — comparing differently-sized images produced numbers
   that could not be read. `blur=` names the path in use (`gaussian(Npx)` or
   `downscale(xN)`); a `display:none` canvas or `video opacity=1` explains a sharp preview
   that the mask cannot. `draw()` is wrapped so a throwing paint can never freeze the loop.
6. **Honest failure.** If the runtime cannot start, the picker shows
   `preJoin.backgroundUnavailable` instead of a button that silently does nothing.
7. **CSP:** `script-src` gains `'wasm-unsafe-eval'` (`src-tauri/tauri.conf.json`).

## Consequences

- **Pro bundle grows:** +13.8 MB `vision_wasm_internal.wasm` (3.9 MB gzipped in the
  IPA/AAB), +345 KB loader, +250 KB model, +168 KB lazy JS chunk. `dist/` for Pro is
  ~15 MB; CE stays ~1.1 MB. This is the price of a working effect; the CE side and
  every non-Blur session pay nothing.
- **Licensing:** `pnpm notices` regenerated (MediaPipe joins the Apache-2.0 direct
  dependencies, its text is reproduced). The `.tflite` model is a Google MediaPipe
  model asset; provenance and hash live in `src/lib/backgroundSegmenter.js`.
- **Blur is still preview-only.** The published camera track is untouched
  (`useLiveKitRoom` re-captures on join), so remote participants keep seeing the real
  room. Sending the processed track is a separate decision (a canvas `captureStream`
  or a `LocalVideoTrack` processor) and was deliberately not bundled into this fix.
- Segmentation quality is the model's: edges can wobble where the mask is uncertain,
  and a person who leaves the frame leaves only the blurred backdrop. Accepted for a
  pre-join preview.
- Known limit: on an iOS 15 WebKit that does not understand `'wasm-unsafe-eval'` the
  WASM may be refused, which surfaces as the picker's "unavailable" line rather than
  a broken preview. Worth re-testing on the oldest supported iOS before a Pro store
  submission.
- Verification for this change: `pnpm test` (mask-ramp and cover-crop maths are unit
  tested), CE and Pro `vite build` asset inventories, and a headless-Chrome harness
  that runs the real model on a real photo (person sharp, backdrop blurred).
- The "Blue" colour option is unchanged and remains a CSS backdrop, which is only
  visible where the camera picture does not cover the frame.

Related: [0008](0008-pro-feature-gates.md) (backgrounds are paid), [0002](0002-streaming-edition.md)
(Pro features are gated at compile time).
