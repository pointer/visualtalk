# On-prem LiveKit with remote mobile guests

How to run meetings on a LiveKit server that lives on the company network while
participants join from their phones, anywhere.

Companion documents: `docker/README.md` (the local stack itself),
`docs/field-trial-runbook.md` (guests *on site*, same Wi-Fi),
`docs/handover/2026-12-24-qr-invite-physical-test.md` (the two-client device
test), `docs/agent-playbook.md` §6.4 (trap catalogue), and the
`livekit_preflight` dev tool in `src-tauri/examples` — §7 of this document as a
single command.

This document is the **operational** half of a capability the project treats as
its headline: [ADR 0020](decisions/0020-on-prem-appliance.md) records why "your
server, in your building, their phones" is the differentiator, and what it will
take to productise.

---

## 1. The model: two doors, one key

An invitation is not one connection, it is **two**, and they fail differently:

```
        phone                                   company network
   ┌──────────────┐   ① SIGNALLING (WebSocket, wss://)   ┌───────────────┐
   │ VisualTalk   │ ──────────────────────────────────▶ │ LiveKit       │
   │              │   ② MEDIA (WebRTC: UDP, or TURN)    │ livekit:7880  │
   │              │ ◀──────────────────────────────────▶│ media 7881/82 │
   └──────────────┘                                      └───────────────┘
              the invite token is the key to the ROOM — not to either door
```

- **Door ①, signalling**: a plain WebSocket over TCP/TLS. If it cannot be
  reached, the app never gets as far as the meeting — and the server log stays
  **completely empty**, because nobody arrived to authenticate.
- **Door ②, media**: WebRTC. If it cannot be established, the guest *does* join
  (the log shows a session) and then the app reports
  `could not establish pc connection`. Nothing flows.

Because the doors fail in opposite ways, a LAN-only setup "half works" in a way
that looks like a broken app: open door ① by forwarding a port, and the failure
merely moves from silence to a red banner.

---

## 2. Glossary

**Network layer**

| Term | Meaning |
| --- | --- |
| **Public IP** | The address the internet sees for the company's connection. Usually one, shared by everyone behind it. |
| **Private address** (RFC 1918) | `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`. Routable only inside the LAN — what an office LiveKit server normally has. |
| **NAT** | Router translation between private addresses and the public one. Outbound connections work; **inbound ones need a forward**. |
| **CGNAT** (carrier-grade NAT) | The mobile carrier does NAT for thousands of phones. From the server's side the phone has no reachable address at all — this is why direct media often fails on cellular. |
| **Hairpin NAT** (NAT loopback) | A device *inside* the LAN reaching the public name and having to come back in. Frequently unsupported, which makes "works on cellular, fails in the office" possible. |
| **Port forward** | Explicit router rule: `public:7882/udp → 172.16.0.x:7882`. A firewall rule alone is not enough. |
| **Reverse proxy / TLS termination** | Caddy/nginx in front of LiveKit, holding the certificate and forwarding WebSocket upgrades to `127.0.0.1:7880`. |
| **A record** | DNS entry mapping `livekit.example.com` to the public IP. Needed for a certificate. |
| **VPN / mesh** (WireGuard, Tailscale, OpenVPN) | Gives the phone a *route into* the LAN, so the private address becomes reachable without publishing anything. |

**WebRTC layer**

| Term | Meaning |
| --- | --- |
| **ICE** | The negotiation that finds a working pair of addresses for media, by trying several and keeping the first that answers. |
| **Candidate** | One address the client or server offers to try. Three flavours: `host`, `srflx`, `relay`. |
| **host** | My own address as I know it (e.g. `172.16.0.14`). |
| **srflx** (server-reflexive) | "How the internet sees me", learned via STUN. |
| **relay** | A TURN server carrying the traffic for me. |
| **STUN** | A question: *what is my public address?* Discovery only — it never carries media. |
| **TURN** | A relay: *send my media through you*. The fallback that survives CGNAT and strict firewalls. Costs bandwidth on the relay. |
| **DTLS-SRTP** | Encryption of the media streams themselves. Unrelated to TLS on the signalling door. |
| **SDP** | The text offer/answer describing codecs and candidates. Only interesting when reading logs. |
| **SFU** | Selective Forwarding Unit — LiveKit's role: each participant sends one stream, the server forwards it to everyone else. |

