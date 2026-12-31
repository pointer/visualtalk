#!/usr/bin/env python3
"""One terminal look for VisualTalk's on-prem scripts, standard library only.

Why this exists
---------------
`onprem-install.py`, `livekit-local.py`, `onprem-wireguard.py`,
`onprem-path-b-vpn.py` and `onprem-path-a-publish.py` are the first thing a
self-hoster runs, and they are the company's first impression on a terminal.
They used to print the same ✓/▲/✗ vocabulary with no colour, no wrapping and no
header. This module gives them one look — and one publisher line — without a
single dependency (stdlib only, Python 3.9+, like the scripts that use it).

The rules that keep everyone safe
---------------------------------
  * **Styling happens at the print boundary, and only on a terminal.** A pipe,
    a redirect, `NO_COLOR=1`, `CLICOLOR=0`, `TERM=dumb`, `--no-color`, or a
    Windows console that cannot do VT all get the exact plain text the scripts
    printed before — so `creds | grep`, CI logs, the selftest's StringIO
    capture and the samples in the docs stay true.
  * **Payloads are data, never decoration.** Credentials, `--handout` files,
    clipboard blocks, generated configs and QR art go through `print` untouched
    by this module.
  * **Colour never carries meaning alone**: the glyph and the words do; a
    greyscale terminal or a colour-blind reader loses nothing.
  * **16 ANSI names only** (plus bold/dim), so the palette follows the user's own
    terminal theme, light or dark.
"""

from __future__ import annotations

import os
import re
import shutil
import sys

# ── the publisher line every script prints (one place to change it) ─────────

PUBLISHER = "Miradata"
PUBLISHER_LINE = "Published by Miradata, RCS Bobigny 849 735 311, France."
SUPPORT_EMAIL = "support@visualtalk.app"

# ── palette: 16 names + bold/dim, nothing that fights a light theme ─────────

RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
RED = "\033[31m"
GREEN = "\033[32m"
YELLOW = "\033[33m"
BLUE = "\033[34m"
MAGENTA = "\033[35m"
CYAN = "\033[36m"

# The scripts' marker vocabulary → colour, and the ASCII fallback for a console
# that cannot encode the glyph (Windows cp437/cp1252 without UTF-8).
MARKERS = {"✓": GREEN, "▲": YELLOW, "✗": RED, "·": CYAN, "?": BLUE}
ASCII_MARKERS = {"✓": "[ok]", "▲": "[!]", "✗": "[x]", "·": "-", "?": "?"}

ANSI_RE = re.compile(r"\033\[[0-9;]*m")
STEP_RE = re.compile(r"^(\d+)/(\d+)\s+(.*)$")
BOX = {"tl": "┌", "tr": "┐", "bl": "└", "br": "┘", "h": "─", "v": "│"}
ASCII_BOX = {"tl": "+", "tr": "+", "bl": "+", "br": "+", "h": "-", "v": "|"}

MIN_WIDTH, MAX_WIDTH = 64, 100
DEFAULT_WIDTH = 80

# None = decide from the environment; True/False = forced by enable()/disable().
_override: bool | None = None
_vt_cache: dict = {}


# ── capability detection (re-evaluated on every call, never at import) ──────

def enable() -> None:
    """Force styling on (used by FORCE_COLOR and by tests)."""
    global _override
    _override = True


def disable() -> None:
    """Force plain output (--no-color, tests)."""
    global _override
    _override = False


def _isatty(stream) -> bool:
    try:
        return bool(stream.isatty())
    except Exception:  # noqa: BLE001 - a closed/odd stream is not a terminal
        return False


def _windows_has_vt(stream) -> bool:
    """Ask the Windows console for ANSI processing; False when it refuses.

    cmd.exe and PowerShell (Windows 10+) understand escape sequences only after
    ENABLE_VIRTUAL_TERMINAL_PROCESSING is set for the handle; Windows Terminal
    and most third-party terminals answer True here. A console that refuses gets
    plain text instead of raw escape codes.
    """
    try:
        import ctypes
        import msvcrt
        handle = msvcrt.get_osfhandle(stream.fileno())
        kernel32 = ctypes.windll.kernel32
        mode = ctypes.c_ulong()
        if not kernel32.GetConsoleMode(handle, ctypes.byref(mode)):
            return False
        enable_vt = 0x0004
        if mode.value & enable_vt:
            return True
        return bool(kernel32.SetConsoleMode(handle, mode.value | enable_vt))
    except Exception:  # noqa: BLE001 - no ctypes.msvcrt off Windows
        return False


