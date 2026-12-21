import { createSignal } from "solid-js";
// Typed pass-through to @tauri-apps/api/core: identical at runtime, but the
// editor now knows `get_background` resolves to a BackgroundSettings.
import { invoke } from "./ipc";
import { sameBackground } from "./backgroundPreview";

/**
 * Background-effect selection and persistence for the pre-join picker.
 *
 * This hook owns state, not painting: `PreJoinScreen` applies
 * `applyPreviewEffect()` from `./backgroundPreview` reactively, because only
 * that component knows which surface is actually on screen (on macOS and iOS a
 * `<canvas>` mirror stands in for the never-composited `<video>`).
 *
 * The previous version styled the `<video>` itself, and only after
 * `set_background` resolved — so on WKWebView the effect landed on an
 * `opacity: 0` element and any IPC hiccup left the picker looking dead.
 */
export function useBackgroundEffects() {
  const [background, setBackground] = createSignal({
    enabled: false,
    kind: { type: "none" },
  });
  const [backgroundsOpen, setBackgroundsOpen] = createSignal(false);

  // ---- Load the saved selection from Rust (in-memory, so "none" on launch) ----
  const loadSavedBackground = async () => {
    try {
      const saved = await invoke("get_background");
      setBackground((current) => (sameBackground(current, saved) ? current : saved));
    } catch (error) {
      console.error("Could not load background settings:", error);
    }
  };

  // ---- Toggle the background selection panel ----
  const toggleBackgroundsPanel = () => {
    setBackgroundsOpen((prev) => !prev);
  };

  // ---- Select a background: preview at once, then persist ----
  const selectBackground = async (next) => {
    // The preview is a function of this signal, so the choice shows
    // immediately; Rust echoes the stored value back and stays authoritative.
    setBackground((current) => (sameBackground(current, next) ? current : next));
    setBackgroundsOpen(false);
    try {
      const saved = await invoke("set_background", { settings: next });
      // Only churn the signal when the answer actually differs: every change
      // re-runs the preview effects, and a restart of the renderer is not free.
      setBackground((current) => (sameBackground(current, saved) ? current : saved));
    } catch (error) {
      console.error("Could not set background:", error);
    }
  };

  return {
    background,
    backgroundsOpen,
    loadSavedBackground,
    toggleBackgroundsPanel,
    selectBackground,
  };
}
