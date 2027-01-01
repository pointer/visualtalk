#!/usr/bin/env python3
"""Cut, verify and stage the mobile store artifacts (Android AAB + iOS IPA).

Runbook: docs/mobile-release-runbook.md — this script is the mechanical half of
it. For the version in src-tauri/tauri.conf.json it:

  1. pre-flights the generated projects (iOS version, Android versionCode and
     patches, upload keystore present, Community Edition installed);
  2. builds what was asked for — `pnpm android:build:aab` and/or
     `pnpm ios:build:store` (foreground; never background the Android build);
  3. verifies the artifact before anyone uploads it — package id, version,
     Android versionCode + `bundletool validate` + `jarsigner -verify`;
     Info.plist fields + `codesign` authority, team and `get-task-allow=false`
     for iOS;
  4. stages it as `product-release/play/VisualTalk-<ver>-<code>-universal-signed.aab`
     / `product-release/ios/VisualTalk-<ver>-<bundle>.ipa` and copies the same
     file to ~/Backups/ (both directories are gitignored);
  5. prints a paste-ready §Artifacts block and writes
     `product-release/release-<ver>-artifacts.json`.

Exit codes: 0 ok, 1 a check or a build failed, 2 usage/environment problem.

Examples:
  python3 scripts/cut-mobile-release.py                 # both platforms
  python3 scripts/cut-mobile-release.py --platform android
  python3 scripts/cut-mobile-release.py --skip-build    # only verify + stage
  python3 scripts/cut-mobile-release.py --selftest
"""

from __future__ import annotations

import argparse
import hashlib
import json
import plistlib
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TAURI_CONF = ROOT / "src-tauri" / "tauri.conf.json"
PACKAGE_JSON = ROOT / "package.json"
CARGO_TOML = ROOT / "src-tauri" / "Cargo.toml"

GEN_ANDROID = ROOT / "src-tauri" / "gen" / "android"
AAB_BUILT = (
    GEN_ANDROID / "app" / "build" / "outputs" / "bundle" / "universalRelease"
    / "app-universal-release.aab"
)
IPA_BUILT = ROOT / "src-tauri" / "gen" / "apple" / "build" / "arm64" / "visualtalk.ipa"

PRODUCT_RELEASE = ROOT / "product-release"
PLAY_DIR = PRODUCT_RELEASE / "play"
IOS_DIR = PRODUCT_RELEASE / "ios"
BACKUPS = Path.home() / "Backups"


# ── pure helpers (exercised by --selftest) ───────────────────────────────────


def version_from_conf(text: str) -> str:
    """The version string of a tauri.conf.json body."""
    return str(json.loads(text)["version"])


def bundle_id_from_conf(text: str) -> str:
    return str(json.loads(text)["identifier"])


def play_version_code(version: str) -> int:
    """major*1_000_000 + minor*10_000 + patch*100 — same rule as
    scripts/fix-android-project.py::play_version_code, which writes it into the
    generated Gradle project. A code derived from the public version is
    identical in CI and locally (Tauri's auto-increment is not)."""
    major, minor, patch = (int(part) for part in version.split(".")[:3])
    return major * 1_000_000 + minor * 10_000 + patch * 100


def aab_name(version: str, version_code: int) -> str:
    return f"VisualTalk-{version}-{version_code}-universal-signed.aab"


def ipa_name(version: str, bundle_id: str) -> str:
    return f"VisualTalk-{version}-{bundle_id}.ipa"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def parse_android_manifest(xml: str) -> dict:
    """package / versionCode / versionName out of `bundletool dump manifest`."""
    def grab(pattern: str) -> str | None:
        match = re.search(pattern, xml)
        return match.group(1) if match else None

    return {
        "package": grab(r'package="([^"]+)"'),
        "versionCode": grab(r'android:versionCode="([^"]+)"'),
        "versionName": grab(r'android:versionName="([^"]+)"'),
    }


def read_ipa_info(ipa: Path) -> dict:
    """The Info.plist of the single .app inside an IPA, without unpacking it."""
    with zipfile.ZipFile(ipa) as archive:
        plists = [
            name for name in archive.namelist()
            if name.startswith("Payload/") and name.endswith(".app/Info.plist")
        ]
        if len(plists) != 1:
            raise ValueError(f"expected exactly one Payload/*.app/Info.plist, found {plists}")
        return plistlib.loads(archive.read(plists[0]))


# ── shell helpers ────────────────────────────────────────────────────────────


def run(cmd: list[str], *, capture: bool = False) -> subprocess.CompletedProcess:
    print(f"  $ {' '.join(cmd)}")
    return subprocess.run(cmd, cwd=str(ROOT), text=True, capture_output=capture)