**LiveKit / VisualTalk layer**

| Term | Meaning |
| --- | --- |
| **`node_ip`** | The address LiveKit **advertises to clients** as its media address. A private value here is unreachable from outside — the classic failure. |
| **`use_external_ip`** | Let LiveKit discover the public address via STUN and advertise that instead. Required for a published server. |
| **mux port** | One UDP port (`7882`) carrying all media, instead of a 10 000-port range. Easier to forward. |
| **ICE-TCP** (`7881/tcp`) | Media over TCP for networks that block UDP entirely. Slower, better than nothing. |
| **room** | The meeting. LiveKit auto-creates it on the first join and deletes it when empty. |
| **token (JWT)** | The credential inside the invitation: which room, which identity, until when. |
| **invite link** | `visualtalk://join?room=…&url=…&token=…` — the **URL is baked in at creation time**, which is why server changes invalidate old links. |
| **QR invite** | The same link as a picture, minted on demand with a **one-hour** lifetime (ADR 0019). |
| **re-mint** | Issue a new invitation after the server URL or credentials change. Old ones never come back to life. |

**Platform layer**

| Term | Meaning |
| --- | --- |
| **TLS / `wss://`** | Encrypted WebSocket. Mandatory for a public server. |
| **ATS** (iOS) | App Transport Security: blocks cleartext to any non-localhost host, IPs included. VisualTalk ships `NSAllowsArbitraryLoads` since [ADR 0021](decisions/0021-ios-cleartext-self-hosted-servers.md); iOS builds before it refuse `ws://` LAN and tailnet servers with an opaque "Load failed" — which is exactly what the 2026-12-26 field test hit. |
| **Cleartext** (Android) | `ws://` / `http://`. Blocked by default for `targetSdk ≥ 28`; **the exception is in the tree since 2027-01-02** (ADR 0021's Android follow-up: `scripts/fix-android-project.py` flips `manifestPlaceholders["usesCleartextTraffic"]` to `true` in `defaultConfig` — Android's network-security-config cannot express CIDR ranges, so it is the same blanket permit iOS makes). It reaches phones only with the next Android build: a Play build older than that still refuses private/tailnet `ws://` and needs `wss://`. |

---

## 3. Mnemonics

Five phrases that encode this document, short enough to recall while staring at
a log.

1. **"Two doors, one key."**
   Signalling and media are separate; the token opens the room, not the doors.
   Fixing one door never fixes the other.

2. **"Public name, private pipe."**
   The *name* in the invitation (`wss://livekit.example.com`) must resolve and be
   trusted by anyone; the *pipe* (media) may stay private — provided a relay
   exists.

3. **"N-T-P-T: Name, Transport, Path, Relay."**
   The diagnostic order, cheapest first: DNS+TLS → TCP ports → UDP/ICE → TURN.
   Never debug out of order; tuning TURN on a broken DNS record is wasted time.

4. **"Silence = Signalling; half a session = Stream."**
   Empty server log → the phone never arrived (door ①). Session opened, then
   `could not establish pc connection` → media never flowed (door ②).

5. **"Links are Locked to their Location."**
   Both `L`s. Change the server URL → every link already sent is dead. Re-mint,
   re-send, and only then ask people to retry.

For the relay: **"STUN asks, TURN carries."**

---

## 4. Choose a shape

| | **A. Publish the server** | **B. VPN / mesh** |
| --- | --- | --- |
| What you build | DNS + certificate + reverse proxy + port forwards + TURN | Nothing on the server: give phones a VPN client |
| Guest experience | Tap the link, anywhere | Tap the link **after** enabling the VPN |
| Server exposure | On the public internet | None |
| Effort | Days (plus monitoring) | Hours, if a VPN already exists |
| Works on cellular | Yes, with TURN | Yes — the VPN carries media |
| Good for | Customers, contractors, mixed audiences | Employees with company-managed devices |

Both are legitimate. Pick **B** when the audience is staff and a VPN already
exists; pick **A** when you cannot require a VPN from the guest.

