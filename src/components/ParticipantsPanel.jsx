import { For, Show, createMemo } from "solid-js";
import { useI18n } from "../i18n/I18nProvider";

/**
 * Participants sidebar: the meeting roster plus the organizer's host controls.
 *
 * Deliberately a sibling of `ChatPanel` rather than a popover — the roster is
 * where an organizer looks for "who is in my meeting, who is muted, who asked to
 * speak", and those are things you scan, not things you hunt for.
 *
 * Two rosters are merged here, and the difference matters:
 *  - `props.participants` is the LiveKit client's list. Everyone has it, it
 *    carries the display names announced on the `vt-display-name` topic, and it
 *    is unfiltered on purpose: `visibleParticipants()` hides blocked people, but
 *    an organizer who blocked someone still has to be able to remove them.
 *  - `props.roster` is the *server's* answer (`ListParticipants`), which only the
 *    organizer can ask for. It is the only source of other people's mute state —
 *    the client roster does not track it — and it is what a mute/remove call acts
 *    on, so it is also what this panel refreshes after every action.
 *
 * Role labels are a display heuristic, never a permission: an identity starting
 * with `guest-` was minted by an invite path (ADR 0004/0006). Authority comes from
 * Rust re-checking the caller's credentials on every command.
 *
 * @param {Function} props.onClose
 * @param {boolean}  props.isOrganizer
 * @param {Array}    props.participants  client-side tiles (includes pseudo entries)
 * @param {Function} [props.roster]      accessor for the server roster
 * @param {Array}    props.hands         raised-hand queue, FIFO
 * @param {string}   props.selfIdentity
 * @param {Function} props.isMuted       accessor for our own mic state
 * @param {Function} [props.busy]
 * @param {string}   [props.error]
 * @param {Function} [props.onMuteAll]
 * @param {Function} [props.onToggleMute]   (identity, muted) => void
 * @param {Function} [props.onLetSpeak]     (identity) => void
 * @param {Function} [props.onAdmit]        (identity) => void — waiting room
 * @param {Function} [props.onRemove]       (identity) => void
 */
