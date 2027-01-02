# VisualTalk

**VisualTalk** is a lightweight, modern, cross-platform video-conferencing client (macOS, Windows, Linux, iOS, Android) for a LiveKit server **you** run. It is built with a high-performance **Rust backend (Tauri v2)** that handles all business logic, window lifecycle, authentication, and state persistence, paired with a thin **SolidJS + Tailwind CSS** frontend leveraging **LiveKit** for zero-copy, hardware-accelerated WebRTC media streaming.

---

## 🎯 Project Goals & Vision

1. **Lightweight Alternative to Electron**:
   - Replaces heavy Chromium/Node runtimes with Tauri v2's native webview and an optimized Rust backend, drastically reducing memory footprint and startup times.
2. **Native Rust Business Logic & Orchestration**:
   - Moves all non-UI logic (window management, JWT signing, state persistence, user profile, meeting scheduling, and session creation) to Rust, keeping the frontend thin, fast, and maintainable.
3. **Turnkey LiveKit Desktop Client**:
   - Delivers a robust, full-featured desktop client on top of the LiveKit WebRTC SFU infrastructure.
4. **Familiar Zoom-like Experience**:
   - Provides an intuitive interface featuring a main hub (clock, meeting actions, navigation, scheduling), pre-join device selection ("green room"), and in-call video grid with screen-sharing capabilities.
5. **macOS-Native Security & Permissions**:
   - Specifically configured for macOS camera/microphone TCC permissions, hardened runtime, and sandbox entitlements.

---

## 🌍 Why VisualTalk — The Positioning

**VisualTalk is for meetings whose media must stay on your own server — and for
making remote guests able to reach it.** A free hosted LiveKit project is the
quick trial when you have no server yet; it is not the point of the app, and on
that path we are not a better Zoom.

Every alternative either hosts your media or hands you a wiki page. Zoom, Teams,
Meet and WhatsApp cannot put the media server in your building at all; Jitsi and
LiveKit can, and then leave the operator to assemble addresses, certificates,
port forwards, ICE and TURN alone. VisualTalk is the client and the appliance
for that second case:

