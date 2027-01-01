import { createEffect, createSignal, onCleanup, Show } from 'solid-js';
import { invoke } from '@tauri-apps/api/core';
import { useI18n } from '../i18n/I18nProvider';
import { normalizeDisplayName } from '../lib/participantNames';
import { consumePendingInviteLink } from '../lib/deepLink';

/**
 * Join Meeting dialog — a single form: the invite link, the room it decodes
 * to, and the guest's display name. The link is parsed in the background
 * (debounced) so the room code is on screen before anything connects; the
 * connection itself still only starts from the Join button (ADR 0007).
 */
export default function JoinMeetingModal(props) {
    const { onClose, onJoinSuccess } = props;
    const { t } = useI18n();
    const [inviteLink, setInviteLink] = createSignal(props.initialLink || '');
    const [parsedData, setParsedData] = createSignal(null);
    // The link `parsedData` was decoded from; any other value means stale.
    const [parsedLink, setParsedLink] = createSignal('');
    const [guestName, setGuestName] = createSignal('');
    const [loading, setLoading] = createSignal(false);
    const [parsing, setParsing] = createSignal(false);
    const [linkError, setLinkError] = createSignal('');
    const [error, setError] = createSignal('');

    /** Decode the invite link through Rust; null when it is not a valid invite. */
    const parseLink = async (link) => {
        setParsing(true);
        setLinkError('');
        try {
            // Call Rust to safely parse the visualtalk:// URL
            const data = await invoke('parse_invite_link', { inviteLink: link });
            // A newer edit may have landed while Rust was working.
            if (inviteLink().trim() === link) {
                setParsedData(data);
                setParsedLink(link);
            }
            return data;
        } catch (err) {
            if (inviteLink().trim() === link) {
                setParsedData(null);
                setParsedLink('');
                setLinkError(err.toString().replace('Error: ', ''));
            }
            return null;
        } finally {
            setParsing(false);
        }
    };

    // Debounced background parse: the room box appears as soon as a pasted
    // link settles, without one Rust round trip per keystroke.
    let parseTimer = null;
    const scheduleParse = (link) => {
        if (parseTimer) clearTimeout(parseTimer);
        setParsedData(null);
        setParsedLink('');
        setLinkError('');
        if (!link) return;
        parseTimer = setTimeout(() => {
            parseTimer = null;
            parseLink(link);
        }, 500);
    };
    onCleanup(() => {
        if (parseTimer) clearTimeout(parseTimer);
    });

    const handleLinkInput = (value) => {
        setInviteLink(value);
        setError('');
        scheduleParse(value.trim());
    };

    const linkUpToDate = () => !!parsedData() && parsedLink() === inviteLink().trim();

    // A link that arrived from the OS — clicked in a mail app, browser or chat —
    // is parsed straight away, and again if another one arrives while this dialog
    // is open. Parsing only decodes the room and the credential: the guest still
    // sees the room code and types a name before anything connects, which is the
    // one defence against another app registering our scheme (ADR 0007).
    let autoParsedLink = '';
    createEffect(() => {
        const link = props.initialLink;
        if (!link || link === autoParsedLink) return;
        autoParsedLink = link;
        consumePendingInviteLink();
        setInviteLink(link);
        if (parseTimer) clearTimeout(parseTimer);
        parseLink(link.trim());
    });

    // Final Join Action: decode the link when needed, redeem issuer-backed
    // invites, then hand the credentials to the window spawner.
    const handleFinalJoin = async () => {
        const link = inviteLink().trim();
        if (!link) {
            setError(t("joinMeeting.enterLink"));
            return;
        }
        if (!guestName().trim()) {
            setError(t("joinMeeting.enterName"));
            return;
        }
        const displayName = normalizeDisplayName(guestName());
        if (!displayName) {
            setError(t("joinMeeting.invalidName"));
            return;
        }

        setLoading(true);
        setError('');
        try {
            // Reuse the background parse when it matches what is on screen;
            // decode now when the link changed since the last parse.
            let data = linkUpToDate() ? parsedData() : null;
            if (!data) data = await parseLink(link);
            if (!data) {
                setError(linkError() || t("joinMeeting.legacyInvite"));
                return;
            }

            let token = data.token;
            let identity = data.identity;

            if (!token || !identity) {
                // Issuer-backed invite (ADR 0006): redeem the capability now so
                // this guest receives their own identity instead of sharing the
                // link's — that sharing is what makes LiveKit disconnect the
                // earlier guest (DUPLICATE_IDENTITY). The chosen display name
                // travels with the request and is written into the token.
                if (!data.issuer_url || !data.invite_capability) {
                    setError(t("joinMeeting.legacyInvite"));
                    return;
                }
                const issued = await invoke('exchange_invite_for_token', {
                    issuerUrl: data.issuer_url,
                    inviteCapability: data.invite_capability,
                    displayName,
                });
                token = issued.token;
                identity = issued.identity;
            }

            // The token's identity is immutable; the chosen name is a separate
            // display label shared after connecting.
            await onJoinSuccess({
                url: data.url,
                token,
                room: data.room,
                identity,
                displayName,
            });
            onClose();
        } catch (err) {
            setError(err.toString().replace('Error: ', ''));
        } finally {
            setLoading(false);
        }
    };

    return (
        // z-[100] (same as Modal.jsx) so the dialog + footer stay above the
        // mobile bottom tab bar (z-50), which otherwise covers the buttons.
        <div class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
            <div class="bg-vt-surface-2 w-full max-w-md rounded-2xl border border-vt-border shadow-2xl overflow-hidden flex flex-col">

                {/* Header */}
                <div class="flex justify-between items-center p-5 border-b border-vt-border">
                    <h2 class="text-xl font-bold text-vt-text">{t("joinMeeting.title")}</h2>
                    <button onClick={onClose} class="text-vt-text-3 hover:text-vt-text transition-colors">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                {/* Body — one form: invite link, decoded room, display name */}
                <div class="p-6 flex flex-col gap-4">
                    <div class="flex flex-col gap-2">
                        <label class="text-sm text-vt-text-3 font-medium">{t("joinMeeting.pasteInvite")}</label>
                        <textarea
                            value={inviteLink()}
                            onInput={(e) => handleLinkInput(e.currentTarget.value)}
                            class="w-full h-20 bg-vt-well border border-vt-border rounded-xl p-3 text-sm text-vt-text-2 font-mono outline-none focus:border-blue-500 transition-colors resize-none"
                            placeholder="visualtalk://join?room=..."
                            autofocus
                        />
                        <Show when={parsing()}>
                            <p class="text-xs text-vt-text-4">{t("joinMeeting.validating")}</p>
                        </Show>
                        <Show when={linkError()}>
                            <p class="text-xs text-vt-danger bg-red-500/10 p-2 rounded-lg">{linkError()}</p>
                        </Show>
                    </div>

                    {/* The decoded room, visible before anything connects. */}
                    <Show when={linkUpToDate()}>
                        <div class="bg-vt-well p-4 rounded-xl border border-vt-border flex flex-col gap-1">
                            <span class="text-xs text-vt-text-4 uppercase tracking-wider font-semibold">{t("joinMeeting.room")}</span>
                            <span class="text-vt-text font-mono text-lg">{parsedData()?.room}</span>
                            <Show when={parsedData()?.issuer_url}>
                                <span class="text-xs text-vt-text-4">{t("joinMeeting.sharedInviteNote")}</span>
                            </Show>
                        </div>
                    </Show>

                    <div class="flex flex-col gap-2">
                        <label class="text-sm text-vt-text-3 font-medium">{t("joinMeeting.displayName")}</label>
                        <input
                            type="text"
                            value={guestName()}
                            onInput={(e) => { setGuestName(e.currentTarget.value); setError(''); }}
                            maxlength="80"
                            class="bg-vt-well border border-vt-border rounded-xl p-3 text-vt-text outline-none focus:border-blue-500 transition-colors"
                            placeholder="e.g. Jane Doe"
                            onKeyDown={(e) => e.key === 'Enter' && handleFinalJoin()}
                        />
                    </div>

                    <Show when={error()}>
                        <p class="text-xs text-vt-danger bg-red-500/10 p-2 rounded-lg">{error()}</p>
                    </Show>
                </div>

                {/* Footer */}
                <div class="p-5 border-t border-vt-border flex justify-end gap-3 bg-vt-surface-2">
                    <button onClick={onClose} class="px-5 py-2.5 rounded-xl text-vt-text-2 hover:bg-vt-inset transition-colors font-medium">
                        {t("common.cancel")}
                    </button>
                    <button
                        onClick={handleFinalJoin}
                        disabled={loading() || parsing() || !inviteLink().trim() || !guestName().trim()}
                        class="px-6 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold transition-all active:scale-95"
                    >
                        {loading() ? t("joinMeeting.connecting") : t("joinMeeting.joinNow")}
                    </button>
                </div>

            </div>
        </div>
    );
}