export function ParticipantsPanel(props) {
  const { t } = useI18n();

  const serverEntry = (identity) =>
    (props.roster ? props.roster() : []).find((p) => p.identity === identity);

  /**
   * Mic state for a row, as an accessor.
   *
   * Returned as a function, not a value: the organizer's roster is refreshed
   * after every host action, and a plain boolean captured inside the `rows` memo
   * would go stale the moment `props.roster()` changed.
   */
  const mutedState = (isSelf, identity) => {
    if (isSelf) return !!props.isMuted();
    const entry = serverEntry(identity);
    if (!entry) return false;
    const mic = entry.tracks.find((track) => track.kind === "audio" && !track.is_screen);
    // No microphone track at all: they joined muted and never published one, or
    // they cannot publish (a webinar attendee). Either way nobody hears them —
    // showing "unmuted" here is what made an organizer press Mute on somebody
    // who was already silent.
    return mic ? mic.muted : true;
  };

  /**
   * Whether the server says this participant may publish at all.
   *
   * A webinar attendee arrives with `canPublish:false`: "muted" is the wrong
   * word for them and the mute toggle is the wrong action — the organizer has
   * to open the floor (Let them speak), which grants the right.
   */
  const canPublishOnServer = (identity) => {
    const entry = serverEntry(identity);
    if (!entry) return true; // unknown (self, or a roster we could not read)
    return entry.can_publish !== false;
  };

  const rows = createMemo(() =>
    (props.participants || [])
      .filter((p) => !p.isScreen)
      .map((p) => {
        const isSelf = !!p.isLocal;
        const identity = isSelf ? props.selfIdentity : p.id;
        return {
          id: p.id,
          identity,
          name: p.name || identity,
          isSelf,
          // A guest identity is minted by an invite path (ADR 0004/0006);
          // anything else joined with a profile identity of their own.
          isGuest: typeof identity === "string" && identity.startsWith("guest-"),
          handUp: props.hands.some((hand) => hand.identity === identity),
          muted: () => mutedState(isSelf, identity),
          canSpeak: () => canPublishOnServer(identity),
        };
      })
      // Our own row first, then raised hands, then everybody else — the order a
      // host actually scans in.
      .sort((a, b) => {
        if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
        if (a.handUp !== b.handUp) return a.handUp ? -1 : 1;
        return a.name.localeCompare(b.name);
      })
  );

  const handQueue = createMemo(() => props.hands);

  /**
   * Waiting-room guests.
   *
   * Only the *server* roster can show them: a waiting-room token is hidden and
   * has `canSubscribe = false`, so the client-side participant list never
   * contains them at all. `can_subscribe === false` is the marker Rust puts on
   * both waiting-room and pre-admission participants (see
   * `hostcontrols::RoomParticipant`).
   */
  const waitingGuests = createMemo(() =>
    (props.roster ? props.roster() : [])
      .filter((p) => p.identity !== props.selfIdentity && p.can_subscribe === false)
      .map((p) => ({ identity: p.identity, name: p.name || p.identity }))
  );

  const chip = "px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wide border";
  const action =
    "shrink-0 p-1.5 rounded-lg border transition disabled:opacity-50 disabled:cursor-not-allowed";

  /** Mic glyph — open when live, slashed when muted. */
  const MicIcon = (p) => (
    <svg class={p.class} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <Show
        when={!p.muted}
        fallback={
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
          />
        }
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
        />
      </Show>
    </svg>
  );

  return (
    <div class="flex flex-col w-80 h-full bg-vt-surface border-l border-vt-border shrink-0 animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div class="px-4 py-3 border-b border-vt-border flex items-center justify-between">
        <h3 class="text-sm font-semibold text-vt-text">
          {t("host.title")} <span class="text-vt-text-4 font-normal">({rows().length})</span>
        </h3>
        <button
          onClick={props.onClose}
          class="text-vt-text-3 hover:text-vt-text transition p-1 rounded hover:bg-vt-inset"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Organizer-only bulk action. Guests get a read-only roster: knowing who is
          in the meeting is useful, administering it is not theirs. */}
      <Show when={props.isOrganizer}>
        <div class="px-3 py-2 border-b border-vt-border flex items-center gap-2">
          <span class="flex-1 text-[10px] uppercase font-bold tracking-wider text-vt-text-4">
            {t("host.organizerTools")}
          </span>
          <button
            onClick={props.onMuteAll}
            disabled={props.busy?.()}
            class="px-2.5 py-1 rounded-lg bg-vt-inset hover:bg-vt-inset-3 border border-vt-border-strong text-xs text-vt-text-2 transition disabled:opacity-50"
          >
            {t("host.muteAll")}
          </button>
        </div>
      </Show>

      <Show when={props.error}>
        <div
          role="alert"
          class="px-3 py-2 bg-vt-danger-bg border-b border-red-700/40 text-xs text-vt-danger-text leading-snug"
        >
          {props.error}
        </div>
      </Show>

      <div class="flex-1 overflow-y-auto pb-3">
        {/* Waiting room: guests whose token cannot subscribe yet. They are not
            in `rows()` (a hidden participant is invisible to the room) — the
            server roster is the only place they appear. */}
        <Show when={props.isOrganizer && waitingGuests().length > 0}>
          <div class="px-3 pt-3 pb-1 text-[10px] uppercase font-bold tracking-wider text-vt-info-text">
            {t("host.waitingRoom")} ({waitingGuests().length})
          </div>
          <For each={waitingGuests()}>
            {(guest) => (
              <div class="flex items-center gap-2 px-3 py-2 hover:bg-vt-surface-hover">
                <span class="shrink-0 text-sm" aria-hidden="true">🚪</span>
                <span class="flex-1 min-w-0 text-sm text-vt-text truncate">{guest.name}</span>
                <button
                  onClick={() => props.onAdmit?.(guest.identity)}
                  disabled={props.busy?.()}
                  class="shrink-0 px-2 py-1 rounded-lg border border-sky-500/50 bg-sky-600/90 hover:bg-sky-500 text-[11px] font-medium text-vt-text transition disabled:opacity-50"
                >
                  {t("host.admit")}
                </button>
                <button
                  onClick={() => props.onRemove?.(guest.identity, guest.name)}
                  disabled={props.busy?.()}
                  title={t("host.remove")}
                  class={`${action} bg-vt-danger-bg hover:bg-vt-danger-bg border-red-700/50 text-vt-danger-text`}
                >
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            )}
          </For>
        </Show>

        {/* Raised hands: the queue the organizer actually came here for. FIFO, so
            whoever asked first is answered first. */}
        <Show when={handQueue().length > 0}>
          <div class="px-3 pt-3 pb-1 text-[10px] uppercase font-bold tracking-wider text-vt-warn">
            {t("host.raisedHands")} ({handQueue().length})
          </div>
          <For each={handQueue()}>
            {(hand) => (
              <div class="flex items-center gap-2 px-3 py-2 hover:bg-vt-surface-hover">
                <span class="shrink-0 text-sm" aria-hidden="true">✋</span>
                <span class="flex-1 min-w-0 text-sm text-vt-text truncate">{hand.name}</span>
                <Show when={props.isOrganizer}>
                  <button
                    onClick={() => props.onLetSpeak?.(hand.identity)}
                    disabled={props.busy?.()}
                    class="shrink-0 px-2 py-1 rounded-lg border border-yellow-500/50 bg-yellow-600/90 hover:bg-yellow-500 text-[11px] font-medium text-vt-text transition disabled:opacity-50"
                  >
                    {t("host.letThemSpeak")}
                  </button>
                </Show>
              </div>
            )}
          </For>
        </Show>

        <div class="px-3 pt-3 pb-1 text-[10px] uppercase font-bold tracking-wider text-vt-text-4">
          {t("host.everyone")}
        </div>

        <For each={rows()}>
          {(row) => (
            <div class="flex items-center gap-2 px-3 py-2 hover:bg-vt-surface-hover">
              {/* Mic state: ours from the local track, everybody else's from the
                  server roster — the client list does not track remote mute. */}
              <span
                class={`shrink-0 ${row.muted() ? "text-vt-danger" : "text-vt-success"}`}
                title={row.muted() ? t("host.muted") : t("host.unmuted")}
              >
                <MicIcon class="w-4 h-4" muted={row.muted()} />
              </span>

              <div class="flex-1 min-w-0">
                <div class="text-sm text-vt-text flex items-center gap-1.5">
                  <span class="truncate">{row.name}</span>
                  <Show when={row.handUp}>
                    <span class="shrink-0 text-xs" aria-hidden="true">✋</span>
                  </Show>
                </div>
                <div class="flex items-center gap-1 mt-0.5">
                  <Show when={row.isSelf}>
                    <span class={`${chip} bg-blue-600/20 text-vt-accent border-blue-500/30`}>
                      {t("host.you")}
                    </span>
                    <Show when={props.isOrganizer}>
                      <span class={`${chip} bg-emerald-600/20 text-vt-success-text border-emerald-500/30`}>
                        {t("host.organizer")}
                      </span>
                    </Show>
                  </Show>
                  <Show when={!row.isSelf && row.isGuest}>
                    <span class={`${chip} bg-vt-inset-3/40 text-vt-text-3 border-vt-border-hover/40`}>
                      {t("host.guest")}
                    </span>
                  </Show>
                  {/* Cannot publish at all (webinar attendee): say so instead of
                      showing a microphone state the organizer cannot change. */}
                  <Show when={!row.isSelf && !row.canSpeak()}>
                    <span class={`${chip} bg-vt-info-bg text-vt-info-text border-vt-info-border`}>
                      {t("meeting.viewOnly")}
                    </span>
                  </Show>
                </div>
              </div>

              <Show when={props.isOrganizer && !row.isSelf}>
                {/* A participant who cannot publish has no microphone to mute:
                    the action that makes sense is opening the floor, which is
                    what grants the right (and then invites them). */}
                <Show
                  when={row.canSpeak()}
                  fallback={
                    <button
                      onClick={() => props.onLetSpeak?.(row.identity)}
                      disabled={props.busy?.()}
                      title={t("host.letThemSpeak")}
                      class="shrink-0 px-2 py-1 rounded-lg border border-vt-info-border bg-vt-info-bg hover:bg-vt-info-bg/80 text-[11px] font-medium text-vt-info-text transition disabled:opacity-50"
                    >
                      {t("host.letThemSpeak")}
                    </button>
                  }
                >
                  <button
                    onClick={() => props.onToggleMute?.(row.identity, !row.muted())}
                    disabled={props.busy?.()}
                    title={row.muted() ? t("host.unmute") : t("host.mute")}
                    class={`${action} bg-vt-inset hover:bg-vt-inset-3 border-vt-border-strong text-vt-text-2`}
                  >
                    <MicIcon class="w-3.5 h-3.5" muted={row.muted()} />
                  </button>
                </Show>
                <button
                  onClick={() => props.onRemove?.(row.identity, row.name)}
                  disabled={props.busy?.()}
                  title={t("host.remove")}
                  class={`${action} bg-vt-danger-bg hover:bg-vt-danger-bg border-red-700/50 text-vt-danger-text`}
                >
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </Show>
            </div>
          )}
        </For>

        <Show when={rows().length === 0}>
          <p class="px-3 py-4 text-xs text-vt-text-4">{t("host.noParticipants")}</p>
        </Show>
      </div>
    </div>
  );
}
