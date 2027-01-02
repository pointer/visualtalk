#!/usr/bin/env python3
"""Render site/downloads/index.html from a GitHub Release's assets.

Why this exists
---------------
The desktop installers are published as GitHub Release assets (release.yml on a
`v*` tag). A hand-written download page drifts the moment a release is rebuilt,
so this script regenerates the page from the release itself: asset names, sizes
and SHA-256 sums are computed by downloading each asset, never typed.

Usage
-----
    python3 scripts/build-downloads-page.py --tag v3.3.43

Uses the `gh` CLI when it is installed and logged in, and otherwise falls back to
the public REST API - the repository is public, so release metadata and asset
downloads are both readable anonymously and no GitHub login is needed to cut a
release. Writes <out> (default site/downloads/index.html) plus a sibling
SHA256SUMS.txt. Exits non-zero when the release has no assets yet (CI still
running) so it cannot publish an empty page.

The page states signing status explicitly and does not guess: pass
--macos-signing notarized|ad-hoc and --windows-signing unsigned|signed so the
warnings match reality. Defaults are the honest pessimistic ones.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

PLATFORM_HINTS = (
    ("macOS (Apple Silicon)", lambda n: n.endswith(".dmg") and "aarch64" in n),
    ("macOS (Intel)", lambda n: n.endswith(".dmg") and ("x64" in n or "x86" in n)),
    ("Windows (x64)", lambda n: n.endswith(".msi") or n.endswith(".exe")),
    ("Linux (x64)", lambda n: n.endswith((".AppImage", ".deb", ".rpm"))),
    ("Self-hosted server stack", lambda n: n.startswith("visualtalk-server-") and n.endswith(".zip")),
)


def repo_slug() -> str:
    """`owner/repo`, read from the git remote so a fork regenerates its own page."""
    url = subprocess.run(
        ["git", "config", "--get", "remote.origin.url"],
        capture_output=True, text=True, check=True, cwd=ROOT,
    ).stdout.strip()
    # Normalising ":" to "/" makes the ssh form (git@github.com:owner/repo.git)
    # parse the same way as the https form.
    parts = url.replace(":", "/").rstrip("/").split("/")
    if len(parts) < 2:
        raise SystemExit(f"Could not read owner/repo from the git remote: {url!r}")
    return f"{parts[-2]}/{parts[-1].removesuffix('.git')}"


def release_assets_rest(tag: str) -> list[dict]:
    """Release assets over the public REST API, with no authentication.

    The repository is public, so both the release metadata and the asset downloads
    are readable anonymously (GitHub allows 60 such requests/hour per IP, and one
    release costs one request plus a download per asset whose digest is missing).
    `gh` is still preferred when it is installed and logged in; this exists so
    regenerating the downloads page never depends on a GitHub login being present
    on whichever machine is cutting the release.
    """
    request = urllib.request.Request(
        f"https://api.github.com/repos/{repo_slug()}/releases/tags/{tag}",
        headers={"Accept": "application/vnd.github+json", "User-Agent": "visualtalk-downloads-page"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        data = json.loads(response.read().decode())
    # `browser_download_url` is what gh reports as an asset's `url`.
    return [
        {"name": a["name"], "url": a["browser_download_url"], "size": a["size"],
         "digest": a.get("digest") or ""}
        for a in data.get("assets", [])
    ]


def normalize(raw: list[dict]) -> list[dict]:
    assets = []
    for a in raw:
        digest = (a.get("digest") or "")
        assets.append({
            "name": a["name"],
            "url": a["url"],
            "size": a["size"],
            # GitHub supplies sha256:<hex> per asset; use it instead of
            # re-downloading tens of MB when present.
            "sha256": digest.removeprefix("sha256:") if digest.startswith("sha256:") else "",
        })
    return assets


def rest_fallback(tag: str) -> list[dict]:
    """Anonymous REST fallback with an actionable message on failure."""
    try:
        return normalize(release_assets_rest(tag))
    except urllib.request.HTTPError as exc:
        if exc.code == 404:
            print(
                f"❌ release {tag} not found (404). Either the tag was never pushed,\n"
                f"   or the release is still a DRAFT: drafts are invisible to anonymous\n"
                f"   API calls and expose no assets until published.\n"
                f"   Sequence: git tag -a {tag} -m \"VisualTalk {tag.lstrip('v')}\" && "
                f"git push origin {tag}\n"
                f"   → wait for CI (~20-30 min) → gh auth login → "
                f"gh release view {tag} --json assets\n"
                f"   → gh release edit {tag} --draft=false → rerun this script.",
                file=sys.stderr,
            )
            raise SystemExit(1)
        if exc.code in (403, 429):
            print(
                f"❌ the REST API refused the request ({exc.code}) — anonymous rate\n"
                f"   limit exhausted? `gh auth login` and rerun.",
                file=sys.stderr,
            )
            raise SystemExit(1)
        raise


def release_assets(tag: str) -> list[dict]:
    try:
        out = subprocess.run(
            ["gh", "release", "view", tag, "--json", "assets,tagName,url"],
            capture_output=True, text=True, check=True,
        ).stdout
    except subprocess.CalledProcessError as exc:
        # Nearly always "gh: not logged in" rather than a missing release; the
        # REST call below distinguishes the two by failing with a 404.
        lines = (exc.stderr or "").strip().splitlines()
        print(f"  gh could not read the release ({lines[0] if lines else exc.returncode});"
              " trying the public REST API", file=sys.stderr)
        return rest_fallback(tag)
    except FileNotFoundError:
        print("  gh is not installed; trying the public REST API", file=sys.stderr)
        return rest_fallback(tag)
    return normalize(json.loads(out).get("assets", []))


def local_server_zip(out_dir: Path, version: str) -> list[dict]:
    """The self-hosted server stack ships WITH the site, not as a GitHub asset.

    `scripts/package-server-stack.py --out-dir site/downloads` builds
    visualtalk-server-<version>.zip from the repo's docker/ files and the Python
    helper, and the how-to links straight to that file. `pnpm cf:site` runs it
    on every deploy (scripts/deploy-cloudflare.py cmd_site), so the zip is
    always current; when it sits next to this page, list it (relative URL,
    computed size + sha256) so a regenerated page keeps the row instead of
    silently dropping the server stack again (the v3.4.4 GitHub release has no
    server-stack asset, so the rendered table was missing it on 2026-12-30).

    Only the zip matching the tag being rendered is listed: after a version
    bump both visualtalk-server-3.4.4.zip and visualtalk-server-3.5.0.zip can
    sit in the folder, and the page must show the release it is for.
    """
    entries = []
    for path in sorted(out_dir.glob(f"visualtalk-server-{version}.zip")):
        entries.append({
            "name": path.name,
            "url": path.name,
            "size": path.stat().st_size,
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        })
    return entries


def sha256_of_url(url: str) -> str:
    # GitHub API asset URLs redirect to the CDN; urllib follows them.
    digest = hashlib.sha256()
    with urllib.request.urlopen(url) as resp:  # release assets only
        for chunk in iter(lambda: resp.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def human(num: float) -> str:
    for unit in ("B", "KiB", "MiB", "GiB"):
        if num < 1024:
            return f"{num:.1f} {unit}"
        num /= 1024
    return f"{num:.1f} TiB"


SIGNING_NOTES = {
    ("notarized", "unsigned"):
        "macOS builds are notarized and stapled, so Gatekeeper opens them normally. "
        "Windows builds are <strong>not code-signed</strong>: SmartScreen will warn "
        "&ldquo;unknown publisher&rdquo;. Verify the SHA-256 below, then choose "
        "&ldquo;More info &rarr; Run anyway&rdquo;.",
    ("ad-hoc", "unsigned"):
        "<strong>The builds are not notarized or code-signed yet.</strong> macOS will "
        "refuse to open the app until you right-click &rarr; Open; Windows SmartScreen "
        "will warn &ldquo;unknown publisher&rdquo;. Always verify the SHA-256 of what "
        "you download against this page.",
}


def render(assets: list[dict], tag: str, macos_signing: str, windows_signing: str) -> str:
    rows = []
    for label, match in PLATFORM_HINTS:
        for a in assets:
            if match(a["name"]):
                rows.append(
                    f"    <tr><td>{label}</td><td><a href=\"{a['url']}\">{a['name']}</a></td>"
                    f"<td>{human(a['size'])}</td><td><code>{a['sha256'][:16]}&hellip;</code></td></tr>"
                )
    note = SIGNING_NOTES.get(
        (macos_signing, windows_signing),
        f"Signing status: macOS={macos_signing}, windows={windows_signing}.",
    )
    sums = "\n".join(f"{a['sha256']}  {a['name']}" for a in assets)
    server = next((a for a in assets
                   if a["name"].startswith("visualtalk-server-") and a["name"].endswith(".zip")), None)
    server_link = (f'<a href="{server["url"]}">{server["name"]}</a> ({human(server["size"])})'
                   if server else '<a href="SHA256SUMS.txt">the server stack zip</a>')
    version = tag.lstrip("v")
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Download VisualTalk {version}</title>
<meta name="description" content="Download VisualTalk {version} Community Edition: macOS, Windows and Linux installers plus the self-hosted server stack, with SHA-256 checksums and signing status.">
<link rel="canonical" href="https://visualtalk.app/downloads/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="VisualTalk">
<meta property="og:title" content="Download VisualTalk {version}">
<meta property="og:description" content="Community Edition installers for the VisualTalk self-hosted video-conferencing client, with SHA-256 checksums and signing status.">
<meta property="og:url" content="https://visualtalk.app/downloads/">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">
{{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "VisualTalk",
  "version": "{version}",
  "operatingSystem": "macOS, Windows, Linux",
  "applicationCategory": "CommunicationApplication",
  "description": "Community Edition installers for the VisualTalk self-hosted video-conferencing client, with sizes, signing status and SHA-256 checksums.",
  "url": "https://visualtalk.app/downloads/",
  "isAccessibleForFree": true,
  "offers": {{ "@type": "Offer", "price": "0", "priceCurrency": "USD" }},
  "publisher": {{ "@type": "Organization", "name": "VisualTalk", "url": "https://visualtalk.app/" }}
}}
</script>
<style>
  :root {{ color-scheme: light dark; }}
  body {{ margin: 0; font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
         color: #1c1c1e; background: #fafafa; }}
  @media (prefers-color-scheme: dark) {{ body {{ color: #f2f2f7; background: #101014; }} a {{ color: #c4a5ff; }} }}
  body > * {{ max-width: 52rem; margin-left: auto; margin-right: auto; padding-left: 1.25rem; padding-right: 1.25rem; }}
  header.site {{ padding-top: 1.5rem; padding-bottom: .75rem; border-bottom: 1px solid #d1d1d6; margin-bottom: 2rem; }}
  @media (prefers-color-scheme: dark) {{ header.site {{ border-color: #3a3a3c; }} }}
  h1 {{ font-size: 2rem; letter-spacing: -.02em; }}
  table {{ border-collapse: collapse; width: 100%; margin: 1.5rem 0; }}
  td, th {{ border: 1px solid #d1d1d6; padding: .5rem .7rem; text-align: left; vertical-align: top; }}
  @media (prefers-color-scheme: dark) {{ td, th {{ border-color: #3a3a3c; }} }}
  code {{ font-size: .85em; }}
  .warn {{ border-left: 4px solid #ec4899; padding: .75rem 1rem; background: rgba(236,72,153,.08); }}
  .start {{ border: 1px solid #d1d1d6; border-radius: 12px; padding: .9rem 1.15rem; margin: 1.25rem 0; }}
  @media (prefers-color-scheme: dark) {{ .start {{ border-color: #3a3a3c; }} }}
  .start p {{ margin: .35rem 0; }}
  .start ul {{ margin: .5rem 0 .35rem; padding-left: 1.15rem; }}
  .start li {{ margin-bottom: .35rem; }}
  .note {{ font-size: .9rem; opacity: .8; }}
  a {{ color: #7c3aed; }}
  pre {{ overflow-x: auto; font-size: .8rem; }}
</style>
</head>
<body>
<header class="site"><nav aria-label="Site"><strong>VisualTalk</strong> &middot; <a href="/">Home</a> &middot; <a href="/downloads/">Downloads</a> &middot; <a href="/how-to/">How to</a> &middot; <a href="/why-tauri/">Why Tauri</a> &middot; <a href="/pro/">Pro</a> &middot; <a href="/privacy">Privacy</a></nav></header>
<main>
  <h1>Download VisualTalk {version}</h1>
  <p>Community Edition. Bring your own LiveKit server; recordings stay on your
     device. By downloading you agree to the <a href="/privacy">privacy policy</a>
     and the EULA shown at first launch.</p>
  <div class="start">
    <p><strong>Start here &mdash; three things you may need</strong></p>
    <ul>
      <li><a href="#installers">VisualTalk for your computer</a> &mdash; pick your
        platform in the table below.</li>
      <li>{server_link} &mdash; the self-hosted server stack: the Docker bundle
        that runs meetings on your own computer.</li>
      <li><a href="/agent/visualtalk-agent.md"><code>visualtalk-agent.md</code></a> &mdash;
        one file for your AI agent: it installs the server, connects the app and
        verifies both.</li>
    </ul>
    <p class="note">On a phone: <a href="https://apps.apple.com/app/visualtalk/id6821962299">App
       Store</a> (iOS 15 or later); Android is in closed testing. First time here?
       <a href="/how-to/">The five-step guide</a>.</p>
  </div>
  <p class="warn">{note}</p>
  <table id="installers">
    <thead>
    <tr><th scope="col">Platform</th><th scope="col">Installer</th><th scope="col">Size</th><th scope="col">SHA-256 (first 16)</th></tr>
    </thead>
    <tbody>
{chr(10).join(rows)}
    </tbody>
  </table>
  <h2>Verify your download</h2>
  <pre>shasum -a 256 &lt;file&gt;             # macOS / Linux
certutil -hashfile &lt;file&gt; SHA256   # Windows</pre>
  <p>Full checksums: <a href="SHA256SUMS.txt">SHA256SUMS.txt</a>.</p>
  <p class="note"><strong>Want to hear about the next release?</strong> Email
     <a href="mailto:support@visualtalk.app?subject=VisualTalk%20release%20notifications">support@visualtalk.app</a>
     &mdash; we read every message ourselves; there is no mailing list, no account
     and no tracker behind this link, and nothing is stored on this site.</p>
  <footer class="note">
    <p>VisualTalk Community Edition is free software under the GNU Affero General Public License v3.0 (AGPL-3.0); its source is public.
       <a href="/pro/">VisualTalk Pro</a> adds end-to-end encrypted chat and files.</p>
    <p>Published by <strong>Miradata</strong>, France &middot; <a href="/about/">About &amp; legal notice</a></p>
    <p>&copy; 2026 VisualTalk &middot; <a href="/privacy">Privacy policy</a> &middot;
       <a href="mailto:support@visualtalk.app">Support</a></p>
  </footer>
</main>
</body>
</html>
<!-- sums
{sums}
-->
"""


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--tag", required=True)
    ap.add_argument("--out", default=str(ROOT / "site" / "downloads" / "index.html"))
    ap.add_argument("--macos-signing", choices=["notarized", "ad-hoc"], default="ad-hoc")
    ap.add_argument("--windows-signing", choices=["signed", "unsigned"], default="unsigned")
    args = ap.parse_args()

    assets = release_assets(args.tag)
    if not assets:
        print(f"❌ release {args.tag} has no assets yet (CI still running?)", file=sys.stderr)
        return 1

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    assets += local_server_zip(out.parent, args.tag.lstrip("v"))
    print(f"▶ collecting hashes for {len(assets)} assets…")
    for a in assets:
        if not a["sha256"]:
            a["sha256"] = sha256_of_url(a["url"])
        print(f"   {a['sha256'][:12]}…  {a['name']}")

    html = render(assets, args.tag, args.macos_signing, args.windows_signing)
    sums = html.split("<!-- sums\n", 1)[1].split("\n-->", 1)[0]
    out.write_text(html, encoding="utf-8")
    (out.parent / "SHA256SUMS.txt").write_text(sums + "\n", encoding="utf-8")
    print(f"✓ wrote {out} and SHA256SUMS.txt")
    return 0


if __name__ == "__main__":
    sys.exit(main())