**One command does the whole choice** — `python3 scripts/onprem-install.py plan`
prints what would happen on this PC and `… run` does it: an operational VPN
tunnel → Path B; none → it offers Tailscale (interactive default) or WireGuard
(the unattended default — no account, no browser sign-in), installs Docker if
missing, writes `docker/.env` for the private path (`LIVEKIT_BIND_ADDR=0.0.0.0`,
`LIVEKIT_NODE_IP=<VPN address>`), **restarts the stack when it is already
running** (`livekit-local.py restart` = `up --force-recreate`, so the new
address actually reaches the server; the profiles a running stack was started
with — `--recording`, `--messaging`, `--issuer` — are re-applied, because both
verbs pass `--remove-orphans` and naming only the defaults would delete a live
egress container), starts it otherwise, verifies it, prints the three values to
paste into VisualTalk (the same `LIVEKIT_URL=ws://<VPN address>:7880` /
`KEY` / `SECRET` block `creds` prints), installs the VisualTalk desktop app, and
prints the phone handout (the steps no script can run for a guest). **When it
cannot do its part** — `docker/.env` not writable, restart failed — it prints the
how-to's by-hand route instead of stopping silently: both `docker/.env` keys, the
restart command, the `ws://<address>:7880` URL for the app and "create new
invitations". **Nothing asks for the two addresses any more:** the VPN's
assigned IP is read from the tunnel itself, and the WireGuard endpoint (public
IP) is detected — router UPnP, then STUN, then HTTPS echo — with admin rights
also covering the tunnel start, the firewall rules and the UPnP port forward.
`livekit-local.py creds` prints the advertised address as `LIVEKIT_URL` once
`LIVEKIT_BIND_ADDR`/`LIVEKIT_NODE_IP` are set (loopback stacks keep printing
`ws://localhost:7880`): the app's URL is embedded in every invitation, so
`localhost` there mints links no phone can open.

**The look** comes from `scripts/cli_style.py`, shared by the wizard, the wrapper
and the three helper scripts: a header (`VisualTalk · on-prem installer`, the app
version, and the publisher line `Published by Miradata, France.` — the same
string as every site footer), `Step n/6 · title` headings,
coloured `✓ ▲ ✗` with wrapped text, a boxed *Ready* summary, and a closing
publisher line. It is applied only when a terminal is attached: piped, redirected,
`NO_COLOR=1`, `TERM=dumb` or `--no-color` output is the plain text the scripts
always printed, and payloads (credentials, `--handout` files, clipboard blocks,
configs, QR art) are never decorated. A Windows console that refuses ANSI gets
plain text with ASCII markers.

---

## 5. Path A — publish the server (runbook)

Order matters; every step is verifiable on its own.

1. **Name.** `A` record `livekit.example.com` → the public IP.
   *Check:* `dig +short livekit.example.com` returns it.
2. **Certificate / TLS termination.** Caddy or nginx in front, proxying the
   WebSocket upgrade for `/rtc` to `127.0.0.1:7880`. Two settings are always
   forgotten: the `Upgrade`/`Connection` headers, and a **long read timeout** —
   an hour, not 60 s, because a meeting is one long-lived socket.
   *Check:* `curl -sI https://livekit.example.com/rtc` answers. Any HTTP status
   proves DNS + TLS + proxy; a timeout proves they are not there yet.
3. **Ports.** Inbound: `443/tcp` (proxy), `7881/tcp` (ICE-TCP), `7882/udp`
   (media mux). If you would rather forward a UDP *range*, prefer TURN on `443`.
4. **Advertise the public address.** `use_external_ip: true` in the LiveKit
   config — the repo's `docker/livekit.yaml` sets it to `false` on purpose, it is
   a dev loop. Without this, ICE hands the phone `172.16.0.x` and media dies.
   *Caveat:* office clients then reach the public name too, so **hairpin NAT**
   must work (§8).
5. **Turn relay** — the step most often skipped. Enable TURN (LiveKit ships a
   built-in TURN service; coturn is the classic alternative), reachable on
   `443/tcp` with TLS. This is what rescues phones behind CGNAT.
6. **App settings.** Settings → LiveKit: `wss://livekit.example.com` plus the
   server's API key/secret. `wss://` is not optional — see the platform glossary.
7. **Re-mint invitations.** Every previously issued link carried the old URL and
   is permanently dead.
8. **Verify from cellular**, not from the office (§7).

