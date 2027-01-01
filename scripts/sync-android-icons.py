#!/usr/bin/env python3
"""Sync the app's Android launcher icons into the generated Android project.

Why this exists
---------------
`pnpm tauri android init` writes Tauri's **template** icon set into
`src-tauri/gen/android/app/src/main/res/` — and there it stays. Unlike iOS,
nothing in the Tauri CLI copies `src-tauri/icons/android/` into the generated
project, so every Android build ships the CLI's placeholder launcher icon.
Observed 2027-01-01 on a Moto G67: the orange/teal Tauri template glyph was the
home-screen icon months after `pnpm tauri icon` had generated the real set, and
the file was byte-identical to the icon embedded in the CLI binary.

The source of truth is `src-tauri/icons/android/`, produced by `tauri icon`
(see `scripts/render-icon.py`):

    mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png            legacy
    mipmap-*/ic_launcher_foreground.png, ic_launcher_round.png         adaptive + round
    mipmap-anydpi-v26/ic_launcher.xml                                  adaptive icon
    values/ic_launcher_background.xml                                  its background colour

This script copies that set over the generated `res/` and deletes the two
Android-robot vector drawables the template ships (`drawable/…background.xml`,
`drawable-v24/…foreground.xml`) — nothing references them once
`mipmap-anydpi-v26/ic_launcher.xml` is in place.

`scripts/fix-android-project.py` calls this (as fix-ios-project.py calls
sync-ios-icons.py), and CI runs it with `--check` next to the Android fixes.

Usage
-----
    python3 scripts/sync-android-icons.py            # copy, idempotent
    python3 scripts/sync-android-icons.py --check    # report drift, exit 1

Exit codes: 0 synced/in sync (or no Android project), 1 drift found with
`--check`, 2 icon source set missing.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT / "src-tauri/icons/android"
DEFAULT_GEN_DIR = ROOT / "src-tauri/gen/android"

# Template leftovers: the green Android-robot vector drawables Tauri ships with
# its default icon. They are unreferenced once the app's adaptive icon
# (mipmap-anydpi-v26/ic_launcher.xml) replaces the template's PNG-only set.
TEMPLATE_ORPHANS = (
    "drawable/ic_launcher_background.xml",
    "drawable-v24/ic_launcher_foreground.xml",
)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def gen_res_dir() -> Path:
    gen_dir = Path(os.environ.get("ANDROID_GEN_DIR", str(DEFAULT_GEN_DIR))).expanduser()
    if not gen_dir.is_absolute():
        gen_dir = Path.cwd() / gen_dir
    return gen_dir / "app/src/main/res"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="report drift without copying")
    args = parser.parse_args()

    if not SRC_DIR.is_dir():
        print(f"❌ {SRC_DIR} not found.", file=sys.stderr)
        print("   Generate the per-platform icons first: pnpm tauri icon src-tauri/icons/icon.png")
        return 2

    dest_dir = gen_res_dir()
    if not dest_dir.is_dir():
        print(f"ℹ️  {dest_dir} not found — Android project not initialized.")
        print("   Run 'pnpm android:init'; this sync is hooked into it.")
        return 0

    sources = sorted(p for p in SRC_DIR.rglob("*") if p.is_file())
    stale = []
    for src in sources:
        rel = src.relative_to(SRC_DIR)
        dest = dest_dir / rel
        if not dest.is_file() or sha256(src) != sha256(dest):
            stale.append(str(rel))
    orphans = [name for name in TEMPLATE_ORPHANS if (dest_dir / name).is_file()]

    if not stale and not orphans:
        print("✅ Android launcher icons are in sync with src-tauri/icons/android.")
        return 0

    if args.check:
        if stale:
            print(f"⚠️  Android launcher icons are stale ({len(stale)} file(s)):")
            for name in stale:
                print(f"     • {name}")
        for name in orphans:
            print(f"⚠️  Tauri template icon leftover still in the project: {name}")
        print("\n   The build would ship Tauri's placeholder launcher icon.")
        print("   Re-apply with: python3 scripts/sync-android-icons.py")
        return 1

    for name in stale:
        dest = dest_dir / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SRC_DIR / name, dest)
    for name in orphans:
        (dest_dir / name).unlink()
    print(
        f"🎨 Synced {len(stale)} icon file(s) from src-tauri/icons/android into the "
        f"Android project"
        + (f", removed {len(orphans)} template leftover(s)" if orphans else "")
        + "."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
