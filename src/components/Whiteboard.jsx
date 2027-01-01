import { For, Show, createEffect, createSignal, onCleanup, onMount } from "solid-js";
import { useI18n } from "../i18n/I18nProvider";
import { COLOR_PALETTE, makeStrokeId } from "../lib/whiteboard.js";

/**
 * The shared whiteboard overlay.
 *
 * Pure canvas + pointer events: strokes are vector polylines in 0..1 space
 * (see `lib/whiteboard.js`), so the same drawing renders identically on a
 * phone and on a desktop. The transport is `useWhiteboard` — this component
 * only draws and reports.
 *
 * **Drawing is for speakers only**: with `canDraw` false (a view-only webinar
 * attendee, until the organizer lets them speak) the board still *displays*
 * what the speakers drew, but the canvas ignores the pointer and the colour /
 * clear controls are gone.
 *
 * @param {Function} props.strokes accessor, the board as it stands
 * @param {Function} props.color   accessor, the selected pen colour
 * @param {Function} [props.canDraw] accessor: may this user draw?
 * @param {Function} props.onColor (hex) => void
 * @param {Function} props.onStroke (stroke) => void — commit one finished stroke
 * @param {Function} props.onClear () => void
 * @param {Function} props.onClose () => void
 */
export function Whiteboard(props) {
  const { t } = useI18n();
  let canvasRef;
  const [draft, setDraft] = createSignal(null);
  // Mirrors the signal synchronously for the pointer handlers: a signal read
  // inside a burst of pointermove events can lag behind the event stream.
  let isDrawing = false;
  const canDraw = () => (props.canDraw ? !!props.canDraw() : true);

  const paint = (ctx, canvas, stroke) => {
    if (!stroke || !stroke.points || stroke.points.length === 0) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = Math.max(1, stroke.width * (window.devicePixelRatio || 1));
    ctx.beginPath();
    const [first, ...rest] = stroke.points;
    ctx.moveTo(first.x * w, first.y * h);
    if (rest.length === 0) {
      // A tap is a dot: a zero-length path paints nothing, so give it 1px.
      ctx.lineTo(first.x * w + 0.5, first.y * h + 0.5);
    }
    for (const point of rest) ctx.lineTo(point.x * w, point.y * h);
    ctx.stroke();
  };

  const redraw = () => {
    const canvas = canvasRef;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const board = props.strokes() || [];
    for (const stroke of board) paint(ctx, canvas, stroke);
    paint(ctx, canvas, draft());
  };

  createEffect(() => {
    // Track both inputs so either one repaints.
    props.strokes();
    draft();
    redraw();
  });

  onMount(() => {
    redraw();
    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => redraw());
      observer.observe(canvasRef);
    }
    onCleanup(() => observer && observer.disconnect());
  });

  const pointFromEvent = (event) => {
    const rect = canvasRef.getBoundingClientRect();
    const x = (event.clientX - rect.left) / Math.max(1, rect.width);
    const y = (event.clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    };
  };

  const onPointerDown = (event) => {
    if (!canDraw()) return;
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    isDrawing = true;
    try {
      canvasRef.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture is a nicety, not a requirement */
    }
    setDraft({
      id: makeStrokeId(),
      color: props.color(),
      width: 3,
      points: [pointFromEvent(event)],
    });
  };

  const onPointerMove = (event) => {
    if (!isDrawing) return;
    const current = draft();
    if (!current) return;
    const point = pointFromEvent(event);
    const last = current.points[current.points.length - 1];
    // Skip samples that would not visibly move the line; a finger resting on
    // the glass otherwise floods the channel with identical points.
    if (last && Math.abs(last.x - point.x) < 0.003 && Math.abs(last.y - point.y) < 0.003) {
      return;
    }
    setDraft({ ...current, points: [...current.points, point] });
  };

  const finishStroke = (event) => {
    if (!isDrawing) return;
    isDrawing = false;
    try {
      if (event && canvasRef.hasPointerCapture?.(event.pointerId)) {
        canvasRef.releasePointerCapture(event.pointerId);
      }
    } catch {
      /* ignore */
    }
    const finished = draft();
    setDraft(null);
    if (finished && finished.points.length > 0) props.onStroke(finished);
  };

  return (
    <div class="absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-2 sm:p-6">
      <div class="flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-vt-border bg-vt-surface-2 shadow-2xl">
        <div class="flex items-center gap-2 border-b border-vt-border px-3 py-2">
          <h2 class="text-sm font-semibold text-vt-text">{t("whiteboard.title")}</h2>
          {/* Pen and clear belong to speakers only: a view-only attendee can
              open the board and follow what is drawn, nothing else. */}
          <Show when={canDraw()}>
            <div class="ml-2 flex items-center gap-1.5" role="group" aria-label={t("whiteboard.colors")}>
              <For each={COLOR_PALETTE}>
                {(hex) => (
                  <button
                    type="button"
                    onClick={() => props.onColor(hex)}
                    aria-label={`${t("whiteboard.colors")} ${hex}`}
                    aria-pressed={props.color() === hex}
                    class="h-6 w-6 rounded-full border-2 transition"
                    style={{
                      "background-color": hex,
                      "border-color": props.color() === hex ? "var(--vt-accent)" : "transparent",
                    }}
                  />
                )}
              </For>
            </div>
          </Show>
          <div class="ml-auto flex items-center gap-2">
            <Show when={canDraw()}>
              <button
                type="button"
                onClick={() => props.onClear()}
                class="rounded-lg border border-vt-border-strong bg-vt-inset px-2.5 py-1 text-xs text-vt-text-2 transition hover:bg-vt-inset-3"
              >
                {t("whiteboard.clear")}
              </button>
            </Show>
            <button
              type="button"
              onClick={() => props.onClose()}
              title={t("whiteboard.close")}
              class="rounded-lg p-1.5 text-vt-text-3 transition hover:bg-vt-inset hover:text-vt-text"
            >
              <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        <div class="relative flex-1 bg-white">
          <canvas
            ref={canvasRef}
            class={`absolute inset-0 h-full w-full touch-none ${canDraw() ? "cursor-crosshair" : "cursor-default"}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
          />
          <p class="pointer-events-none absolute bottom-2 left-3 text-[11px] text-vt-text-4">
            {canDraw() ? t("whiteboard.hint") : t("whiteboard.viewOnly")}
          </p>
        </div>
      </div>
    </div>
  );
}

