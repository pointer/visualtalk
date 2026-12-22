#!/usr/bin/env python3
"""Give the Gradle daemon this shell's toolchain PATH (it does not get it by itself).

Why this exists
---------------
Tauri's Android Gradle plugin builds the Rust half by launching
`pnpm tauri android android-studio-script` through `ExecOperations`. A bare
`pnpm` is resolved against the PATH of the *Gradle daemon*, and Gradle reuses a
daemon that is already running. A daemon started earlier by Android Studio (or
by anything launched from the Dock, whose environment is the launchd default
`PATH=/usr/bin:/bin:/usr/sbin:/sbin`) cannot find pnpm at all, so the build dies
with:

    Execution failed for task ':app:rustBuildArm64Debug'
    > A problem occurred starting process 'command 'pnpm''

The same daemon would fail on `node` (the pnpm shim needs it), `cargo`, or the
NDK next, so pinning an absolute pnpm path only moves the error one step. The
only complete fix is for the daemon to inherit the caller's environment, which
means starting it from this shell: `gradlew --stop` here, and the next build
starts a fresh daemon.

Usage
-----
    python3 scripts/android-gradle-daemon.py          # stop the daemon, if any
    python3 scripts/android-gradle-daemon.py --check  # inspect only, change nothing

`--check` prints each running daemon's PATH, but `ps` truncates long
environments, so treat what it shows as a hint — the default mode does not rely
on it at all.

Exit codes: 0 fine, 1 a toolchain tool is missing from this shell, 2 no gradlew.
"""

from __future__ import annotations

import argparse
import platform
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GRADLEW = ROOT / "src-tauri/gen/android/gradlew"
# What the Android build shells out to: pnpm first (it re-enters the Tauri CLI),
# then node (pnpm's shim is a `#!/usr/bin/env node` script), cargo and rustc.
TOOLS = ("pnpm", "node", "cargo", "rustc")


def daemon_pids() -> list[int]:
    """PIDs of running Gradle daemons."""
    try:
        listing = subprocess.run(
            ["ps", "-A", "-o", "pid=,command="],
            text=True,
            capture_output=True,
            timeout=15,
        ).stdout
    except (OSError, subprocess.SubprocessError):
        return []
    pids = []
    for line in listing.splitlines():
        parts = line.strip().split(None, 1)
        if len(parts) != 2 or "GradleDaemon" not in parts[1]:
            continue
        try:
            pids.append(int(parts[0]))
        except ValueError:
            continue
    return pids


def daemon_path(pid: int) -> str | None:
    """Best-effort PATH of a running process (may be truncated by `ps`)."""
    if platform.system() == "Linux":
        try:
            raw = Path(f"/proc/{pid}/environ").read_bytes()
        except OSError:
            return None
        for entry in raw.split(b"\0"):
            if entry.startswith(b"PATH="):
                return entry[5:].decode("utf-8", "replace")
        return None
    try:
        output = subprocess.run(
            ["ps", "eww", "-p", str(pid)],
            text=True,
            capture_output=True,
            timeout=15,
        ).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    for token in output.split():
        if token.startswith("PATH="):
            return token[5:]
    return None


def stop_daemons() -> tuple[bool, str]:
    try:
        result = subprocess.run(
            [str(GRADLEW), "--stop"], text=True, capture_output=True, timeout=180
        )
    except (OSError, subprocess.SubprocessError) as error:
        return False, str(error)
    return result.returncode == 0, (result.stdout or "") + (result.stderr or "")


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="inspect the running daemon(s) without changing anything",
    )
    args = parser.parse_args()

    if not GRADLEW.is_file():
        print(
            "✗ %s not found — run 'pnpm android:init' first" % GRADLEW,
            file=sys.stderr,
        )
        return 2

    # The daemon inherits THIS shell's environment, so a missing tool here is
    # the real problem and no amount of daemon restarting can fix it.
    missing = [tool for tool in TOOLS if shutil.which(tool) is None]
    if missing:
        print(
            "✗ Not on PATH in this shell: %s\n"
            "  Activate the toolchain first (nvm/corepack for node+pnpm, rustup for\n"
            "  cargo) — the Gradle daemon only inherits what this shell exports."
            % ", ".join(missing),
            file=sys.stderr,
        )
        return 1

    pids = daemon_pids()
    if args.check:
        if not pids:
            print("✓ No Gradle daemon running — the next build starts one here")
            return 0
        for pid in pids:
            path = daemon_path(pid)
            shown = path if path else "(environment not readable)"
            print(f"• Gradle daemon {pid}: PATH={shown}")
        print(
            "  (ps truncates long environments — run without --check to be certain:\n"
            "   it stops the daemon, so the next build starts one with this shell's PATH)"
        )
        return 0

    if not pids:
        print("✓ No Gradle daemon running — the next build starts one with this shell's PATH")
        return 0

    # Unconditional, and the point of the script: a running daemon keeps the
    # environment it was started with, so it can never pick up this shell's
    # PATH later. `--stop` is cheap; the next build simply starts a fresh one.
    print(f"• Stopping {len(pids)} Gradle daemon(s) so they inherit this shell's PATH")
    ok, output = stop_daemons()
    if not ok:
        print(f"✗ gradlew --stop failed:\n{output.strip()}", file=sys.stderr)
        return 1
    # Give the JVMs a moment to exit, then verify rather than trust the exit code.
    for _ in range(20):
        if not daemon_pids():
            print("✓ Gradle daemon stopped — the next build starts one with this shell's PATH")
            return 0
        time.sleep(0.5)
    print(
        "✗ A Gradle daemon survived --stop (is Android Studio open?):\n"
        "  %s\n"
        "  Quit Studio (never build from it) or: kill %s"
        % (", ".join(str(pid) for pid in daemon_pids()), " ".join(str(pid) for pid in daemon_pids())),
        file=sys.stderr,
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