*Executable:* `python3 scripts/onprem-path-a-publish.py plan` prints these steps
with the check that proves each, `… artifacts --host livekit.example.com` writes
the §11 files, and `… check wss://livekit.example.com` walks the §7 ladder with
the Path A guards (`wss://` required, a private address is a failure, certificate
expiry reported).

> Never expose this repository's `docker/` stack as-is: it uses `devkey`, has no
> TURN, no TLS, and `auto_create` rooms. It is a development loop.

---

## 6. Path B — VPN / mesh (runbook)

1. Issue VPN profiles (WireGuard, Tailscale, OpenVPN) to the phones.
2. Ensure the profile **routes the LiveKit subnet** — many corporate mobile
   clients route only specific "internal" ranges by default.
3. Keep Settings → LiveKit at the private URL (`ws://172.16.0.x:7880`) and
   re-mint invitations only if that address changed.
4. **Verify**: phone on cellular, **with the VPN on** → join → the server log
   shows a session and `connectionType: udp`.
5. Give support one sentence: *"Turn on the company VPN before tapping the
   invitation."*

*Executable:* `python3 scripts/onprem-path-b-vpn.py plan` prints these steps plus
the two `docker/.env` knobs the repo stack needs before a phone can arrive
(`LIVEKIT_BIND_ADDR=0.0.0.0`, `LIVEKIT_NODE_IP=<LAN address>` — both loopback by
default), and `… check ws://172.16.0.x:7880` proves the private endpoint answers
from this machine and flags a loopback bind or advertised address.

Worth stating in a policy note: nothing is published, no certificate to renew,
no TURN to size, and the attack surface stays inside the VPN.

### WireGuard only (multiple guests)

A customer who declines Tailscale runs the same Path B on a self-owned WireGuard
tunnel. The wizard writes the server config and the first profile; the peer store
adds everyone else:

```bash
python3 scripts/onprem-install.py run --vpn wireguard --endpoint <public-ip-or-host>
python3 scripts/onprem-wireguard.py list                    # the peers that exist
python3 scripts/onprem-wireguard.py add --name guest-2      # next free /32 + its profile
python3 scripts/onprem-wireguard.py qr --name guest-2       # the phone scans it (needs qrencode)
python3 scripts/onprem-wireguard.py revoke --name guest-2   # wg syncconf — no meeting dropped
```

- **One profile = one device.** Two phones importing the same `wg-client.conf`
  share a public key, and WireGuard keeps one endpoint per key — the tunnel flaps
  between them. Add a peer per guest (`10.44.0.2`, `.3`, …) instead.
- **`--vpn wireguard` never falls back to Tailscale.** That flag probes WireGuard
  first, and an already-up `wg` tunnel is *reused*: keys are not regenerated, so
  the profiles already handed out keep working.
- **No endpoint to type (since 2026-12-30).** `--endpoint` is optional: the
  wizard detects the public IPv4 itself — router UPnP IGD
  `GetExternalIPAddress` first, then STUN, then HTTPS echo services — and
  **refuses a CGNAT (`100.64.0.0/10`) or private answer** with the reason
  instead of writing a profile phones cannot dial. `--endpoint <public-ip-or-host>`
  still overrides (a hostname is fine).
- **Unattended by default.** With no terminal (or `--yes`) and no VPN running,
  the wizard chooses **WireGuard** — Tailscale needs a browser sign-in, WireGuard
  needs no account. Interactive default stays Tailscale; `--vpn tailscale` and
  `--vpn wireguard` force either.
- **Admin rights do the clicks.** With administrator/root it starts the tunnel
  (`wireguard.exe /installtunnelservice` on Windows, `wg-quick up wg0` +
  `systemctl` on Linux/macOS), adds the inbound allow rules for `10.44.0.0/24`
  (Windows `New-NetFirewallRule`, Linux `ufw`; `--no-firewall` skips), and asks
  the router over UPnP to forward `51820/udp` to this PC. A router that ignores
  UPnP (or has it off) leaves just that forward manual — the wizard says so.
- **It needs a public endpoint.** WireGuard has no NAT traversal: a CGNAT office
  is Path A or a VPS relay (the wizard refuses the CGNAT answer explicitly).
- **Windows without admin:** the WireGuard app owns the tunnel, so the wizard
  stops after writing the config (`docker/.env` is not pointed at a tunnel that
  is not up) — activate it and re-run. After `add`/`revoke`, toggle the tunnel off
  and on. With admin, the service path above replaces this.
