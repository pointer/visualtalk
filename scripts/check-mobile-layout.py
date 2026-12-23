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
  viewport, labels sit above the navigation bar, the 6 cells fill the width.
* `dashboard` — same geometry: the fixed mobile tab bar does not overflow.
* `desktop`   — 1280x700: the 7-button Community bar fills its row.
* `--before`  — renders the pre-fix rules and asserts they DO overflow, so the
  reproducer cannot rot into a passing no-op.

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
FOOTER_CLASS = (
    "border-t border-[#2a2a2a] bg-[#1c1c1c] shrink-0 w-full px-1 pt-3 "
    "pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:pt-4 "
    "sm:pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl z-10"
)
TOOLBAR_CLASS = "max-w-lg mx-auto grid {cols} gap-x-0.5 justify-items-center items-start"

MEASURE = """
<script>
  const vh = window.innerHeight, vw = window.innerWidth;
  const rect = (el) => el.getBoundingClientRect();
  const bottom = (el) => Math.round(el.getBoundingClientRect().bottom);
  const out = {};
  const footer = document.querySelector("footer");
  if (footer) {
    const labels = [...document.querySelectorAll("footer .lbl")];
    const buttons = [...document.querySelectorAll("footer button")];
    out.footer_overflow_px = Math.round(rect(footer).bottom - vh);
    out.labels_bottom_max = Math.max(...labels.map(bottom));
    out.labels_clipped = labels.some((el) => rect(el).bottom > vh);
    out.labels_truncated = labels.filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => el.textContent);
    out.toolbar_columns =
      getComputedStyle(document.querySelector("footer > div")).gridTemplateColumns.split(" ").length;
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
            '<div class="w-11 h-11 sm:w-12 sm:h-12 rounded-[16px] sm:rounded-[18px] '
            'bg-[#2a2a2a] text-gray-200 flex items-center justify-center mb-1 shadow-md"></div>'
            f'<span class="lbl text-[9px] sm:text-[10px] font-medium tracking-wide truncate '
            f'w-full text-center text-gray-400">{label}</span>'
            "</button>"
        )
    return "\n        ".join(cells)


def meeting_page(name, css_url, *, grid_class, labels, footer_style, shell_style, extra_css):
    """The in-meeting shell: header, two tiles, footer toolbar."""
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
    <div class="flex flex-col {shell_style} w-full bg-[#1a1a1a] text-white select-none overflow-hidden">
      <header class="px-3 sm:px-4 py-2 sm:py-4 border-b border-[#2a2a2a] flex justify-between items-center bg-[#1a1a1a]/80 shrink-0">
        <h1 class="text-base sm:text-lg font-semibold tracking-wide">VisualTalk Meeting</h1>
        <div class="text-xs sm:text-sm text-gray-400">#room-3302</div>
        <span class="text-sm text-gray-400">Joined as: Joe</span>
      </header>
      <main class="flex-1 overflow-hidden">
        <div class="w-full h-full bg-[#0d0d0d] p-3 flex flex-col overflow-hidden relative">
          <div class="grid gap-3 w-full h-full grid-cols-1">
            <div class="relative bg-slate-900 rounded-xl overflow-hidden border border-slate-800 aspect-video w-full h-full"></div>
            <div class="relative bg-slate-900 rounded-xl overflow-hidden border border-slate-800 aspect-video w-full h-full"></div>
          </div>
        </div>
      </main>
      <footer class="{FOOTER_CLASS}">
        <div class="{TOOLBAR_CLASS.format(cols=grid_class)}">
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
    """MainWindow's mobile shell: scrollable main + fixed bottom tab bar."""
    tab = (
        '<button class="flex flex-col items-center p-2 rounded-lg text-gray-400">'
        '<svg class="w-5 h-5"></svg>'
        '<span class="tlabel text-[8px] font-medium">{}</span></button>'
    )
    tabs = "".join(tab.format(l) for l in ("Home", "Meetings", "Settings"))
    return f"""<!doctype html>
<html lang="en" data-case="{name}">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<link rel="stylesheet" href="{css_url}">
<style>
{extra_css}
  /* the app's pb-[env(...)] / pb-[calc(4rem+env(...))] written out */
  .tabbar {{ padding-bottom: {INSET_BOTTOM}px; }}
  .scroll {{ padding-bottom: calc(4rem + {INSET_BOTTOM}px); }}
</style></head>
<body>
  <div id="root">
    <div class="flex h-full bg-[#111111] text-white select-none overflow-hidden">
      <main class="scroll flex-1 flex flex-col overflow-y-auto bg-[#111111]">
        <div style="height:2000px" class="shrink-0">tall content</div>
      </main>
      <div class="tabbar md:hidden fixed bottom-0 left-0 right-0 bg-[#1c1c1c] border-t border-gray-800/40 flex justify-around items-center py-2 z-50">
        {tabs}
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
    after_insets = f"  #root {{ padding-top: {INSET_TOP}px; }}\n"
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
                ("first_cell_left", "le", 8, "first cell at the left edge"),
                ("right_gap_px", "le", 8, "last cell at the right edge"),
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
    if kind == "gt":
        return value > target
    if kind == "is":
        return value is target
    raise ValueError(f"unknown expectation kind {kind}")


def check_mirror():
    """Fail when the app's classes moved and this harness would test a fossil."""
    sources = {
        "src/App.css": [r"#root\s*\{[^}]*padding-top:\s*env\(safe-area-inset-top\)"],
        "src/MeetingView.jsx": [r'h-full', r"pb-\[calc\(0\.5rem\+env\(safe-area-inset-bottom\)\)\]"],
        "src/MainWindow.jsx": [r'class="flex h-full'],
        "src/components/MeetingToolbar.jsx": [r"GRID_COLS", r"grid-cols-6", r"grid-cols-9"],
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
                symbol = {"eq": "==", "le": "<=", "gt": ">", "is": "is"}[kind]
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

