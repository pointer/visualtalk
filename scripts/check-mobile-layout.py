#!/usr/bin/env python3
"""Prove the mobile meeting shell fits its webview: the bottom bar must not be clipped.

Why this exists
---------------
2026-12-23, Android (Moto G67 and an older 3-button-nav phone): the meeting
toolbar rendered with its labels cut off behind the system navigation bar, and
the labels themselves truncated to "Mus…" / "Participa…". Two independent causes:

1. The safe-area insets were padding on `html, body` while `MeetingView` and
   `MainWindow` sized themselves with `h-screen` (100vh). A 100vh child inside a
   body whose content box is `100dvh` minus the insets is taller than that box,
   and `overflow: hidden` CLIPS the overflow instead of insetting it — so the
   footer's last rows vanished. Fixed by moving the insets to `#root` and making
   both window roots `h-full`.
2. `MeetingToolbar` hardcoded `grid-cols-8` / `grid-cols-9` while a Community
   mobile toolbar renders 6 buttons (no screen share, no Record/Stream), so the
   cells were squeezed into the first 6 of 8 columns. Fixed by counting the
   buttons that actually render.

This script renders the same markup and classes in headless Chrome at phone
geometry and measures the result, so a future CSS/Tailwind change cannot
silently reintroduce either failure.

Why a browser instead of a unit test
------------------------------------
`pnpm test` runs in jsdom, which has no layout engine: it can prove nothing about
boxes or clipping. Desktop Chrome reports `env(safe-area-inset-*)` as 0, so the
system-bar insets are written out as literal numbers here (64px status bar, 48px
navigation bar) — the assertions are about the shell arithmetic, not about one
particular phone.

What it checks
--------------
* `meeting`   — 370x768 with system-bar insets: the footer is fully inside the
  viewport, labels sit above the navigation bar, the 6 cells fill the bar, the
  bar is a floating translucent pill (inset from the screen edges, above the
  navigation bar, `backdrop-filter: blur()`, translucent background), the
  stage backdrop still runs behind it, AND the **last row of tiles ends above
  the pill** — the bar must not hide any video (reported 2027-01-01: it covered
  half of the bottom tile on iPhone and Android in a 3-person call).
* `dashboard` — same geometry: the floating mobile tab pill does not overflow
  and is inset/blurred the same way.
* `desktop`   — 1280x700: the 7-button Community bar fills its pill, and its
  tiles clear the bar too (the reserved height grows from `sm` up).
* `--before`  — renders the pre-fix rules and asserts they DO overflow, so the
  reproducer cannot rot into a passing no-op.

The floating-pill assertions exist because the bars were made to look like the
YouTube / WhatsApp mobile ones (2026-12-28): the surface moved from an opaque
`bg-[#1c1c1c]` full-bleed band to `.vt-floating-bar` in `src/App.css`. Dropping
either `-webkit-backdrop-filter` (needed by the iOS 15 WKWebView target) or the
edge inset would silently undo that, and neither shows up in jsdom.

The markup below mirrors `src/MeetingView.jsx`, `src/components/MeetingToolbar.jsx`,
`src/MainWindow.jsx` and `src/App.css`. A drift guard re-reads those sources and
fails loudly (exit 4) when the classes it mirrors are gone: fix the mirror, do
not delete the guard.

Usage
-----
    pnpm build && python3 scripts/check-mobile-layout.py
    python3 scripts/check-mobile-layout.py --before        # show the old failure
    python3 scripts/check-mobile-layout.py --json          # machine-readable
    python3 scripts/check-mobile-layout.py --keep          # keep the temp pages
    python3 scripts/check-mobile-layout.py --chrome /path/to/chrome

Exit codes: 0 passing, 1 regression, 2 no Chrome found, 3 no `dist/` build,
4 the markup mirror is stale.
"""

# `str | None` annotations must not break on macOS's stock Python 3.9.
from __future__ import annotations

import argparse
import html
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]

# Status bar / navigation bar heights used for the phone cases. Real devices
# range from roughly 24px to 60px per bar; these are the values from the report.
INSET_TOP = 64
INSET_BOTTOM = 48

CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "google-chrome",
    "chromium",
    "chromium-browser",
]