- **An already-running VPN is detected, not asked.** Tailscale (`status --json`,
  falling back to `tailscale ip -4`), WireGuard (`wg show interfaces` and the
  interface's address — `wg.exe` is also looked for in the WireGuard app's
  folder on Windows, where it is not on PATH) and OpenVPN (tun/tap) are probed;
  the address assigned to this PC becomes `LIVEKIT_NODE_IP` automatically.
- **The wizard configures Docker and restarts the server itself.** `docker ps`
  decides: a running `visualtalk-livekit` gets `livekit-local.py restart` (so
  `LIVEKIT_NODE_IP`/`LIVEKIT_BIND_ADDR` reach it), a stopped stack gets `up`,
  and the profiles of whatever is running (`--recording` for
  `visualtalk-egress`, `--messaging` for `visualtalk-mailpit`, `--issuer` for
  `visualtalk-guest-token-issuer`) are passed again so `--remove-orphans` does
  not delete them. The app itself has no CLI: the wizard prints the
  `LIVEKIT_URL`/`KEY`/`SECRET` block with the VPN address (and `creds` prints
  the same once the two keys are in `docker/.env`). If the write or the restart
  fails, the wizard prints the how-to's by-hand route — the same paragraph the
  guide keeps for users who are not running it.
- **Never commit `onprem-artifacts/`:** the profiles hold private keys (gitignored).

---

## 7. Verification checklist

**Executable version.** Rows 1–5 are automated, so nobody has to remember the
commands:

```bash
cd src-tauri
cargo run --example livekit_preflight -- wss://livekit.example.com
```

It resolves the name, opens the TCP connection, performs a **real TLS handshake**
(native-tls, no extra dependency), sends an actual **WebSocket upgrade** to
`/rtc` — an HTTP 401 is the *passing* answer, because it proves the proxy
forwarded the upgrade and the server wants a token — and probes ICE-TCP. A
failure names the layer and the single next fix:

```text
  ✗ transport    127.0.0.1:9999 refused: Connection refused (os error 61) — port forward, firewall, or the proxy is not listening
VERDICT: not reachable — fix "transport" first.
NEXT:    TCP: port forward 443, open the firewall, start the proxy
```

Two real runs, for reference:

```text
# hosted server: everything answers
  ✓ name         visual-talk-…livekit.cloud → 161.115.161.153:443
  ✓ transport    …:443 accepted a connection
  ✓ tls          a certificate was presented
  ✓ websocket    /rtc answered: HTTP/1.1 401 Unauthorized
  ▲ media (tcp)  …:7881 refused: connection timed out — fine if TURN is enabled, a gap if it is not
VERDICT: signalling looks reachable from here.

# the office stack, i.e. the failure this document exists for
  ▲ reachability private address: only guests on this network can join, however green the rest is
  ✓ name / ✓ transport / ▲ tls (ws:// cleartext) / ✓ websocket 401 / ✓ media (tcp) 7881
VERDICT: signalling looks reachable from here.
```

The tool says explicitly what it **cannot** prove — UDP media and TURN — and
points at the join test. Do not read a green run as "guests can join".