def preflight(platform: str) -> list[str]:
    """Everything that must be true before a build starts. Returns problems."""
    problems: list[str] = []
    version = version_from_conf(TAURI_CONF.read_text(encoding="utf-8"))

    for label, path, pattern in [
        ("package.json", PACKAGE_JSON, r'"version"\s*:\s*"([^"]+)"'),
        ("src-tauri/Cargo.toml", CARGO_TOML, r'(?m)^version\s*=\s*"([^"]+)"'),
    ]:
        match = re.search(pattern, path.read_text(encoding="utf-8"))
        found = match.group(1) if match else None
        if found != version:
            problems.append(f"{label} says {found!r} but tauri.conf.json says {version!r}")

    for script, label in [
        ("fix-ios-project.py", "iOS project.yml"),
        ("fix-android-project.py", "Android project patches"),
    ]:
        result = subprocess.run(
            [sys.executable, str(ROOT / "scripts" / script), "--check"],
            cwd=str(ROOT), text=True, capture_output=True,
        )
        print(f"  - {label}: {'ok' if result.returncode == 0 else 'DRIFTED'}")
        if result.returncode != 0:
            problems.append(f"{label} drifted - run: python3 scripts/{script}")

    stub = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "setup-pro.py"), "--check"],
        cwd=str(ROOT), text=True, capture_output=True,
    )
    if "COMMUNITY STUB" not in (stub.stdout + stub.stderr):
        problems.append(
            "the Pro crypto sources are installed - this script cuts Community "
            "builds (undo with: python3 scripts/setup-pro.py --revert)"
        )

    if platform in ("android", "all"):
        if not (GEN_ANDROID / "keystore.properties").is_file():
            problems.append(
                "src-tauri/gen/android/keystore.properties is missing - the AAB "
                "would come out UNSIGNED (restore from ~/Keys/visualtalk-play/)"
            )
        if shutil.which("bundletool") is None:
            problems.append("bundletool not on PATH - cannot verify the AAB manifest")

    if platform in ("ios", "all"):
        if shutil.which("codesign") is None:
            problems.append("codesign not available - iOS verification needs macOS")
        if not (ROOT / "src-tauri" / "gen" / "apple").is_dir():
            problems.append("src-tauri/gen/apple missing - run: pnpm ios:init")

    return problems


def verify_android(version: str, bundle_id: str, version_code: int) -> dict:
    """Fail loudly unless the built AAB is exactly the one we asked for."""
    if not AAB_BUILT.is_file():
        raise ValueError(f"AAB not found: {AAB_BUILT}")
    result = run(["bundletool", "validate", f"--bundle={AAB_BUILT}"], capture=True)
    if result.returncode != 0:
        raise ValueError(f"bundletool validate failed:\n{result.stdout}\n{result.stderr}")

    dump = run(["bundletool", "dump", "manifest", f"--bundle={AAB_BUILT}"], capture=True)
    manifest = parse_android_manifest(dump.stdout)
    if manifest["package"] != bundle_id:
        raise ValueError(f"AAB package {manifest['package']!r} != {bundle_id!r}")
    if manifest["versionName"] != version:
        raise ValueError(f"AAB versionName {manifest['versionName']!r} != {version!r}")
    if manifest["versionCode"] != str(version_code):
        raise ValueError(f"AAB versionCode {manifest['versionCode']!r} != {version_code}")

    signed = run(["jarsigner", "-verify", str(AAB_BUILT)], capture=True)
    if "jar verified" not in (signed.stdout + signed.stderr):
        raise ValueError(f"jarsigner did not verify the AAB:\n{signed.stdout}\n{signed.stderr}")

    certs = run(["jarsigner", "-verify", "-verbose", "-certs", str(AAB_BUILT)], capture=True)
    signer = next(
        (line.strip() for line in (certs.stdout + certs.stderr).splitlines() if "CN=" in line),
        "unknown",
    )
    return {
        "path": str(AAB_BUILT),
        "bytes": AAB_BUILT.stat().st_size,
        "sha256": sha256_file(AAB_BUILT),
        "package": manifest["package"],
        "versionCode": manifest["versionCode"],
        "versionName": manifest["versionName"],
        "signer": signer,
        "bundletool": "validate OK",
        "jarsigner": "jar verified.",
    }