# Community mobile: mute, camera, raise hand, chat, people, leave.
MOBILE_LABELS = ["Mute", "Stop Video", "Raise Hand", "Chat", "People", "Leave"]
# Community desktop adds screen share, so 7 cells (grid-cols-7).
DESKTOP_LABELS = ["Mute", "Stop Video", "Share", "Raise Hand", "Chat", "People", "Leave"]

# Mirrored from the components; see check_mirror().
# Meeting footer: out of flow and transparent, so the bar floats OVER the video
# (the stage runs behind it). The visible surface is TOOLBAR_CLASS.
FOOTER_CLASS = (
    "absolute inset-x-0 bottom-0 w-full px-3 "
    "pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:px-4 "
    "sm:pb-[calc(1rem+env(safe-area-inset-bottom))] z-10"
)
TOOLBAR_CLASS = (
    "vt-floating-bar max-w-lg mx-auto grid {cols} gap-x-0.5 justify-items-center "
    "items-start rounded-[28px] px-1 py-2 leading-tight sm:px-3 sm:py-2.5"
)
# The pre-2026-12-28 opaque band, kept for the --before reproducer.
LEGACY_FOOTER_CLASS = (
    "border-t border-[#2a2a2a] bg-[#1c1c1c] shrink-0 w-full px-1 pt-3 "
    "pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:pt-4 "
    "sm:pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl z-10"
)
LEGACY_TOOLBAR_CLASS = "max-w-lg mx-auto grid {cols} gap-x-0.5 justify-items-center items-start"

MEASURE = """
<script>
  const vh = window.innerHeight, vw = window.innerWidth;
  const rect = (el) => el.getBoundingClientRect();
  const bottom = (el) => Math.round(el.getBoundingClientRect().bottom);
  const out = {};
  const footer = document.querySelector("footer");
  // The floating pill: the toolbar root in the meeting shell, the inner div of
  // the tab-bar wrapper on the dashboard.
  const pill = footer
    ? footer.querySelector(":scope > div")
    : document.querySelector(".tabbar > div");
  if (pill) {
    const pr = rect(pill);
    const cs = getComputedStyle(pill);
    out.pill_left_gap = Math.round(pr.left);
    out.pill_right_gap = Math.round(vw - pr.right);
    out.pill_bottom_gap = Math.round(vh - pr.bottom);
    out.pill_radius = Math.min(999, Math.round(parseFloat(cs.borderTopLeftRadius)));
    out.pill_blur = cs.backdropFilter || cs.webkitBackdropFilter || "none";
    const bg = cs.backgroundColor || "";
    const parts = bg
      .slice(bg.indexOf("(") + 1, bg.lastIndexOf(")"))
      .split(",")
      .map((n) => parseFloat(n));
    out.pill_bg_alpha = parts.length === 4 ? parts[3] : 1;
  }
  if (footer && pill) {
    const labels = [...document.querySelectorAll("footer .lbl")];
    const buttons = [...document.querySelectorAll("footer button")];
    const pr = rect(pill);
    const main = document.querySelector("main");
    // The stage backdrop still runs behind the bar (the pill floats over the
    // stage, not over a band of page background).
    if (main) out.stage_behind_pill = Math.round(rect(main).bottom) >= Math.round(pr.bottom);
    // The tiles, however, must NOT: the grid reserves the bar's footprint so no
    // video is hidden behind it. A tile that ends below the pill's top edge is
    // being covered (the reported bug: half of the bottom tile).
    const tiles = [...document.querySelectorAll("main .grid > div")];
    if (tiles.length) {
      out.tiles_bottom_max = Math.max(...tiles.map(bottom));
      out.tile_bottom_clears_pill = out.tiles_bottom_max <= Math.round(pr.top);
      out.tile_gap_to_pill = Math.round(pr.top) - out.tiles_bottom_max;
    }
    // And the tile name chip must still be readable — i.e. above the bar.
    const chip = document.querySelector(".tilechip");
    if (chip) out.tile_label_clears_pill = Math.round(rect(chip).bottom) <= Math.round(pr.top);
    out.pill_top = Math.round(pr.top);
    out.tile_label_bottom = chip ? Math.round(rect(chip).bottom) : null;
    out.footer_overflow_px = Math.round(rect(footer).bottom - vh);
    out.labels_bottom_max = Math.max(...labels.map(bottom));
    out.labels_clipped = labels.some((el) => rect(el).bottom > vh);
    out.labels_truncated = labels.filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => el.textContent);
    out.toolbar_columns =
      getComputedStyle(pill).gridTemplateColumns.split(" ").length;
    out.cells_inside_pill = buttons.every((el) => {
      const b = rect(el);
      return b.left >= pr.left - 1 && b.right <= pr.right + 1;
    });
    out.cell_width = Math.round(rect(buttons[0]).width);
    out.first_cell_left = Math.round(rect(buttons[0]).left);
    out.right_gap_px = Math.round(vw - rect(buttons[buttons.length - 1]).right);
  }
  const tabbar = document.querySelector(".tabbar");
  if (tabbar) {
    const labels = [...document.querySelectorAll(".tabbar .tlabel")];
    out.tabbar_overflow_px = Math.round(rect(tabbar).bottom - vh);
    out.tabbar_label_bottom = Math.max(...labels.map(bottom));
  }
  out.viewport = { w: vw, h: vh };
  window.parent.postMessage({ vt: document.documentElement.dataset.case, out }, "*");
</script>
"""


