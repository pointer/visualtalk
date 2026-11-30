import { For, Show } from "solid-js";
import { useI18n } from "../i18n/I18nProvider";

/**
 * Persistent "hands raised" strip, rendered directly under the meeting header.
 *
 * A raised hand is a request to speak, and the whole point is that the organizer
 * notices it while they are talking — so this is modelled on `RecordingBanner`:
 * a `shrink-0` strip that is always in view, not something buried behind a panel
 * or a per-tile badge. The organizer gets an inline "let them speak" button per
 * person; everybody else just sees the queue, which is normal meeting etiquette.
 *
 * Hands also survive the presenter's blind spot: `MeetingView` renders a compact
 * count on the floating presenting bar, because screen sharing is exactly when
 * hands go up and the grid is hidden.
 *
 * @param {Array}    props.hands       FIFO queue from `useLiveKitRoom().raisedHands`
 * @param {boolean}  props.isOrganizer show the action buttons
 * @param {Function} [props.busy]      accessor; disables buttons mid-request
 * @param {Function} props.onLetSpeak  (identity) => void
 */
export function RaisedHandsBar(props) {
  const { t } = useI18n();

  return (
    <Show when={props.hands.length > 0}>
      <div
        role="status"
        aria-live="polite"
        class="shrink-0 flex items-center gap-2.5 px-3 sm:px-4 py-2 bg-yellow-950/70 border-b border-yellow-600/40"
      >
        <span class="shrink-0 text-sm" aria-hidden="true">✋</span>
        <span class="shrink-0 text-xs sm:text-sm font-semibold text-yellow-100">
          {t("host.handsRaised", { count: props.hands.length })}
        </span>

        {/* Horizontal scroll keeps a long queue usable in a narrow window
            instead of wrapping the strip into half the meeting. */}
        <div class="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto">
          <For each={props.hands}>
            {(hand) => (
              <span class="shrink-0 flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg bg-[#2a2a2a] border border-gray-700">
                <span class="text-xs text-gray-200 max-w-[9rem] truncate">{hand.name}</span>
                <Show when={props.isOrganizer}>
                  <button
                    onClick={() => props.onLetSpeak(hand.identity)}
                    disabled={props.busy?.()}
                    class="shrink-0 px-2 py-0.5 rounded-md bg-yellow-600/90 hover:bg-yellow-500 disabled:opacity-50 text-[11px] font-medium text-white transition whitespace-nowrap"
                  >
                    {t("host.letThemSpeak")}
                  </button>
                </Show>
              </span>
            )}
          </For>
        </div>
      </div>
    </Show>
  );
}