Path-specific twins in Python, when you want the same ladder without `cargo`:
`python3 scripts/onprem-path-a-publish.py check wss://livekit.example.com`
(public name — adds certificate expiry and refuses a private address) and
`python3 scripts/onprem-path-b-vpn.py check ws://172.16.0.x:7880` (private
address — reads the stack's `LIVEKIT_NODE_IP` / `LIVEKIT_BIND_ADDR`).

Every Python helper here (and `scripts/livekit-local.py` in the server zip) is
**standard library only and needs Python 3.9 or later** — nothing to `pip
install`, no virtual environment; an older interpreter stops with one line
naming the version (`if sys.version_info < (3, 9)` at the top of each script).
macOS's stock `python3` is 3.9 already; on Windows the command is `python`, not
`python3` (a Microsoft Store stub).

The manual ladder, if you prefer to walk it yourself:

Run these in order; each answers a specific layer of the N-T-P-T ladder.

| # | From | Command / action | Pass means |
| --- | --- | --- | --- |
| 1 | any machine | `dig +short livekit.example.com` | the name resolves to the public IP |
| 2 | any machine | `curl -sI https://livekit.example.com/rtc` | any HTTP answer (401/426…) — DNS + TLS + proxy alive |
| 3 | any machine | `openssl s_client -connect livekit.example.com:443 -servername livekit.example.com` | a valid, unexpired certificate chain |
| 4 | server | `docker logs -f visualtalk-livekit` while a phone tries | a `starting RTC session` line → door ① crossed |
| 5 | server | same log, `participant active` line | `connectionType: udp` (or `tcp` when TURN/ICE-TCP saved it) → door ② crossed |
| 6 | phone, **cellular** | join the meeting | audio **and** video, no red banner |
| 7 | phone, **office Wi-Fi** | join again | still works — if this one fails while cellular works, it is hairpin NAT |

The last row is the one people skip, and it is the one that produces the
"works for guests, not for us" report.

---

### Field-verified 2026-12-26 (Path B, iOS on cellular)

The checklist above was executed for real against the Windows on-prem stack
(`docker/` on a Windows 11 host, Docker Desktop 4.103.0), with the guest on an
**iPhone (iOS 18.7) on 5G cellular**, Tailscale on. The organizer's Mac joined
the tailnet only to serve the iOS *development* webview (`TAURI_DEV_HOST`, see
the playbook row); the media path never touched it. The server log shows this
document's proof line for the phone:

```
starting RTC session   room=room-6176 participant=guest-7be40102…
participant active     connectionType=udp  connectTime=267ms
                       clientInfo: os=iOS 18.7, deviceModel=iPhone,
                                   browser=Mobile Safari UI/WKWebView
                       selected local  candidate: udp4 host 100.72.180.126:7882
                       selected remote candidate: udp prflx 172.18.0.1:45980
```

Three things had to be true before the phone could arrive, and all three are
easy to miss:

1. **Windows Firewall.** Docker Desktop's own inbound rules ship disabled and
   Public-only, so tailnet traffic was dropped at the host even though the
   stack listened on `0.0.0.0`. Two allow rules scoped to `100.64.0.0/10`
   (TCP 7880+7881, UDP 7882) fixed it; the wizard warns but cannot do it
   unattended.
2. **iOS cleartext.** The iPhone refused `ws://` outright ("Load failed") until
   the build carried [ADR 0021](decisions/0021-ios-cleartext-self-hosted-servers.md)'s
   `NSAllowsArbitraryLoads`. Store builds uploaded before that commit cannot
   join a cleartext server at all.
3. **The invite's embedded URL.** Links minted before the server URL changed
   still carry the old address (`ws://localhost:7880` reached the phone itself).
   Re-mint after every `LIVEKIT_NODE_IP` change.

Same-Wi-Fi (LAN) joining remains unverified; this run proves the remote shape,
which is the one this document exists for.

## 8. Failure catalogue

| Symptom | Door | Cause | Fix |
| --- | --- | --- | --- |
| **Nothing** in the server log while a phone tries | ① | DNS, TLS, port, proxy, or the VPN is off | walk N-T-P-T rows 1–3 of §7 |
| Reaches the server, then "invalid token" / 401 | ① (post-auth) | app's API key/secret do not match the server — typical after `.env` regeneration | copy key/secret from the server, then **re-mint** |
| Session opens, then `could not establish pc connection` | ② | media ports not forwarded, `use_external_ip` false, firewall | forward `7881/tcp` + `7882/udp`, set `use_external_ip: true`, restart |
| Works on cellular, fails on office Wi-Fi | ② | hairpin NAT | enable NAT loopback, or hand LAN users the internal URL |
| Works on office Wi-Fi, some cellular phones fail | ② | CGNAT / symmetric NAT with no relay | enable TURN on `443/tcp` with TLS |
| Joins, then everyone degrades after a few minutes | ② | office uplink or CPU saturated | see capacity below |
| A second device "kicks" the first one out | room | both used the same invitation (same identity) | one link per guest, or issuer mode (ADR 0006) |

---

## 9. Running a meeting on it

**Before**

- Pre-flight once per day from a phone on **cellular** (§7 rows 1–2). Cheap, and
  it turns a mid-meeting surprise into a two-minute fix.
- Decide the server URL for the whole day. Changing Settings → LiveKit cancels
  every invitation already in circulation.
- Mint invitations **after** the URL is final. Two flavours: the copied link
  lives 24 h; the QR code lives 1 h (ADR 0019) — QR for in-person and
  last-minute, link for email.
- If the app shows the amber *"only guests on your local network"* notice, stop
  and fix the server; do not send that invitation.

**During**

- The organizer's own connection matters as much as the guests': they are
  uploading their streams to the same server.
- Host controls (People, mute all, let them speak, remove, raised hands) are
  server-side and behave identically on-prem — nothing to configure.
- When one guest cannot join, ask two questions — *VPN on? Wi-Fi or cellular?* —
  then read the ladder from the server: `docker logs -f visualtalk-livekit`.
  Empty log and a red banner point at different doors.
- Do not restart the server mid-meeting. Rooms live in memory; `auto_create`
  recreates them, but every participant is dropped.

**After**

- Nothing to clean: rooms are deleted when empty and tokens expire on their own.
- On a published server, never keep the development `devkey`/secret.

**Capacity** — the number that decides the meeting

The server forwards rather than transcodes, so CPU is rarely the limit; the
**office uplink** is. Each participant's stream is uploaded once by that
participant and then sent to everyone else, so the server's outbound is
approximately `(N − 1) × bitrate`:

| Meeting | Rough server egress | Note |
| --- | --- | --- |
| 3 people, video | ~4–5 Mbps | fine on any business line |
| 6 people, video | ~10–13 Mbps | check the upload figure, not the download |
| 10 people, video | ~20–25 Mbps | plan QoS on the router; TURN relays add to it |

Budget ~1.5–2.5 Mbps per video stream and ~40 kbps per audio stream, and add the
relay traffic separately if guests are on TURN.

---

## 10. Do not

- **Do not expose the `docker/` stack.** `devkey`, no TLS, no TURN, `auto_create`:
  a development loop, not a deployment.
- **Do not forward only `7880`.** That is the worst outcome: door ① opens, guests
  join, and media fails — which reads as "the app is broken" rather than "the
  network is half-open".
- **Do not use `ws://` to a public hostname.** Android blocks cleartext in
  release builds and iOS ATS blocks it for hostnames.
- **Do not change the server URL without re-minting** — links are locked to their
  location.
- **Do not debug TURN before DNS and ports.**

---

## 11. Reference artifacts (public IP available)

The company has a public IP, so **Path A** applies and no VPS is needed. These
are the smallest correct shapes; §7's command verifies them.

**Reverse proxy** — `/etc/caddy/Caddyfile`. Caddy obtains and renews the
certificate itself (ports 80 and 443 free and forwarded):

```caddy
livekit.example.com {
	# `/rtc` is LiveKit's WebSocket endpoint. Media never crosses the proxy.
	reverse_proxy 127.0.0.1:7880 {
		transport http {
			read_timeout 1h
			write_timeout 1h
		}
	}
}
```

**LiveKit config delta** — apply on top of your deployment's `livekit.yaml`
(the same keys this repo uses in `docker/livekit.yaml`):

```yaml
rtc:
  tcp_port: 7881         # ICE-TCP fallback — must be forwarded
  udp_port: 7882         # one muxed media port instead of a 10 000-port range
  use_external_ip: true  # advertise the public address, discovered via STUN
```

Then **enable TURN** for carrier-grade NAT. The block lives under `rtc.turn` in
current releases, but its keys have moved between versions: follow the TURN page
of the LiveKit self-hosting docs **for the version you run** (this repo pins
`v1.13.10` in `docker/.env`). The preflight tool cannot see TURN — the join test
from a phone on cellular is what proves it.

**Ports to forward**

| Port | Proto | Purpose |
| --- | --- | --- |
| 443 | tcp | `wss://` signalling through the proxy |
| 80 | tcp | ACME HTTP-01 challenge (certificate issue/renew) |
| 7881 | tcp | ICE-TCP media fallback |
| 7882 | udp | muxed media (or the UDP range you configured) |
| 3478 / 5349 | udp/tcp | TURN, if enabled (plain and over TLS) |

**Then** Settings → LiveKit: `wss://livekit.example.com` plus the API key/secret,
**re-mint every invitation**, and re-run the preflight before telling anyone the
meeting is ready.