def toolbar_buttons(labels):
    """One cell per label, mirroring MeetingToolbar's button markup."""
    cells = []
    for label in labels:
        cells.append(
            '<button class="flex flex-col items-center w-full !bg-transparent group '
            'border-none outline-none shadow-none p-0 select-none">'
            '<div class="w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] '
            'bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover flex items-center '
            'justify-center mb-1 shadow-md"></div>'
            f'<span class="lbl text-[9px] sm:text-[10px] font-medium tracking-wide truncate '
            f'w-full text-center text-vt-text-3">{label}</span>'
            "</button>"
        )
    return "\n        ".join(cells)


def meeting_page(
    name,
    css_url,
    *,
    grid_class,
    labels,
    footer_style,
    shell_style,
    extra_css,
    footer_class=None,
    toolbar_class=None,
    tile_grid_class="grid-cols-1",
    tiles=2,
):
    """The in-meeting shell: header, tiles, footer toolbar."""
    footer_class = footer_class or FOOTER_CLASS
    toolbar_class = toolbar_class or TOOLBAR_CLASS
    tile_markup = []
    for index in range(tiles):
        chip = (
            '<div class="tilechip vt-tile-chip absolute left-2 bg-slate-900/85 px-2.5 py-0.5 '
            'rounded-md text-[11px] text-slate-200">Joe</div>'
            if index == tiles - 1
            else ""
        )
        tile_markup.append(
            '<div class="relative bg-slate-900 rounded-xl overflow-hidden border border-slate-800 '
            f'aspect-video w-full h-full">{chip}</div>'
        )
    tiles_html = "\n            ".join(tile_markup)
    return f"""<!doctype html>
<html lang="en" data-case="{name}">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<link rel="stylesheet" href="{css_url}">
<style>
{extra_css}
  footer {{ {footer_style} }}
</style></head>
<body>
  <div id="root">
    <div class="flex flex-col {shell_style} w-full bg-vt-surface text-vt-text select-none overflow-hidden relative">
      <header class="px-3 sm:px-4 py-2 sm:py-4 border-b border-vt-border flex justify-between items-center bg-vt-surface/80 shrink-0">
        <h1 class="text-base sm:text-lg font-semibold tracking-wide">VisualTalk Meeting</h1>
        <div class="text-xs sm:text-sm text-vt-text-3">#room-3302</div>
        <span class="text-sm text-vt-text-3">Joined as: Joe</span>
      </header>
      <main class="flex-1 overflow-hidden">
        <div class="vt-meeting-stage w-full h-full bg-vt-stage px-3 pt-3 pb-[var(--vt-bar-lift)] flex flex-col overflow-hidden relative">
          <div class="grid gap-3 w-full h-full {tile_grid_class}">
            {tiles_html}
          </div>
        </div>
      </main>
      <footer class="{footer_class}">
        <div class="{toolbar_class.format(cols=grid_class)}">
        {toolbar_buttons(labels)}
        </div>
      </footer>
    </div>
  </div>
{MEASURE}
</body>
</html>
"""