- **Your server, your guests.** Meetings run on a LiveKit SFU you operate
  (office PC, homelab, VPS or the on-prem appliance); recordings stay on your
  device; nobody needs an account; the organizer's controls (mute all, let a
  raised hand speak, remove a guest) come from the server's own API credentials,
  not a platform role. For phones on mobile data, the how-to documents the VPN
  step (Tailscale or WireGuard on **both** the server and the guest's phone)
  that self-hosted guides leave out — VisualTalk ships no VPN of its own
  (ADR 0022).
- **One client, any server, picked per meeting.** A hosted LiveKit Cloud project
  is the on-ramp: no VPN step, but guests still install VisualTalk (there is no
  browser join). On that path the client's properties are the value — small,
  accountless, no telemetry — not convenience.
- **Lightweight by architecture, not by a benchmark.** Tauri v2 (the OS webview)
  plus a Rust core: starts in milliseconds, ships as a few megabytes, and runs
  nothing between calls (no background service, no push SDK, no telemetry).
  JWT signing, session authority and persistence live in Rust (`token.rs`,
  `session.rs`, `window.rs`, `settings.rs`) — secrets never touch the webview's
  JS heap — and the same core drives desktop, iOS and Android.
- **Confidentiality where it is actually threatened.** The Pro Edition adds
  end-to-end encrypted **chat and files** (ECDH P-256, HKDF-SHA-256,
  AES-256-GCM), per-peer safety numbers and trust-on-first-use key pinning.
  **Meeting media is not end-to-end encrypted** — it travels through your SFU
  (DTLS-SRTP in transit) — and we say so plainly rather than overclaim.
- **A licence that matches the words.** The Community Edition is free software
  under the **GNU Affero General Public License, version 3 (AGPL-3.0)** — an
  OSI-approved open-source licence. Commercial use is permitted; if you modify
  the code and let others use it over a network, section 13 requires you to
  offer them your source. `EULA` carries the additional terms and notices
  (warranty, liability, governing law); a commercial licence remains available
  for closed-source or rebranded distribution.

**When not to use it.** If you just need a call and do not care where it runs,
Zoom, Google Meet or Jitsi are quicker: guests join from a browser, there is
nothing for you to operate, and they bring captions and dial-in. That includes the
self-hosted **web** stacks — [MiroTalk LK](https://github.com/miroslavpejic85/mirotalk-lk)
puts a meeting page on the same LiveKit server with captions, a whiteboard, a
waiting room and no install for guests, under AGPL-3.0: if what you want is a
room anyone opens from a link, that is already solved and VisualTalk is not the
shorter path to it. VisualTalk is for the case where "where the meeting runs" is
a requirement — its buyers are organisations with confidentiality constraints,
small organisations that already have a server, and self-hosters who would
otherwise assemble Jitsi.

In one sentence: **a world-class real-time comms client doesn't need Chromium,
doesn't need to trust a vendor's cloud, and doesn't need to run its security
logic in JavaScript — and its reason to exist is that the meeting runs on a
server you chose.**

---

## 🏗 Architecture & Tech Stack

```
┌─────────────────────────────────────────────────────────────┐
│             VisualTalk Frontend (Thin UI Layer)             │
│            (SolidJS + Tailwind CSS + LiveKit SDK)           │
├──────────────────────────────┬──────────────────────────────┤
│    Main Dashboard Window     │     Spawned Meeting View     │
│       (MainWindow.jsx)       │      (MeetingView.jsx)       │
│  - Reactive Dashboard UI     │  - Pre-join Green Room       │
│  - Clock / Calendar View     │  - VideoGrid.jsx             │
│  - Trigger Rust Actions      │  - LiveKit WebRTC Streaming  │
└──────────────┬───────────────┴──────────────┬───────────────┘
               │ Tauri IPC (invoke)           │
┌──────────────▼──────────────────────────────▼───────────────┐
│               Rust Backend Engine (Tauri v2)                │
├─────────────────────────────────────────────────────────────┤
│  • window.rs    : Native WebviewWindow lifecycle & spawner  │
│  • session.rs   : Atomic meeting session & credentials auth │
│  • token.rs     : Pure-Rust HMAC-SHA256 LiveKit JWT signer  │
│  • settings.rs  : Persistent AppData (Profile & Settings)    │
│  • meeting.rs   : Meeting scheduling, history & invitations │
│  • state.rs     : Thread-safe global AppState container     │
│  • lib.rs       : Tauri command handlers & plugin setup     │
└─────────────────────────────────────────────────────────────┘
```

### Frontend (Thin UI & WebRTC Renderer)
- **[SolidJS](https://www.solidjs.com/)**: High-performance, reactive UI framework without a virtual DOM.
- **[LiveKit Client SDK (`livekit-client`)](https://github.com/livekit/client-sdk-js)**: WebRTC media track publishing, subscriptions, and zero-copy rendering into HTML `<video>` elements.
- **[Tailwind CSS v4](https://tailwindcss.com/)**: Modern styling and dark theme.

### Backend (Rust / Tauri v2)
- **Native Window Spawner (`window.rs`)**: Controls creation, sizing, centering, and titles for meeting windows via `WebviewWindowBuilder`.
- **Session & Token Authority (`session.rs`, `token.rs`)**: Encapsulates LiveKit API keys, secrets, and JWT generation securely in Rust.
- **Persistent Storage & Settings (`settings.rs`)**: Thread-safe storage for user profile, PMI, and device preferences on disk.
- **Meeting Manager (`meeting.rs`)**: Handles meeting scheduling, history tracking, and invitation text generation.
- **Tauri IPC Bridge (`lib.rs`)**: Centralized, typed command handlers linking the frontend and backend.

---

## 📂 Project Structure

```
visualtalk/
├── public/
│   └── config.json           # Fallback configuration
├── src/
│   ├── assets/               # SVGs and static brand assets
│   ├── components/
│   │   └── VideoGrid.jsx     # Responsive participant & screen-share video grid
│   ├── App.css               # Global styling & Tailwind imports
│   ├── App.jsx               # Application entry & window mode router
│   ├── MainWindow.jsx        # Zoom-style main dashboard
│   ├── MeetingView.jsx       # Pre-join green room & active in-meeting view
│   └── index.jsx             # SolidJS DOM root mount
├── src-tauri/
│   ├── capabilities/
│   │   └── default.json      # Tauri v2 security capabilities (wildcard window access)
│   ├── src/
│   │   ├── lib.rs            # Tauri command registry & app setup
│   │   ├── main.rs           # Native binary entry point
│   │   ├── state.rs          # Global thread-safe AppState
│   │   ├── session.rs        # Meeting session generator & credentials bridge
│   │   ├── window.rs         # Native WebviewWindow builder & manager
│   │   ├── settings.rs       # UserProfile & UserSettings disk persistence
│   │   ├── meeting.rs        # Scheduled meetings, history, & invitations
│   │   ├── token.rs          # Pure-Rust HMAC-SHA256 JWT generator
│   │   └── egress.rs         # LiveKit Egress: server-side recording & RTMP commands
│   ├── Cargo.toml            # Rust dependencies & crate configuration
│   ├── Entitlements.plist    # macOS sandbox & hardware access entitlements
│   ├── Info.plist            # macOS privacy usage descriptions (Camera & Mic)
│   └── tauri.conf.json       # Tauri application configuration
├── docker/                   # Local LiveKit + Egress stack (see docker/README.md)
├── scripts/
│   └── livekit-local.py      # up/down/restart/status/logs/creds/smoke wrapper
├── macOS Tauri Camera Permission Checklist.md  # Detailed macOS WebRTC TCC guide
├── package.json              # Node dependencies & Vite build scripts
└── vite.config.js            # Vite + Solid plugin configuration
```

---

## 🚀 Key Features & Rust Backend Services

### 1. Main Dashboard (`MainWindow.jsx`)
- **Real-Time Data from Rust**: Loads profile information, personal meeting ID (PMI), and scheduled meetings directly from the backend.
- **Persistent Settings**: Toggling "Start with video" or "Use PMI" immediately updates and persists configuration via Rust.
- **Meeting Scheduling**: Create and delete scheduled meetings backed by Rust disk storage (`meetings.json`).
- **One-Click Invitations**: Generates and copies formatted meeting invites from the Rust meeting service.

### 2. Pre-Join "Green Room" (`MeetingView.jsx`)
- Live local video preview before joining.
- Device selection for microphones and cameras, with user preferences saved automatically in Rust settings.
- Audio and video toggles to join muted or with camera off.

### 3. In-Meeting Experience (`MeetingView.jsx` & `VideoGrid.jsx`)
- **Single-Step Session Join**: Fetches connection credentials and tokens from `get_meeting_session` in Rust.
- **Adaptive Video Grid**: Dynamically renders local video, remote participant streams, screen shares, and participant labels.
- **In-Call Controls**:
  - Mute / Unmute Microphone
  - Start / Stop Camera
  - Share Screen / Stop Sharing
  - Leave Meeting (with confirmation modal)
- **Native Multi-Window Lifecycle**: Spawns isolated, native meeting windows (`WebviewWindow`) managed by the Rust backend.

---

## 🛠 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+) & [pnpm](https://pnpm.io/)
- [Rust](https://www.rust-lang.org/) (latest stable) & Cargo
- [Tauri v2 CLI prerequisites](https://v2.tauri.app/start/prerequisites/)

### LiveKit Server Configuration
VisualTalk is bring-your-own-server: it ships **no** default LiveKit server and
**no** embedded credentials. Configure your own server(s) in the app under
**Settings → Servers** (URL, API key, API secret; several servers are
supported, one marked as the default and one chosen per scheduled meeting). The
values are stored locally in the Tauri store (`livekit.json` in the app config
directory, `server_book` key) and are the single source of truth for token
minting — environment variables are not used.

> The optional `.env` file (loaded via `dotenvy`) is only consulted for
> non-credential development helpers such as `AI_API_KEY`.

### Local Server for Development (Docker)
A ready-made, loopback-only LiveKit server + Egress recorder lives in
[`docker/`](./docker/README.md):

```bash
python3 scripts/livekit-local.py up --recording     # server + redis + recorder
python3 scripts/livekit-local.py creds --copy       # URL / API key / API secret, also on the clipboard
python3 scripts/livekit-local.py smoke --recording  # optional end-to-end proof
```

It generates its own API key pair (never committed), needs no cloud account, and
writes recordings to `docker/recordings/<room>-<timestamp>.mp4` — the same path
`src-tauri/src/egress.rs` asks egress for. LAN/host-networking modes, compositor
choice and troubleshooting: [`docker/README.md`](./docker/README.md).

### Development
Requires Node 24 (`.nvmrc`) and pnpm; there is no npm lockfile.

```bash
# Install frontend dependencies
pnpm install

# Run the app in development mode
pnpm desktop
```

### Build for Production
```bash
# Build the native release package
pnpm desktop:build
```

---

## 🔒 macOS Camera & Microphone Permissions
For camera and microphone access to work seamlessly inside WebViews on macOS:
1. Ensure `NSCameraUsageDescription` and `NSMicrophoneUsageDescription` are declared in `src-tauri/Info.plist`.
2. Ensure `com.apple.security.device.camera` and `com.apple.security.device.audio-input` are in `src-tauri/Entitlements.plist`.
3. Refer to [macOS Tauri Camera Permission Checklist.md](./macOS%20Tauri%20Camera%20Permission%20Checklist.md) for full troubleshooting steps.