def styled(stream=None) -> bool:
    """Should this stream get colour and layout? Decided fresh on every call."""
    stream = sys.stdout if stream is None else stream
    if _override is not None:
        return _override
    if os.environ.get("NO_COLOR"):  # no-color.org: present and non-empty
        return False
    if os.environ.get("CLICOLOR") == "0" or os.environ.get("TERM", "") == "dumb":
        return False
    if os.environ.get("FORCE_COLOR"):
        return True
    if not _isatty(stream):
        return False
    if os.name == "nt":
        key = getattr(stream, "fileno", lambda: None)()
        if key not in _vt_cache:
            _vt_cache[key] = _windows_has_vt(stream)
        return _vt_cache[key]
    return True


def honor_argv(argv=None) -> None:
    """`--no-color` anywhere on the command line: plain output, flag removed.

    Reaching into sys.argv keeps every script's argparse untouched — the flag
    is a rendering switch, not a subcommand option.
    """
    argv = sys.argv if argv is None else argv
    while "--no-color" in argv:
        argv.remove("--no-color")
        disable()


def width(stream=None) -> int:
    """Terminal width clamped to something a long sentence still reads on."""
    columns = shutil.get_terminal_size(fallback=(DEFAULT_WIDTH, 24)).columns
    return max(MIN_WIDTH, min(MAX_WIDTH, columns or DEFAULT_WIDTH))


def _can_encode(text: str, stream=None) -> bool:
    stream = sys.stdout if stream is None else stream
    encoding = getattr(stream, "encoding", None)
    if not encoding:
        return True
    try:
        text.encode(encoding)
        return True
    except (UnicodeEncodeError, LookupError):
        return False


def _box(stream=None) -> dict:
    if _can_encode("┌─│└┐┘", stream):
        return BOX
    return ASCII_BOX


# ── primitives ──────────────────────────────────────────────────────────────

def paint(text: str, *codes: str, stream=None) -> str:
    """Wrap `text` in SGR codes when styling is on; otherwise return it as is."""
    if not codes or not styled(stream):
        return text
    return "".join(codes) + text + RESET


def strip_ansi(text: str) -> str:
    """The plain text behind a styled line (selftest + pipe-parity checks)."""
    return ANSI_RE.sub("", text)


def marker(glyph: str, stream=None) -> str:
    """A coloured status glyph, or its ASCII fallback when it cannot encode."""
    shown = glyph if _can_encode(glyph, stream) else ASCII_MARKERS.get(glyph, glyph)
    colour = MARKERS.get(glyph)
    return paint(shown, BOLD, colour, stream=stream) if colour else shown


def wrap(text: str, first_limit: int, rest_limit: int | None = None) -> list[str]:
    """Word-wrap `text`; the first line gets `first_limit`, the rest the other.

    Plain text in, plain lines out — callers wrap before painting.
    """
    rest_limit = first_limit if rest_limit is None else rest_limit
    words = text.split()
    if not words:
        return [""]
    lines: list[str] = []
    current = ""
    limit = first_limit
    for word in words:
        candidate = word if not current else f"{current} {word}"
        if len(candidate) <= limit or not current:
            current = candidate
        else:
            lines.append(current)
            current = word
            limit = rest_limit
    lines.append(current)
    return lines


# ── the vocabulary the scripts speak ────────────────────────────────────────

def say(glyph: str, text: str, *, stream=None, indent: int = 2) -> None:
    """`  ✓ text` — the one status line every script prints.

    Plain mode reproduces the old `print(f"  {glyph} {text}")` byte for byte.
    Styled mode colours the glyph and wraps long text under its own gutter.
    """
    stream = sys.stdout if stream is None else stream
    pad = " " * indent
    if not styled(stream):
        print(f"{pad}{glyph} {text}", file=stream)
        return
    gutter = indent + len(glyph) + 1
    lines = wrap(text, width(stream) - gutter) if text else [""]
    print(f"{pad}{marker(glyph, stream)} {lines[0]}", file=stream)
    for line in lines[1:]:
        print(" " * gutter + line, file=stream)


def note(text: str, *, stream=None, indent: int = 4) -> None:
    """A dim secondary line (a hint, a `would run:` echo, a path)."""
    stream = sys.stdout if stream is None else stream
    pad = " " * indent
    if not styled(stream):
        print(f"{pad}{text}", file=stream)
        return
    for line in wrap(text, width(stream) - indent):
        print(paint(pad + line, DIM, stream=stream), file=stream)


def echo(command: str, *, stream=None, dry_run: bool = False, indent: int = 4) -> None:
    """A command the script is about to run (or would run under --dry-run)."""
    stream = sys.stdout if stream is None else stream
    pad = " " * indent
    if not styled(stream):
        print(f"{pad}{'would run: ' if dry_run else '$ '}{command}", file=stream)
        return
    if dry_run:
        print(f"{pad}{paint('would run:', DIM, stream=stream)} {command}", file=stream)
    else:
        print(f"{pad}{paint('$', BOLD, CYAN, stream=stream)} {command}", file=stream)