def dashboard_page(name, css_url, extra_css):
    """MainWindow's mobile shell: scrollable main + floating bottom tab pill."""
    tab = (
        '<button class="flex flex-1 flex-col items-center justify-center gap-0.5 '
        'px-3 py-1.5 rounded-full text-vt-text-3">'
        '<svg class="w-5 h-5"></svg>'
        '<span class="tlabel text-[10px] font-medium leading-none">{}</span></button>'
    )
    tabs = "".join(tab.format(l) for l in ("Home", "Meetings", "Settings"))
    return f"""<!doctype html>
<html lang="en" data-case="{name}">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<link rel="stylesheet" href="{css_url}">
<style>
{extra_css}
  /* the app's pb-[calc(0.75rem+env(...))] / pb-[calc(6rem+env(...))] written out */
  .tabbar {{ padding-bottom: calc(0.75rem + {INSET_BOTTOM}px); }}
  .scroll {{ padding-bottom: calc(6rem + {INSET_BOTTOM}px); }}
</style></head>
<body>
  <div id="root">
    <div class="flex h-full bg-vt-bg text-vt-text select-none overflow-hidden">
      <main class="scroll flex-1 flex flex-col overflow-y-auto bg-vt-bg">
        <div style="height:2000px" class="shrink-0">tall content</div>
      </main>
      <div class="tabbar md:hidden fixed inset-x-0 bottom-0 z-50 px-4 pointer-events-none">
        <div class="vt-floating-bar pointer-events-auto mx-auto max-w-sm flex justify-around items-center gap-1 rounded-full p-1.5">
        {tabs}
        </div>
      </div>
    </div>
  </div>
{MEASURE}
</body>
</html>
"""


