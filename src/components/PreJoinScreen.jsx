import { For, Show, createEffect, createSignal, onCleanup } from "solid-js";
import { useI18n } from "../i18n/I18nProvider";
import { USE_CANVAS_VIDEO, startCanvasVideo } from "../lib/canvasVideoFallback";
import { applyPreviewEffect } from "../lib/backgroundPreview";
import { IS_PRO_EDITION } from "../lib/edition";

/**
 * Pre-join screen with video preview, device selection, and join button.
 * All signal props are SolidJS accessor functions.
 */
export function PreJoinScreen(props) {
  const { t } = useI18n();
  // Element references are signals so the effects below re-run when the
  // <video> is recreated (camera toggled off and on) or when the canvas mirror
  // mounts — a plain variable would leave a restarted preview unstyled.
  const [videoEl, setVideoEl] = createSignal(null);
  const [canvasEl, setCanvasEl] = createSignal(null);
  // Set when the segmentation runtime cannot start (ADR 0018): the panel then
  // says so instead of leaving a button that appears to do nothing.
  const [blurError, setBlurError] = createSignal(false);

  /** True while Blur is the selection — the canvas then paints the composite. */
  const blurActive = () => {
    const settings = props.background?.();
    return !!settings?.enabled && settings.kind?.type === "blur";
  };
  /** The canvas is the only surface that can be styled or composited reliably:
   *  on macOS/iOS the <video> is never composited, and with Blur selected the
   *  canvas carries the person-over-backdrop picture on every platform. */
  const canvasVisible = () => USE_CANVAS_VIDEO || blurActive();

  // Attach the preview stream and paint it through the renderer that matches
  // the selection: the plain WKWebView mirror, or the background segmenter.
  createEffect(() => {
    const stream = props.previewStream();
    const video = videoEl();
    const canvas = canvasEl();
    const blur = blurActive();
    if (!video || !stream) return;
    // With the camera off the stream is audio-only and the <video>/<canvas> are
    // replaced by a placeholder: nothing to attach, nothing to paint.
    if (stream.getVideoTracks().length === 0) return;
    video.srcObject = stream;
    video.play().catch(() => {});
    if (!canvas) return;

    let stop = null;
    let cancelled = false;
    // Scoped to this run: Solid calls it before the next run and on unmount.
    onCleanup(() => {
      cancelled = true;
      if (stop) stop();
    });

    if (blur) {
      // Lazy on purpose: the MediaPipe runtime (WASM + model) is fetched on
      // first use, and Community builds alias this module to a no-op stub.
      import("../lib/backgroundSegmenter")
        .then(({ startBackgroundBlurPreview }) => {
          if (cancelled) return;
          setBlurError(false);
          stop = startBackgroundBlurPreview(video, canvas, {
            onError: () => setBlurError(true),
          });
        })
        .catch((error) => {
          console.error("[background] blur unavailable:", error);
          setBlurError(true);
        });
    } else if (USE_CANVAS_VIDEO) {
      // WKWebView macOS/iOS: mirror frames to canvas (native video layer may
      // never composite on screen).
      stop = startCanvasVideo(video, canvas, { mirror: false, contain: false });
    }
  });

  // Paint the selected CSS backdrop (the colour option) on whichever surface is
  // visible. Blur is not CSS any more — see `backgroundSegmenter.js`.
  createEffect(() => {
    applyPreviewEffect(props.background?.(), [videoEl(), canvasEl()]);
  });

  return (
    <div class="flex flex-col h-full w-full bg-vt-surface overflow-hidden">
      {/* Video Preview Area */}
      <div class="relative flex-1 w-full px-2 sm:px-4 py-2 overflow-hidden flex items-center justify-center" style="max-height: 65vh;">

        {/* Video Preview Container */}
        <div class="relative w-full h-full bg-black rounded-2xl overflow-hidden shadow-2xl max-w-3xl">
          <Show when={props.previewVideoEnabled()} fallback={
            <div class="w-full h-full flex items-center justify-center bg-vt-inset">
              <div class="flex flex-col items-center">
                <div class="w-16 h-16 rounded-full bg-vt-inset-3 flex items-center justify-center mb-2">
                  <svg class="w-8 h-8 text-vt-text-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <span class="text-vt-text-3 text-sm">{t("preJoin.cameraOff")}</span>
              </div>
            </div>
          }>
            <>
              <video
                autoplay
                playsinline
                muted
                ref={setVideoEl}
                style="transform: scaleX(1); -webkit-transform: scaleX(1);"
                class={
                  canvasVisible()
                    ? "absolute inset-0 w-full h-full opacity-0 pointer-events-none"
                    : "w-full h-full object-cover"
                }
              />
              {/* Painted surface. On WKWebView (macOS/iOS) it is the only thing
                  that composites at all; with Blur selected it also carries the
                  person-over-backdrop composite on every platform. Kept mounted
                  so the render effects always have a stable ref — a hidden
                  canvas paints nothing and costs nothing. */}
              <canvas
                ref={setCanvasEl}
                class={`absolute inset-0 w-full h-full pointer-events-none ${canvasVisible() ? "" : "hidden"}`}
              />
            </>
          </Show>

          {/* Blur failed to start: say so where the user is looking. The
              background panel closes as soon as a swatch is picked, so a
              message inside it would never be read. */}
          <Show when={blurError()}>
            <div class="absolute top-3 left-3 z-30 rounded-lg bg-red-600/90 px-2.5 py-1 text-[11px] font-medium text-vt-text shadow-lg">
              {t("preJoin.backgroundUnavailable")}
            </div>
          </Show>

          {/* Floating control panel */}
          <div class="absolute bottom-3 inset-x-0 flex items-center justify-center space-x-6 z-20">

            {/* Audio Toggle */}
            <button
              onClick={props.onTogglePreviewAudio}
              class={`flex flex-col items-center justify-center w-14 h-14 rounded-xl transition border-none bg-transparent !bg-transparent outline-none p-0 ${
                props.previewAudioEnabled() ? "text-vt-text" : "text-vt-danger"
              }`}
            >
              <div class={`w-10 h-10 rounded-full flex items-center justify-center mb-0.5 shadow-md ${
                props.previewAudioEnabled() ? 'bg-black/60 backdrop-blur-md' : 'bg-red-500'
              }`}>
                <svg class="w-5 h-5 text-vt-text" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              </div>
              <span class="text-[9px] font-semibold text-vt-text drop-shadow-md">{t("preJoin.audio")}</span>
            </button>

            {/* Video Toggle */}
            <button
              onClick={props.onTogglePreviewVideo}
              class={`flex flex-col items-center justify-center w-14 h-14 rounded-xl transition border-none bg-transparent !bg-transparent outline-none p-0 ${
                props.previewVideoEnabled() ? "text-vt-text" : "text-vt-danger"
              }`}
            >
              <div class={`w-10 h-10 rounded-full flex items-center justify-center mb-0.5 shadow-md ${
                props.previewVideoEnabled() ? 'bg-black/60 backdrop-blur-md' : 'bg-red-500'
              }`}>
                <svg class="w-5 h-5 text-vt-text" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              <span class="text-[9px] font-semibold text-vt-text drop-shadow-md">{t("preJoin.video")}</span>
            </button>

            <Show when={IS_PRO_EDITION}>
              {/* Background Button */}
              <button
                onClick={props.onToggleBackgrounds}
                class="flex flex-col items-center justify-center w-14 h-14 rounded-xl transition border-none bg-transparent !bg-transparent outline-none p-0 text-vt-text"
              >
                <div class="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center mb-0.5 shadow-md">
                  <svg class="w-5 h-5 text-vt-text" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <span class="text-[9px] font-semibold text-vt-text drop-shadow-md">BG</span>
              </button>
            </Show>

          </div>

          <Show when={IS_PRO_EDITION}>
            {/* Background Panel */}
            <Show when={props.backgroundsOpen()}>
              <div class="absolute bottom-0 left-0 right-0 bg-black/80 backdrop-blur-md p-4 rounded-b-2xl">
                <h3 class="text-sm font-semibold text-vt-text mb-3">{t("preJoin.background")}</h3>
                <div class="grid grid-cols-3 gap-3">
                  <button
                    onClick={() => props.onSelectBackground({ enabled: false, kind: { type: "none" } })}
                    class="flex flex-col items-center"
                  >
                    <div class="aspect-video w-full rounded-lg bg-vt-inset-3 flex items-center justify-center border-2 border-transparent hover:border-blue-500 transition">
                      <span class="text-xs text-vt-text-2">{t("preJoin.none")}</span>
                    </div>
                  </button>
                  <button
                    onClick={() => props.onSelectBackground({ enabled: true, kind: { type: "blur" } })}
                    class="flex flex-col items-center"
                  >
                    <div class="aspect-video w-full rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center border-2 border-transparent hover:border-blue-500 transition">
                      <span class="text-xs text-vt-text">{t("preJoin.blur")}</span>
                    </div>
                  </button>
                  <button
                    onClick={() => props.onSelectBackground({ enabled: true, kind: { type: "color", value: "#2563eb" } })}
                    class="flex flex-col items-center"
                  >
                    <div class="aspect-video w-full rounded-lg bg-blue-600 flex items-center justify-center border-2 border-transparent hover:border-blue-500 transition">
                      <span class="text-xs text-vt-text">{t("preJoin.blue")}</span>
                    </div>
                  </button>
                </div>
              </div>
            </Show>
          </Show>

        </div>
      </div>

      {/* Device Selection & Join */}
      <div class="shrink-0 px-4 pb-6 pt-2 space-y-3">
        <div class="max-w-md mx-auto space-y-3">

          {/* Microphone Select */}
          <div class="relative w-full">
            <div class="absolute left-3 top-1/2 -translate-y-1/2 text-vt-text-3 z-10 pointer-events-none">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </div>
            <select
              value={props.selectedMic()}
              onChange={(e) => props.onDeviceChange('audio', e.currentTarget.value)}
              class="w-full bg-vt-inset text-vt-text rounded-xl pl-10 pr-10 py-2 sm:py-2.5 text-xs sm:text-sm border border-vt-border-strong outline-none appearance-none cursor-pointer"
            >
              <For each={props.devices().audio}>
                {(device) => <option value={device.deviceId}>{device.label || device.deviceId}</option>}
              </For>
            </select>
            <div class="absolute right-3 top-1/2 -translate-y-1/2 text-vt-text-3 pointer-events-none z-10">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" /></svg>
            </div>
          </div>

          {/* Camera Select */}
          <div class="relative w-full">
            <div class="absolute left-3 top-1/2 -translate-y-1/2 text-vt-text-3 z-10 pointer-events-none">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <select
              value={props.selectedCam()}
              onChange={(e) => props.onDeviceChange('video', e.currentTarget.value)}
              class="w-full bg-vt-inset text-vt-text rounded-xl pl-10 pr-10 py-2 sm:py-2.5 text-xs sm:text-sm border border-vt-border-strong outline-none appearance-none cursor-pointer"
            >
              <For each={props.devices().video}>
                {(device) => <option value={device.deviceId}>{device.label || device.deviceId}</option>}
              </For>
            </select>
            <div class="absolute right-3 top-1/2 -translate-y-1/2 text-vt-text-3 pointer-events-none z-10">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" /></svg>
            </div>
          </div>

          {/* Checkbox and Join Button */}
          <div class="w-full flex flex-col space-y-2">
            <label class="flex items-center space-x-1.5 sm:space-x-2 cursor-pointer group select-none px-0.5 sm:px-1">
              <div class="relative shrink-0">
                <input
                  type="checkbox"
                  checked={props.alwaysShowPreview()}
                  onChange={props.onToggleAlwaysShow}
                  class="peer sr-only"
                />
                <div class="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded border border-vt-border-hover bg-transparent peer-checked:bg-blue-600 peer-checked:border-blue-600 transition flex items-center justify-center">
                  <Show when={props.alwaysShowPreview()}>
                    <svg class="w-2.5 h-2.5 sm:w-3 sm:h-3 text-vt-text" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </Show>
                </div>
              </div>
              <span class="text-xs sm:text-sm text-vt-text-2 group-hover:text-vt-text transition">{t("preJoin.alwaysShowPreview")}</span>
            </label>

            {/* Join Button */}
            <button
              onClick={props.onJoin}
              disabled={props.isConnecting()}
              class="w-full py-2.5 sm:py-3 bg-[#0E71EB] hover:bg-[#0d65d4] disabled:bg-[#0E71EB]/50 text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-lg border-none outline-none"
            >
              {props.isConnecting() ? t("preJoin.connecting") : t("preJoin.start")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
