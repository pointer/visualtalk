#!/usr/bin/env python3
"""Verify a USB (or wireless-debugging) Android device is ready for `adb reverse`.

Why this exists
---------------
`pnpm android:dev` runs `adb reverse tcp:1420 tcp:1420` before Tauri starts, so
the webview can reach the Vite dev server on `localhost`. When no device is
attached adb answers with one line — `adb: no devices/emulators found` — which
does not say whether the cable, the USB mode, the RSA prompt or the developer
options are at fault. This script turns that into a named state with the
matching fix, and can wait while the phone is plugged in.

States it distinguishes
-----------------------
* no device at all  -> cable / USB mode / USB debugging off
* `unauthorized`    -> the "Allow USB debugging?" dialog is waiting on the phone
* `offline` etc.    -> adb server or cable hiccup, restart the bridge
* `device`          -> ready (prints model + serial)

Usage
-----
    python3 scripts/android-device-check.py              # check once
    python3 scripts/android-device-check.py --wait 30    # poll while you plug in
    python3 scripts/android-device-check.py --selftest   # parser checks, no device

Exit codes: 0 ready, 1 not ready (reason on stderr), 2 adb itself is missing.
"""

# `str | None` annotations must not break on macOS's stock Python 3.9.
from __future__ import annotations

import argparse
import os
import platform
import shutil
import subprocess
import sys
import time
from pathlib import Path

READY = "device"


def sdk_root() -> Path:
    for var in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        value = os.environ.get(var)
        if value:
            return Path(value)
    return Path.home() / "Library" / "Android" / "sdk"


def find_adb() -> str | None:
    """The platform-tools adb the SDK ships, else whatever is on PATH."""
    candidate = sdk_root() / "platform-tools" / ("adb.exe" if os.name == "nt" else "adb")
    if candidate.is_file():
        return str(candidate)
    return shutil.which("adb")


def run(adb: str, *args: str) -> tuple[int, str]:
    try:
        result = subprocess.run([adb, *args], text=True, capture_output=True, timeout=30)
    except (OSError, subprocess.SubprocessError) as error:
        return 1, str(error)
    return result.returncode, (result.stdout or "") + (result.stderr or "")


def parse_devices(output: str) -> list[dict[str, str]]:
    """Parse `adb devices -l` into [{serial, state, ...attributes}].

    Kept pure so `--selftest` can pin the shapes adb actually emits, including
    the `unauthorized` line that carries no attributes.
    """
    devices = []
    for raw in output.splitlines():
        line = raw.strip()
        if not line or line.startswith("List of devices") or line.startswith("*"):
            continue
        parts = line.split()
        if len(parts) < 2:
            continue
        entry = {"serial": parts[0], "state": parts[1]}
        for attribute in parts[2:]:
            if ":" in attribute:
                key, _, value = attribute.partition(":")
                entry[key] = value
        devices.append(entry)
    return devices