def wrapper_page(cases):
    """One page holding every case in an iframe; collects the postMessage results."""
    frames = "\n".join(
        f'<iframe src="{c["file"]}" width="{c["w"]}" height="{c["h"]}" style="border:0"></iframe>'
        for c in cases
    )
    keys = ", ".join(f'"{c["name"]}"' for c in cases)
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><title>mobile layout</title>
<style>body{{margin:0;background:#222}}</style></head><body>
{frames}
<pre id="out">waiting</pre>
<script>
  const want = [{keys}];
  const got = {{}};
  window.addEventListener("message", (e) => {{
    if (!e.data || !e.data.vt) return;
    got[e.data.vt] = e.data.out;
    if (want.every((k) => got[k])) {{
      document.getElementById("out").textContent = JSON.stringify(got);
    }}
  }});
</script>
</body></html>
"""


def find_chrome(explicit):
    if explicit:
        path = pathlib.Path(explicit)
        if path.exists():
            return str(path)
        found = shutil.which(explicit)
        if found:
            return found
        return None
    for candidate in CHROME_CANDIDATES:
        if pathlib.Path(candidate).exists():
            return candidate
        found = shutil.which(candidate)
        if found:
            return found
    return None


def find_css():
    assets = sorted((ROOT / "dist" / "assets").glob("index-*.css"))
    if not assets:
        return None
    return max(assets, key=lambda p: p.stat().st_mtime)


def build_cases(css_url, include_before):
    """Every case, with the invariants it has to satisfy."""
    # The bundle already puts padding-top: env(...) on #root; a literal 64px
    # stands in for it, because desktop Chrome always reports env() as 0.
    after_insets = (
        f"  #root {{ padding-top: {INSET_TOP}px; }}\n"
        # env() is 0 in desktop Chrome, so the system-bar inset is written out
        # for the things that read it: the bar's own padding, and the height the
        # tile grid reserves for the bar (`--vt-bar-lift`, App.css) — the stage's
        # bottom padding — so no video sits behind the pill.
        f"  .vt-meeting-stage {{ --vt-bar-lift: calc(6rem + {INSET_BOTTOM}px); }}\n"
    )
    # The pre-fix rules: insets as body padding, 100vh child, pb-[4rem].
    before_insets = (
        f"  html, body {{ height: 100vh; box-sizing: border-box;"
        f" padding-top: {INSET_TOP}px; padding-bottom: {INSET_BOTTOM}px; }}\n"
        "  .pre-shell { height: 100vh; }\n"
    )
    after_footer = f"padding-bottom: calc(0.5rem + {INSET_BOTTOM}px);"
    before_footer = "padding-bottom: 4rem;"
    phone_h = 768

    cases = [
        {
            "name": "meeting",
            "file": "meeting.html",
            "w": 370,
            "h": phone_h,
            "html": meeting_page(
                "meeting", css_url,
                grid_class="grid-cols-6",
                labels=MOBILE_LABELS,
                footer_style=after_footer,
                shell_style="h-full",
                extra_css=after_insets,
            ),
            "expect": [
                ("footer_overflow_px", "eq", 0, "footer inside the viewport"),
                ("labels_clipped", "is", False, "labels not cut by the viewport"),
                ("labels_bottom_max", "le", phone_h - INSET_BOTTOM, "labels above the nav bar"),
                ("toolbar_columns", "eq", 6, "one column per rendered button"),
                ("cells_inside_pill", "is", True, "every cell inside the floating bar"),
                # The floating translucent pill (2026-12-28): inset from the
                # screen edges, lifted clear of the navigation bar, blurred and
                # translucent rather than an opaque full-bleed band.
                ("pill_left_gap", "ge", 8, "bar inset from the left edge"),
                ("pill_right_gap", "ge", 8, "bar inset from the right edge"),
                ("pill_bottom_gap", "ge", INSET_BOTTOM + 8, "bar floats above the nav bar"),
                ("pill_radius", "ge", 20, "bar is a rounded pill"),
                ("pill_blur", "contains", "blur", "bar blurs what is behind it"),
                ("pill_bg_alpha", "lt", 1, "bar background is translucent"),
                # The stage backdrop still runs behind the bar, but the tiles
                # stop above it: the bar must not hide any video (2027-01-01).
                ("stage_behind_pill", "is", True, "stage runs behind the floating bar"),
                ("tile_bottom_clears_pill", "is", True, "tiles end above the bar"),
                ("tile_gap_to_pill", "ge", 8, "gap between the tiles and the bar"),
                ("tile_label_clears_pill", "is", True, "tile name chip above the bar"),
            ],
        },
        {
            # The layout from the 2027-01-01 report: three people on a phone =
            # two columns, two rows, and the bar sat on top of the last row.
            "name": "meeting3",
            "file": "meeting3.html",
            "w": 370,
            "h": phone_h,
            "html": meeting_page(
                "meeting3", css_url,
                grid_class="grid-cols-6",
                labels=MOBILE_LABELS,
                footer_style=after_footer,
                shell_style="h-full",
                extra_css=after_insets,
                tile_grid_class="grid-cols-2",
                tiles=3,
            ),
            "expect": [
                ("footer_overflow_px", "eq", 0, "footer inside the viewport"),
                ("labels_clipped", "is", False, "labels not cut by the viewport"),
                ("stage_behind_pill", "is", True, "stage runs behind the floating bar"),
                ("tile_bottom_clears_pill", "is", True, "3-tile grid ends above the bar"),
                ("tile_gap_to_pill", "ge", 8, "gap between the last row and the bar"),
                ("tile_label_clears_pill", "is", True, "last row's name chip above the bar"),
            ],
        },
        {
            "name": "dashboard",
            "file": "dashboard.html",
            "w": 370,
            "h": phone_h,
            "html": dashboard_page("dashboard", css_url, after_insets),
            "expect": [
                ("tabbar_overflow_px", "eq", 0, "tab bar inside the viewport"),
                ("tabbar_label_bottom", "le", phone_h - INSET_BOTTOM, "tab labels above the nav bar"),
                ("pill_left_gap", "ge", 8, "tab pill inset from the left edge"),
                ("pill_right_gap", "ge", 8, "tab pill inset from the right edge"),
                ("pill_bottom_gap", "ge", INSET_BOTTOM + 8, "tab pill floats above the nav bar"),
                ("pill_radius", "ge", 20, "tab pill is rounded"),
                ("pill_blur", "contains", "blur", "tab pill blurs what is behind it"),
                ("pill_bg_alpha", "lt", 1, "tab pill background is translucent"),
            ],
        },
        {
            "name": "desktop",
            "file": "desktop.html",
            "w": 1280,
            "h": 700,
            "html": meeting_page(
                "desktop", css_url,
                grid_class="grid-cols-7",
                labels=DESKTOP_LABELS,
                footer_style="padding: 1rem 0;",
                shell_style="h-full",
                extra_css="",
            ),
            "expect": [
                ("footer_overflow_px", "eq", 0, "footer inside the viewport"),
                ("toolbar_columns", "eq", 7, "7 Community desktop buttons"),
                ("labels_clipped", "is", False, "labels not cut by the viewport"),
                ("pill_left_gap", "ge", 8, "desktop bar floats inside the window"),
                ("pill_blur", "contains", "blur", "desktop bar blurs what is behind it"),
                ("stage_behind_pill", "is", True, "stage runs behind the desktop bar"),
                ("tile_bottom_clears_pill", "is", True, "desktop tiles end above the bar"),
                ("tile_gap_to_pill", "ge", 8, "desktop gap between tiles and bar"),
                ("tile_label_clears_pill", "is", True, "desktop tile name chip above the bar"),
            ],
        },
    ]
    if include_before:
        cases.append({
            "name": "before",
            "file": "before.html",
            "w": 370,
            "h": phone_h,
            "html": meeting_page(
                "before", css_url,
                grid_class="grid-cols-8",  # the old fixed 8-column grid
                labels=MOBILE_LABELS,
                footer_style=before_footer,
                shell_style="pre-shell",
                extra_css=before_insets,
                footer_class=LEGACY_FOOTER_CLASS,
                toolbar_class=LEGACY_TOOLBAR_CLASS,
            ),
            # The reproducer must keep reproducing, or it proves nothing.
            "expect": [
                ("footer_overflow_px", "gt", 0, "pre-fix footer clipped (reproduces the bug)"),
                ("labels_clipped", "is", True, "pre-fix labels cut off"),
            ],
        })
    return cases


def verdict(value, kind, target):
    if kind == "eq":
        return value == target
    if kind == "le":
        return value <= target
    if kind == "ge":
        return value >= target
    if kind == "lt":
        return value < target
    if kind == "gt":
        return value > target
    if kind == "is":
        return value is target
    if kind == "contains":
        return isinstance(value, str) and target in value
    raise ValueError(f"unknown expectation kind {kind}")


def check_mirror():
    """Fail when the app's classes moved and this harness would test a fossil."""
    sources = {
        "src/App.css": [
            r"#root\s*\{[^}]*padding-top:\s*env\(safe-area-inset-top\)",
            # the floating-bar surface, incl. the -webkit- prefix iOS 15 needs
            r"\.vt-floating-bar\s*\{[^}]*-webkit-backdrop-filter:\s*blur\(",
            r"\.vt-floating-bar\s*\{[^}]*backdrop-filter:\s*blur\(",
            # the pill is theme-aware since 2027-01-01 (var → light/dark pair)
            r"\.vt-floating-bar\s*\{[^}]*background-color:\s*var\(--vt-bar-bg\)",
            # the theme system itself: light palette, dark override, Tailwind map
            r":root\s*\{[^}]*--vt-bar-bg:",
            r"@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{[^}]*--vt-surface:",
            r"@theme inline\s*\{[^}]*--color-vt-surface:",
            # the height the stage reserves for the floating bar, and the tile
            # name chip back in the tile's own corner (the tile is no longer
            # behind the bar)
            r"\.vt-meeting-stage\s*\{[^}]*--vt-bar-lift:",
            r"\.vt-tile-chip\s*\{[^}]*bottom:\s*0\.5rem",
        ],
        "src/components/VideoGrid.jsx": [
            r"vt-meeting-stage",
            # the stage reserves the bar's footprint: the grid stops above it
            r"pb-\[var\(--vt-bar-lift\)\]",
            r"vt-tile-chip",
            r"vt-thumbstrip",
        ],
        "src/MeetingView.jsx": [
            r'h-full',
            r"pb-\[calc\(0\.5rem\+env\(safe-area-inset-bottom\)\)\]",
            # the bar floats over the stage instead of sitting below it
            r"absolute inset-x-0 bottom-0 w-full px-3",
        ],
        "src/MainWindow.jsx": [
            r'class="flex h-full',
            r'class="tabbar md:hidden fixed inset-x-0 bottom-0',
            r"vt-floating-bar",
        ],
        "src/components/MeetingToolbar.jsx": [
            r"GRID_COLS",
            r"grid-cols-6",
            r"grid-cols-9",
            r"vt-floating-bar",
            r"rounded-\[28px\]",
            r"w-10 h-10 sm:w-12 sm:h-12",
        ],
    }
    problems = []
    for rel, patterns in sources.items():
        text = (ROOT / rel).read_text()
        for pattern in patterns:
            if not re.search(pattern, text):
                problems.append(f"{rel}: /{pattern}/ not found")
    return problems


def run_chrome(chrome, page):
    profile = pathlib.Path(tempfile.mkdtemp(prefix="vt-layout-chrome-"))
    cmd = [
        chrome,
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        # the iframes are file:// documents that postMessage their measurements
        "--allow-file-access-from-files",
        f"--user-data-dir={profile}",
        "--window-size=1400,900",
        "--force-device-scale-factor=1",
        "--virtual-time-budget=8000",
        "--dump-dom",
        page.as_uri(),
    ]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    finally:
        shutil.rmtree(profile, ignore_errors=True)
    if proc.returncode != 0:
        print(f"chrome exited {proc.returncode}\n{proc.stderr[-2000:]}", file=sys.stderr)
        return None
    match = re.search(r'<pre id="out">(.*?)</pre>', proc.stdout, re.S)
    if not match or match.group(1).strip() == "waiting":
        print("no measurements came back from Chrome (page never finished?)", file=sys.stderr)
        print(proc.stdout[-2000:], file=sys.stderr)
        return None
    try:
        return json.loads(html.unescape(match.group(1)))
    except json.JSONDecodeError as err:
        print(f"could not parse the measurements: {err}", file=sys.stderr)
        print(match.group(1)[:2000], file=sys.stderr)
        return None


def main():
    parser = argparse.ArgumentParser(
        description="Measure the mobile meeting/dashboard shell in headless Chrome."
    )
    parser.add_argument("--chrome", help="path to a Chrome/Chromium binary")
    parser.add_argument(
        "--before",
        action="store_true",
        help="also render the pre-fix rules and prove they still overflow",
    )
    parser.add_argument("--json", action="store_true", help="print raw measurements as JSON")
    parser.add_argument("--keep", action="store_true", help="keep the generated pages")
    args = parser.parse_args()

    chrome = find_chrome(args.chrome)
    if not chrome:
        print(
            "no Chrome/Chromium found — install Chrome, or pass --chrome <path>",
            file=sys.stderr,
        )
        return 2

    css = find_css()
    if css is None:
        print("no built CSS: run `pnpm build` first (dist/assets/index-*.css)", file=sys.stderr)
        return 3

    stale = check_mirror()
    if stale:
        print(
            "the harness markup no longer matches the app — update "
            "scripts/check-mobile-layout.py:\n  " + "\n  ".join(stale),
            file=sys.stderr,
        )
        return 4

    workdir = pathlib.Path(tempfile.mkdtemp(prefix="vt-layout-")) if args.keep else None
    tmpdir = workdir or pathlib.Path(tempfile.mkdtemp(prefix="vt-layout-"))
    try:
        cases = build_cases(css.as_uri(), args.before)
        for case in cases:
            (tmpdir / case["file"]).write_text(case["html"])
        wrapper = tmpdir / "wrapper.html"
        wrapper.write_text(wrapper_page(cases))

        measured = run_chrome(chrome, wrapper)
        if measured is None:
            return 1

        failures = 0
        rows = []
        for case in cases:
            got = measured.get(case["name"], {})
            for metric, kind, target, label in case["expect"]:
                value = got.get(metric)
                ok = value is not None and verdict(value, kind, target)
                symbol = {"eq": "==", "le": "<=", "ge": ">=", "lt": "<", "gt": ">", "is": "is", "contains": "has"}[kind]
                rows.append((case["name"], label, value, f"{symbol} {target}", ok))
                if not ok:
                    failures += 1

        width = max(len(r[1]) for r in rows) + 2
        print(f"chrome : {chrome}")
        print(f"css    : {css.relative_to(ROOT)}")
        print()
        print(f"  {'case':<10}{'check':<{width}}{'value':>7}   {'expected':<12}verdict")
        for case_name, label, value, expected, ok in rows:
            print(
                f"  {case_name:<10}{label:<{width}}{str(value):>7}   {expected:<12}"
                f"{'ok' if ok else 'FAIL'}"
            )

        if args.json:
            print()
            print(json.dumps(measured, indent=2, sort_keys=True))

        # Truncation is informational: the longest label ("Stop Video" /
        # "Arrêter la vidéo") may ellipsize by a pixel in some locales.
        clipped = measured.get("meeting", {}).get("labels_truncated") or []
        if clipped:
            print()
            print(f"note: labels ellipsized in this layout: {', '.join(clipped)}")
        if workdir:
            print()
            print(f"pages kept in {workdir}")

        print()
        if failures:
            print(f"FAIL: {failures} check(s) failed — the mobile shell regressed")
            return 1
        print(f"PASS: {len(rows)} checks across {len(cases)} layouts")
        return 0
    finally:
        if workdir is None:
            shutil.rmtree(tmpdir, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())