def verify_ios(version: str, bundle_id: str) -> dict:
    """Info.plist + signature checks for the built IPA."""
    if not IPA_BUILT.is_file():
        raise ValueError(f"IPA not found: {IPA_BUILT}")
    info = read_ipa_info(IPA_BUILT)
    if info.get("CFBundleIdentifier") != bundle_id:
        raise ValueError(
            f"IPA CFBundleIdentifier {info.get('CFBundleIdentifier')!r} != {bundle_id!r}"
        )
    for key in ("CFBundleShortVersionString", "CFBundleVersion"):
        if info.get(key) != version:
            raise ValueError(f"IPA {key} {info.get(key)!r} != {version!r}")

    with tempfile.TemporaryDirectory(prefix="vt-ipa-") as tmp:
        with zipfile.ZipFile(IPA_BUILT) as archive:
            app_entries = [
                name for name in archive.namelist()
                if name.startswith("Payload/") and ".app/" in name
            ]
            archive.extractall(tmp, members=app_entries)
        apps = list(Path(tmp, "Payload").glob("*.app"))
        if len(apps) != 1:
            raise ValueError(f"expected one .app inside the IPA, found {apps}")
        app = apps[0]
        details = run(["codesign", "-dv", "--verbose=2", str(app)], capture=True)
        text = details.stdout + details.stderr
        authority = next(
            (line.split("=", 1)[1] for line in text.splitlines() if line.startswith("Authority=")),
            None,
        )
        team = next(
            (line.split("=", 1)[1] for line in text.splitlines() if line.startswith("TeamIdentifier=")),
            None,
        )
        entitlements = run(["codesign", "-d", "--entitlements", ":-", str(app)], capture=True)
        get_task_allow_false = re.search(
            r"<key>get-task-allow</key>\s*<false/>", entitlements.stdout
        ) is not None

    if not authority or "Apple Distribution" not in authority:
        raise ValueError(f"IPA is not signed with an Apple Distribution identity (got {authority!r})")
    if not get_task_allow_false:
        raise ValueError("IPA entitlements do not say get-task-allow=false - not a distribution build")

    return {
        "path": str(IPA_BUILT),
        "bytes": IPA_BUILT.stat().st_size,
        "sha256": sha256_file(IPA_BUILT),
        "CFBundleIdentifier": info.get("CFBundleIdentifier"),
        "CFBundleShortVersionString": info.get("CFBundleShortVersionString"),
        "CFBundleVersion": info.get("CFBundleVersion"),
        "MinimumOSVersion": info.get("MinimumOSVersion"),
        "ITSAppUsesNonExemptEncryption": info.get("ITSAppUsesNonExemptEncryption"),
        "authority": authority,
        "team": team,
        "get_task_allow_false": True,
    }


def stage(source: Path, directory: Path, name: str, *, backups: bool) -> Path:
    """Copy to product-release/<dir>/<name> (+ ~/Backups) and check the copy."""
    directory.mkdir(parents=True, exist_ok=True)
    target = directory / name
    shutil.copy2(source, target)
    digest = sha256_file(source)
    if sha256_file(target) != digest:
        raise ValueError(f"copy mismatch: {target}")
    print(f"  -> {target.relative_to(ROOT)}  ({digest[:12]}...)")
    if backups:
        BACKUPS.mkdir(parents=True, exist_ok=True)
        backup = BACKUPS / name
        shutil.copy2(source, backup)
        if sha256_file(backup) != digest:
            raise ValueError(f"backup mismatch: {backup}")
        print(f"  -> {backup}")
    return target


def markdown_block(version: str, artifacts: dict) -> str:
    """Paste-ready §Artifacts text for docs/release-notes-<version>.md."""
    lines = [f"### Artifacts — {version}, cut {artifacts['cut_at']} by cut-mobile-release.py", ""]
    android = artifacts.get("android")
    if android:
        lines += [
            f"- **`product-release/play/{artifacts['aab_name']}`** (+ `~/Backups/`)",
            f"  — **{android['bytes']:,} B**, SHA-256 `{android['sha256']}`",
            f"  — `bundletool validate` OK; manifest `{android['package']}` / "
            f"**{android['versionCode']}** / **{android['versionName']}**; "
            f"`jarsigner -verify` → {android['jarsigner']} ({android['signer']})",
        ]
    ios = artifacts.get("ios")
    if ios:
        lines += [
            f"- **`product-release/ios/{artifacts['ipa_name']}`** (+ `~/Backups/`)",
            f"  — **{ios['bytes']:,} B**, SHA-256 `{ios['sha256']}`",
            f"  — `{ios['CFBundleIdentifier']}` / "
            f"CFBundleShortVersionString **{ios['CFBundleShortVersionString']}** / "
            f"CFBundleVersion **{ios['CFBundleVersion']}** / minOS "
            f"{ios['MinimumOSVersion']} / ITSAppUsesNonExemptEncryption = "
            f"{str(ios['ITSAppUsesNonExemptEncryption']).lower()}",
            f"  — codesign: **{ios['authority']}**, team `{ios['team']}`, "
            f"`get-task-allow=false`",
        ]
    return "\n".join(lines)