def usb_seen_by_os() -> str | None:
    """On macOS, is an Android-ish USB device enumerated at all?

    Discriminates "the cable/port is dead" from "the phone is there but adb may
    not use it" (USB mode still on charging-only, USB debugging switched off).
    """
    if platform.system() != "Darwin":
        return None
    try:
        result = subprocess.run(
            ["system_profiler", "SPUSBDataType"],
            text=True,
            capture_output=True,
            timeout=30,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    haystack = result.stdout.lower()
    for needle in ("motorola", "moto ", "android", "adb interface", "pixel"):
        if needle in haystack:
            return needle.strip()
    return None


def no_device_help() -> list[str]:
    system = platform.system()
    lines = [
        "❌ No Android device is available to adb.",
        "",
        "On the phone (Moto G67, Android 13+):",
        "  1. Settings → About phone → tap 'Build number' 7× to unlock Developer options",
        "  2. Settings → System → Developer options → enable 'USB debugging'",
        "  3. Plug a DATA cable into the phone and the Mac (not charge-only, no",
        "     unpowered hub)",
        "  4. Notification shade → tap 'Charging this device via USB' → choose",
        "     'File transfer / Android Auto' (the Moto USB preferences screen)",
        "  5. Accept 'Allow USB debugging?' — tick 'Always allow from this computer'",
    ]
    if system == "Darwin":
        lines += [
            "",
            "Does macOS see it at all?",
            "  system_profiler SPUSBDataType | grep -iE 'motorola|adb|android'",
            "Listed there but missing from `adb devices` ⇒ USB mode or the debugging",
            "toggle, not the cable.",
        ]
    elif system == "Linux":
        lines += [
            "",
            "Linux needs udev rules for Motorola's vendor id (22b8), then:",
            "  sudo udevadm control --reload-rules && sudo udevadm trigger",
        ]
    elif system == "Windows":
        lines += [
            "",
            "Windows needs the Motorola/Google USB driver; without it the phone",
            "appears as an unknown device in Device Manager.",
        ]
    lines += [
        "",
        "No cable? Wireless debugging works too (Android 11+):",
        "  Developer options → 'Wireless debugging' → 'Pair device with pairing code'",
        "  adb pair <ip>:<pair-port> <code>    then    adb connect <ip>:<debug-port>",
        "`adb reverse` — and therefore `pnpm android:dev` — works over that link.",
    ]
    return lines


def report(devices: list[dict[str, str]]) -> int:
    ready = [device for device in devices if device["state"] == READY]
    if ready:
        for device in ready:
            model = device.get("model", "unknown model").replace("_", " ")
            product = device.get("product", "")
            suffix = f" ({product})" if product else ""
            print(f"✅ Android device ready: {model}{suffix} — {device['serial']}")
        return 0

    unauthorized = [d for d in devices if d["state"] == "unauthorized"]
    if unauthorized:
        print(
            "❌ Device found but NOT authorized: %s"
            % ", ".join(d["serial"] for d in unauthorized),
            file=sys.stderr,
        )
        print(
            "   Look at the phone: accept 'Allow USB debugging?' and tick\n"
            "   'Always allow from this computer'. No dialog at all? Revoke and retry:\n"
            "   Developer options → 'Revoke USB debugging authorizations', replug.",
            file=sys.stderr,
        )
        return 1

    stuck = [d for d in devices if d["state"] != READY]
    if stuck:
        print(
            "❌ Device present but not usable: %s"
            % ", ".join(f"{d['serial']} ({d['state']})" for d in stuck),
            file=sys.stderr,
        )
        print(
            "   Restart the bridge and replug the cable:\n"
            "     adb kill-server && adb start-server",
            file=sys.stderr,
        )
        return 1

    seen = usb_seen_by_os()
    if seen:
        print(
            f"❌ No adb device, but macOS enumerates one ('{seen}') — the cable is\n"
            "   fine, so the USB mode or USB debugging is off on the phone.",
            file=sys.stderr,
        )
    for line in no_device_help():
        print(line, file=sys.stderr)
    return 1


def selftest() -> int:
    """Pin the `adb devices -l` shapes this parser has to survive."""
    samples = {
        "empty": ("List of devices attached\n\n", []),
        "unauthorized": (
            "List of devices attached\nZY22ABCDEF\tunauthorized\n",
            [{"serial": "ZY22ABCDEF", "state": "unauthorized"}],
        ),
        "ready": (
            "List of devices attached\nZY22ABCDEF\tdevice product:dingos usb:1-1 "
            "model:moto_g67 transport_id:3\n",
            [
                {
                    "serial": "ZY22ABCDEF",
                    "state": "device",
                    "product": "dingos",
                    "usb": "1-1",
                    "model": "moto_g67",
                    "transport_id": "3",
                }
            ],
        ),
        "offline": (
            "List of devices attached\nZY22ABCDEF\toffline transport_id:4\n",
            [{"serial": "ZY22ABCDEF", "state": "offline", "transport_id": "4"}],
        ),
        "daemon noise": (
            "* daemon not running; starting now at tcp:5037\n"
            "* daemon started successfully\n"
            "List of devices attached\nemulator-5554\tdevice\n",
            [{"serial": "emulator-5554", "state": "device"}],
        ),
    }
    failed = 0
    for name, (output, expected) in samples.items():
        actual = parse_devices(output)
        ok = actual == expected
        failed += 0 if ok else 1
        print(f"  {'ok' if ok else 'FAIL'}: {name}")
        if not ok:
            print(f"    expected {expected}")
            print(f"    actual   {actual}")
    print("selftest: %s" % ("PASS" if failed == 0 else f"{failed} FAILED"))
    return 0 if failed == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--wait",
        type=float,
        default=0,
        metavar="SECONDS",
        help="poll for a device this long before giving up (0 = check once)",
    )
    parser.add_argument("--selftest", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()

    if args.selftest:
        return selftest()

    adb = find_adb()
    if adb is None:
        print(
            "❌ adb not found. Install Android platform-tools:\n"
            "   brew install --cask android-platform-tools\n"
            "   (or point ANDROID_HOME at your SDK)",
            file=sys.stderr,
        )
        return 2

    # A stale server is the classic cause of a device that is plugged in but
    # missing from the list; starting it is harmless when it is already up.
    run(adb, "start-server")

    deadline = time.monotonic() + max(args.wait, 0)
    while True:
        code, output = run(adb, "devices", "-l")
        if code != 0 and "cannot connect" in output.lower():
            print(f"❌ adb could not start: {output.strip()}", file=sys.stderr)
            return 1
        devices = parse_devices(output)
        # Ready, timed out, one-shot, or waiting on a human tap: all report now.
        unauthorized = any(d["state"] == "unauthorized" for d in devices)
        if (
            any(d["state"] == READY for d in devices)
            or unauthorized
            or not args.wait
            or time.monotonic() >= deadline
        ):
            return report(devices)
        print("… waiting for an Android device (plug it in / accept the dialog)", flush=True)
        time.sleep(2)


if __name__ == "__main__":
    sys.exit(main())
