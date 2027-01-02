#!/usr/bin/env python3
"""Package the self-hosted server stack as a release artifact.

Produces product-release/visualtalk-server-<version>.zip: the docker/ stack
(compose files, configs, auditable Dockerfile, .env.example), the
livekit-local.py wrapper and a standalone README, laid out exactly like the
repository so the wrapper's path assumptions hold after unzipping.

Why an allowlist and not "zip the docker directory": docker/ also holds the
owner's real docker/.env and binary egress recordings. An allowlist makes it
impossible for either to enter a public artifact, and the script double-checks
by refusing any entry whose name suggests credentials or media.

Images and model weights are deliberately NOT included (they are pulled or
built at runtime); the README says so.

Usage
-----
    python3 scripts/package-server-stack.py                 # version from tauri.conf.json
    python3 scripts/package-server-stack.py --version 3.3.44
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import zipfile
from pathlib import Path

# Windows consoles default to a legacy code page (cp1252 on the run that found
# this), which cannot encode the check/cross markers printed below. The archive
# has already been written by then, so the UnicodeEncodeError only lost the
# checksum line - and made packaging fail on Windows with a traceback. Force
# UTF-8, and replace rather than raise if a console still cannot show a marker.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[1]

# Repo-relative paths that go into the bundle, verbatim.
ALLOWLIST = (
    "docker/docker-compose.yml",
    "docker/compose.host.yml",
    "docker/livekit.yaml",
    "docker/egress.yaml",
    "docker/Dockerfile",
    "docker/.env.example",
    "scripts/livekit-local.py",
    # The shared terminal look (colour, wrapping, the publisher line). Required:
    # livekit-local.py imports it; without it the wrapper falls back to plain
    # `[livekit]` lines, but the bundle should carry the real thing.
    "scripts/cli_style.py",
    # Guest token issuer (opt-in `issuer` profile). The compose file builds it
    # from the repository root as context, so the pnpm workspace files its
    # Dockerfile copies must ship too — without them `docker compose build`
    # fails for everyone who unpacks this bundle.
    "packages/guest-token-issuer/Dockerfile",
    "packages/guest-token-issuer/package.json",
    "packages/guest-token-issuer/src/server.js",
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
)

# Rendered from this template into the bundle's top-level README.md.
README_TEMPLATE = "docker/bundle-readme.md"
# Shipped at the top level of the bundle too: the same file the site serves at
# /agent/visualtalk-agent.md, so one download carries the stack and the runbook
# an AI agent executes (the user hands it to the agent unchanged).
AGENT_RUNBOOK = "site/agent/visualtalk-agent.md"

FORBIDDEN_FRAGMENTS = ("recordings", ".env", "secret", "credential", ".mp4", ".json.sidecar")


def version_from_conf() -> str:
    conf = json.loads((ROOT / "src-tauri" / "tauri.conf.json").read_text())
    return conf["version"]


def is_safe(name: str) -> bool:
    lowered = name.lower()
    if lowered.endswith(".env.example"):
        return True  # the template, not credentials
    return not any(frag in lowered for frag in FORBIDDEN_FRAGMENTS)


def _write_entry(zf: zipfile.ZipFile, arcname: str, data: bytes) -> None:
    """Add one entry with a fixed timestamp and mode, so rebuilds are byte-identical.

    `zf.writestr(name, str)` stamps the entry with the *current* time and
    `zf.write` copies the source file's mtime; either way every rebuild changed
    the archive's SHA-256, so the downloads page and SHA256SUMS.txt disagreed
    with the file `pnpm cf:site` had just uploaded (caught 2026-12-30, when
    cf:site started rebuilding the zip on every deploy).
    """
    info = zipfile.ZipInfo(arcname, date_time=(1980, 1, 1, 0, 0, 0))
    info.compress_type = zipfile.ZIP_DEFLATED
    info.external_attr = 0o644 << 16
    zf.writestr(info, data)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--version", default=None)
    ap.add_argument("--out-dir", default=str(ROOT / "product-release"))
    args = ap.parse_args()

    version = args.version or version_from_conf()
    top = f"visualtalk-server-{version}"
    out = Path(args.out_dir) / f"{top}.zip"
    out.parent.mkdir(parents=True, exist_ok=True)

    readme = (ROOT / README_TEMPLATE).read_text().replace("{{VERSION}}", version)

    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
        _write_entry(zf, f"{top}/README.md", readme.encode("utf-8"))
        runbook = ROOT / AGENT_RUNBOOK
        if runbook.is_file():
            _write_entry(zf, f"{top}/visualtalk-agent.md", runbook.read_bytes())
        for rel in ALLOWLIST:
            src = ROOT / rel
            if not src.is_file():
                print(f"❌ missing from repo: {rel}", file=sys.stderr)
                return 1
            arcname = f"{top}/{rel}"
            if not is_safe(arcname):
                print(f"❌ refused (looks like credentials/media): {arcname}", file=sys.stderr)
                return 1
            _write_entry(zf, arcname, src.read_bytes())
        names = zf.namelist()

    # Belt and braces: re-open and scan what actually landed in the archive.
    with zipfile.ZipFile(out) as zf:
        for name in zf.namelist():
            if not is_safe(name):
                out.unlink(missing_ok=True)
                print(f"❌ archive contained forbidden entry {name}; deleted", file=sys.stderr)
                return 1
        names = zf.namelist()

    digest = hashlib.sha256(out.read_bytes()).hexdigest()
    print(f"✓ {out} ({out.stat().st_size / 1024:.1f} KiB, {len(names)} entries)")
    print(f"  sha256 {digest}")
    for name in sorted(names):
        print(f"    {name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