def selftest() -> int:
    checks = 0

    assert version_from_conf('{"version": "3.6.1"}') == "3.6.1"
    assert bundle_id_from_conf('{"identifier": "com.katebg.visualtalk"}') == "com.katebg.visualtalk"
    checks += 2

    for version, expected in [("3.6.1", 3060100), ("3.6.0", 3060000), ("3.4.2", 3040200), ("4.0.0", 4000000)]:
        got = play_version_code(version)
        assert got == expected, (version, got, expected)
        checks += 1

    assert aab_name("3.6.1", 3060100) == "VisualTalk-3.6.1-3060100-universal-signed.aab"
    assert ipa_name("3.6.1", "com.katebg.visualtalk") == "VisualTalk-3.6.1-com.katebg.visualtalk.ipa"
    checks += 2

    manifest = parse_android_manifest(
        '<manifest package="com.katebg.visualtalk" android:versionCode="3060100" '
        'android:versionName="3.6.1"></manifest>'
    )
    assert manifest == {
        "package": "com.katebg.visualtalk",
        "versionCode": "3060100",
        "versionName": "3.6.1",
    }
    assert parse_android_manifest("<manifest/>") == {
        "package": None, "versionCode": None, "versionName": None,
    }
    checks += 2

    with tempfile.TemporaryDirectory() as tmp:
        sample = Path(tmp, "a.bin")
        sample.write_bytes(b"visualtalk")
        assert sha256_file(sample) == hashlib.sha256(b"visualtalk").hexdigest()
        checks += 1

    print(f"selftest: {checks} checks passed")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Cut, verify and stage the Android AAB and iOS IPA.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--platform", choices=("all", "android", "ios"), default="all")
    parser.add_argument("--skip-build", action="store_true",
                        help="verify and stage whatever is already built")
    parser.add_argument("--no-backups", action="store_true",
                        help="do not copy to ~/Backups")
    parser.add_argument("--selftest", action="store_true")
    args = parser.parse_args()

    if args.selftest:
        return selftest()

    conf_text = TAURI_CONF.read_text(encoding="utf-8")
    version = version_from_conf(conf_text)
    bundle_id = bundle_id_from_conf(conf_text)
    code = play_version_code(version)
    print(f"VisualTalk {version} (Android versionCode {code}) — platform: {args.platform}")

    print("preflight:")
    problems = preflight(args.platform)
    for problem in problems:
        print(f"  x {problem}")
    if problems:
        print("\npreflight failed — nothing was built.")
        return 1

    if not args.skip_build:
        print("build:")
        if args.platform in ("android", "all"):
            if run(["pnpm", "android:build:aab"]).returncode != 0:
                print("Android build failed", file=sys.stderr)
                return 1
        if args.platform in ("ios", "all"):
            if run(["pnpm", "ios:build:store"]).returncode != 0:
                print("iOS build failed", file=sys.stderr)
                return 1

    print("verify + stage:")
    artifacts: dict = {"version": version, "version_code": code, "bundle_id": bundle_id}
    try:
        if args.platform in ("android", "all"):
            artifacts["android"] = verify_android(version, bundle_id, code)
            artifacts["aab_name"] = aab_name(version, code)
            stage(AAB_BUILT, PLAY_DIR, artifacts["aab_name"], backups=not args.no_backups)
        if args.platform in ("ios", "all"):
            artifacts["ios"] = verify_ios(version, bundle_id)
            artifacts["ipa_name"] = ipa_name(version, bundle_id)
            stage(IPA_BUILT, IOS_DIR, artifacts["ipa_name"], backups=not args.no_backups)
    except ValueError as error:
        print(f"x {error}", file=sys.stderr)
        return 1

    from datetime import datetime, timezone
    artifacts["cut_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    PRODUCT_RELEASE.mkdir(parents=True, exist_ok=True)
    manifest_path = PRODUCT_RELEASE / f"release-{version}-artifacts.json"
    manifest_path.write_text(json.dumps(artifacts, indent=2) + "\n", encoding="utf-8")
    print(f"\nmanifest: {manifest_path.relative_to(ROOT)}")
    print(f"\n--- paste into docs/release-notes-{version}.md ---\n")
    print(markdown_block(version, artifacts))
    print(
        "\nNext (manual, see docs/mobile-release-runbook.md): "
        "Play Console closed-testing upload + Play copy; Transporter delivery, "
        "ASC version record, What's New and submit for review."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())




