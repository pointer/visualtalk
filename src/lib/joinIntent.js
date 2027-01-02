import { createSignal } from "solid-js";

/**
 * "Open the Join dialog" intent, for UI that lives outside HomeTab.
 *
 * The Join dialog belongs to HomeTab (it owns the modal and the join hand-off),
 * but the first-run screen lives in MainWindow and its "I have an invitation"
 * button has to land the user *in* that dialog, not on a tab where they must
 * find it. A one-way signal keeps the hand-off explicit: whoever asks sets it,
 * HomeTab consumes it and opens the dialog.
 */
export const [joinDialogRequested, setJoinDialogRequested] = createSignal(false);

export function requestJoinDialog() {
  setJoinDialogRequested(true);
}

export function consumeJoinDialogRequest() {
  setJoinDialogRequested(false);
}