def step(title: str, *, stream=None) -> None:
    """`== 2/6 VPN` becomes `Step 2/6 · VPN` (same words, readable order)."""
    stream = sys.stdout if stream is None else stream
    if not styled(stream):
        print(f"\n== {title}", file=stream)
        return
    print(file=stream)
    match = STEP_RE.match(title)
    if match:
        number, total, name = match.groups()
        name = name[:1].upper() + name[1:]   # "this machine" -> "This machine"
        head = paint(f"Step {number}/{total}", BOLD, CYAN, stream=stream)
        print(f"  {head} {paint('·', DIM, stream=stream)} "
              f"{paint(name, BOLD, stream=stream)}", file=stream)
    else:
        print(f"  {paint(title, BOLD, MAGENTA, stream=stream)}", file=stream)


def rule(*, stream=None, indent: int = 2) -> None:
    stream = sys.stdout if stream is None else stream
    if not styled(stream):
        return
    line = _box(stream)["h"] * max(0, width(stream) - indent)
    print(paint(" " * indent + line, DIM, stream=stream), file=stream)


def title(text: str, *, stream=None, indent: int = 2) -> None:
    """A plain bold heading for plan/verdict sections."""
    stream = sys.stdout if stream is None else stream
    if not styled(stream):
        print(f"{' ' * indent}{text}", file=stream)
        return
    print(f"{' ' * indent}{paint(text, BOLD, stream=stream)}", file=stream)


def banner(product: str, subtitle: str, *, version: str | None = None,
           blurb: tuple = (), stream=None) -> None:
    """The first screen: product · what this is · version · who publishes it."""
    stream = sys.stdout if stream is None else stream
    if not styled(stream):
        return
    box = _box(stream)
    columns = width(stream)
    left = f"{product} · {subtitle}"
    right = f"v{version}" if version else ""
    gap = max(2, columns - 2 - len(left) - len(right))
    print(file=stream)
    head = f"  {paint(left, BOLD, CYAN, stream=stream)}"
    print(f"{head}{' ' * gap}{paint(right, DIM, stream=stream)}" if right else head,
          file=stream)
    print(f"  {paint('by ' + PUBLISHER + ' · ' + SUPPORT_EMAIL, DIM, stream=stream)}",
          file=stream)
    print(paint("  " + box["h"] * max(0, columns - 2), DIM, stream=stream), file=stream)
    for paragraph in blurb:
        for line in wrap(paragraph, columns - 2):
            print(f"  {line}", file=stream)
    print(file=stream)


def kv(key: str, value: str, *, key_width: int = 15) -> str:
    """One aligned key/value line (plain text; the caller decides the frame)."""
    return f"{key:<{key_width}} {value}"


def panel(title: str, lines: list[str], *, stream=None, indent: int = 2) -> bool:
    """A boxed block of plain lines. False when styling is off (caller prints).

    Payload lines are inserted verbatim: callers must never pass text they would
    not hand to a copy-paste (a secret shown here is meant to be copied).
    """
    stream = sys.stdout if stream is None else stream
    if not styled(stream):
        return False
    box = _box(stream)
    columns = width(stream)
    inner = columns - indent - 4
    pad = " " * indent
    heading = f"{box['tl']}{box['h']} {title} "
    print(pad + paint(heading + box["h"] * max(0, columns - indent - 2 - len(heading)),
                      DIM, stream=stream), file=stream)
    for line in lines:
        for part in (wrap(line, inner) if len(line) > inner else [line]):
            print(f"{pad}{paint(box['v'], DIM, stream=stream)} "
                  f"{part:<{inner}} "
                  f"{paint(box['v'], DIM, stream=stream)}", file=stream)
    print(pad + paint(box["bl"] + box["h"] * (columns - indent - 2) + box["br"],
                      DIM, stream=stream), file=stream)
    return True


def row(glyph: str, label: str, detail: str, *, stream=None,
        label_width: int = 12) -> None:
    """`✓ name      detail` — the preflight tables both path scripts print."""
    say(glyph, f"{label:<{label_width}} {detail}", stream=stream)


def footer(stream=None) -> None:
    """Who published this — printed once, at the end of a command."""
    stream = sys.stdout if stream is None else stream
    if not styled(stream):
        return
    print(file=stream)
    print(f"  {paint(PUBLISHER_LINE + ' · ' + SUPPORT_EMAIL, DIM, stream=stream)}",
          file=stream)
