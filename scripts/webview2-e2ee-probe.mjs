#!/usr/bin/env node
/**
 * Windows WebView2 runner for the media-E2EE feasibility probe — the Windows
 * analogue of scripts/wkwebview-e2ee-probe.swift.
 *
 *   node scripts/webview2-e2ee-probe.mjs --shell <exe> "<probe-query>"
 *   node scripts/webview2-e2ee-probe.mjs --edge  "<probe-url>"
 *
 * Two targets, because the Linux leg proved the difference matters:
 *
 *   --shell  the REAL shipping shell. Launches a Tauri/WebView2 binary with
 *            WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port,
 *            attaches over the Chrome DevTools Protocol and rewrites the
 *            document URL to the probe route before the app's JS runs (the
 *            packaged window always loads a query-less index.html). This is
 *            the authoritative measurement: it sees wry's WebView2 settings,
 *            the http://tauri.localhost origin (Windows; macOS uses
 *            tauri://localhost) and app.security.csp as a user's install does.
 *   --edge   plain Chromium of the same build as the Evergreen runtime, for
 *            cross-checking an engine question against a shell question.
 *
 * Contract mirrors the Swift runner: the probe payload goes to stdout, JS
 * console errors/warnings and exceptions are mirrored to stderr, and the exit
 * code is 0 = result captured, 2 = usage, 3 = timeout, 4 = navigation failure.
 *
 * Deliberately zero-dependency: Node 24 (see .nvmrc) already provides fetch
 * and a WebSocket client, so this adds nothing to package.json.
 *
 * Disposable: delete together with src/lib/e2eeProbe.js once
 * docs/e2ee-media-feasibility.md holds every shell's results.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const EDGE_CANDIDATES = [
  process.env.VT_EDGE,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

const USAGE = `usage:
  node scripts/webview2-e2ee-probe.mjs --shell <exe> "<probe-query>" [options]
  node scripts/webview2-e2ee-probe.mjs --edge "<probe-url>" [options]

  <probe-query>  e.g. ?mode=e2ee-probe&auto=1&url=ws://localhost:7880&key=K&secret=S
                 (0a only: drop url/key/secret, keep mode + auto)

options:
  --port <n>       CDP port to use (default 9333)
  --timeout <sec>  overall deadline (default 240, matching the Swift runner)
  --headless       browser mode for --edge only; the shell is always headed
  --keep           leave the launched process running (debugging)
`;

function die(code, message) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const opts = { port: 9333, timeout: 240, headless: false, keep: false };
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--shell") opts.shell = argv[++i];
    else if (arg === "--edge") opts.edge = true;
    else if (arg === "--port") opts.port = Number(argv[++i]);
    else if (arg === "--timeout") opts.timeout = Number(argv[++i]);
    else if (arg === "--headless") opts.headless = true;
    else if (arg === "--keep") opts.keep = true;
    else rest.push(arg);
  }
  opts.target = rest[0];
  return opts;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Poll `fn` until it returns a truthy value or the deadline passes. */
async function waitFor(fn, { timeoutMs, intervalMs = 250, label = "condition" }) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await fn().catch(() => null);
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await sleep(intervalMs);
  }
}

/**
 * Minimal CDP client on Node's global WebSocket. Only the domains the probe
 * needs: Runtime (evaluate + console), Page (inject + reload) and Log
 * (browser-side messages, which is where a CSP refusal shows up).
 */
class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.handlers = new Map();
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== undefined) {
        const waiter = this.pending.get(message.id);
        if (!waiter) return;
        this.pending.delete(message.id);
        if (message.error) waiter.reject(new Error(message.error.message));
        else waiter.resolve(message.result);
        return;
      }
      for (const handler of this.handlers.get(message.method) || []) handler(message.params);
    });
  }

  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener(
        "error",
        () => reject(new Error(`CDP connect failed: ${wsUrl}`)),
        { once: true }
      );
    });
    return new Cdp(ws);
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, handler) {
    const list = this.handlers.get(method) || [];
    list.push(handler);
    this.handlers.set(method, list);
  }

  close() {
    try {
      this.ws.close();
    } catch {
      /* already gone */
    }
  }
}

/** Wait for the DevTools HTTP endpoint, then for a debuggable page target. */
async function discoverPageTarget(port, timeoutMs) {
  const version = await waitFor(
    async () => {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      return res.ok ? res.json() : null;
    },
    { timeoutMs, label: `CDP endpoint on 127.0.0.1:${port}` }
  );
  const target = await waitFor(
    async () => {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (!res.ok) return null;
      const list = await res.json();
      return list.find((entry) => entry.type === "page" && entry.webSocketDebuggerUrl) || null;
    },
    { timeoutMs, label: "a debuggable page target" }
  );
  return { version, target };
}

/**
 * Mirror console errors/warnings and uncaught exceptions to stderr — the same
 * visibility channel the Swift runner gets from its `probeConsole` handler.
 * Without it a stalled run is indistinguishable from a merely slow one, which
 * is exactly how the macOS WKWebView stall had to be diagnosed.
 */
function mirrorConsole(cdp) {
  const text = (args) =>
    args
      .map((arg) => (arg.value !== undefined ? String(arg.value) : arg.description || arg.type))
      .join(" ");
  cdp.on("Runtime.consoleAPICalled", ({ type, args }) => {
    if (type !== "error" && type !== "warning") return;
    process.stderr.write(`${type.toUpperCase()}: ${text(args)}\n`);
  });
  cdp.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    const described = exceptionDetails.exception && exceptionDetails.exception.description;
    process.stderr.write(`EXCEPTION: ${described || exceptionDetails.text}\n`);
  });
  cdp.on("Log.entryAdded", ({ entry }) => {
    if (entry.level !== "error" && entry.level !== "warning") return;
    process.stderr.write(`LOG ${entry.level.toUpperCase()}: ${entry.text} ${entry.url || ""}\n`);
  });
}

/** The panel sets __visualtalkProbeDone only after the payload is final. */
const RESULT_EXPRESSION =
  "window.__visualtalkProbeDone === true ? window.__visualtalkProbeResult : null";

async function readResult(cdp) {
  const { result } = await cdp.send("Runtime.evaluate", {
    expression: RESULT_EXPRESSION,
    returnByValue: true,
  });
  return result && result.type === "string" ? result.value : null;
}

/**
 * WebView2 reads extra Chromium switches from this environment variable, which
 * is how the runner gets inside the real shipping shell without touching any
 * product code: --remote-debugging-port opens the same CDP surface Edge does.
 */
const WEBVIEW2_ARGS_ENV = "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS";

/**
 * App.jsx reads window.location.search synchronously in the component body, so
 * the probe query must be in place before the app module evaluates.
 * addScriptToEvaluateOnNewDocument runs at document-start and replaceState does
 * not navigate, so the very first render already sees the probe route — the
 * packaged window itself always loads a query-less index.html.
 */
function rewriteScript(query) {
  return `(function () {
    try {
      window.history.replaceState(null, "", window.location.pathname + ${JSON.stringify(query)});
    } catch (err) { /* opaque origin — nothing a runner can do about it */ }
  })();`;
}

/**
 * tauri-plugin-single-instance forwards a second launch to the running process
 * and exits, so a stale app instance turns this runner into a no-op that then
 * times out. Clear the way first; the probe build is disposable by definition.
 */
function killByName(exePath) {
  const name = basename(exePath, ".exe");
  const res = spawnSync("taskkill", ["/IM", `${name}.exe`, "/F"], { encoding: "utf8" });
  if (res.status === 0) process.stderr.write(`KILLED: existing ${name}.exe instance\n`);
}

function launch(exe, args, env) {
  const child = spawn(exe, args, { env: { ...process.env, ...env }, stdio: "ignore" });
  child.on("error", (err) => die(4, `failed to launch ${exe}: ${err.message}`));
  return child;
}

/**
 * child.kill() only signals the process we spawned, but Chromium/WebView2 fan
 * out into browser, GPU and renderer children that keep the profile directory
 * locked. taskkill /T takes the whole tree down, which is what makes the
 * temp-profile cleanup below reliable.
 */
function killTree(child) {
  if (!child || child.pid === undefined || child.exitCode !== null) return;
  spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { encoding: "utf8" });
}

/** Attach, wire up console mirroring, and block until the panel publishes. */
async function captureResult(port, opts, afterAttach) {
  const { version, target } = await discoverPageTarget(port, 60_000);
  process.stderr.write(`ENGINE: ${version.Browser} | ${version["User-Agent"] || ""}\n`);
  const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
  mirrorConsole(cdp);
  await cdp.send("Runtime.enable");
  await cdp.send("Log.enable");
  await cdp.send("Page.enable");
  cdp.on("Page.frameNavigated", ({ frame }) => {
    if (!frame.parentId) process.stderr.write(`NAV OK: ${frame.url}\n`);
  });
  if (afterAttach) await afterAttach(cdp);
  return waitFor(() => readResult(cdp), {
    timeoutMs: opts.timeout * 1000,
    intervalMs: 500,
    label: "the probe to publish its result",
  }).finally(() => cdp.close());
}

async function runShellMode(opts) {
  if (!existsSync(opts.shell)) die(2, `no such executable: ${opts.shell}\n${USAGE}`);
  const query = opts.target;
  if (!/auto=1/.test(query)) {
    process.stderr.write("WARN: query has no auto=1 — the panel will never publish a result\n");
  }
  killByName(opts.shell);
  const child = launch(opts.shell, [], {
    [WEBVIEW2_ARGS_ENV]: `--remote-debugging-port=${opts.port}`,
  });
  try {
    return await captureResult(opts.port, opts, async (cdp) => {
      await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: rewriteScript(query) });
      // The window already loaded index.html before CDP was reachable, and the
      // injected script only runs on a NEW document — so reload once.
      await cdp.send("Page.reload", { ignoreCache: true });
    });
  } finally {
    if (!opts.keep) killTree(child);
  }
}

async function runEdgeMode(opts) {
  const exe = EDGE_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!exe) die(2, `no Edge/Chromium found (set VT_EDGE)\n${USAGE}`);
  const profile = mkdtempSync(join(tmpdir(), "vt-e2ee-probe-"));
  const args = [
    `--remote-debugging-port=${opts.port}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    // The probe publishes synthetic media, but a gesture-gated autoplay policy
    // would keep the receiver's <video> from playing and the rendered-frame
    // counter would read 0 — a false NO-GO.
    "--autoplay-policy=no-user-gesture-required",
  ];
  if (opts.headless) args.push("--headless=new");
  args.push(opts.target);
  const child = launch(exe, args, {});
  try {
    return await captureResult(opts.port, opts);
  } finally {
    if (!opts.keep) killTree(child);
    // A renderer can outlive the kill and hold the profile open for a moment;
    // a leftover temp directory must never mask the measurement itself.
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    } catch {
      process.stderr.write(`WARN: could not remove temp profile ${profile}\n`);
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.shell && opts.edge) die(2, `--shell and --edge are mutually exclusive\n${USAGE}`);
  if (!opts.shell && !opts.edge) die(2, USAGE);
  if (!opts.target) die(2, `missing probe ${opts.shell ? "query" : "url"}\n${USAGE}`);
  try {
    const payload = opts.shell ? await runShellMode(opts) : await runEdgeMode(opts);
    process.stdout.write(`${payload}\n`);
  } catch (err) {
    die(/timed out/i.test(err.message || "") ? 3 : 4, `PROBE FAILED: ${err.message}`);
  }
  // CDP sockets and the browser child would otherwise hold the loop open.
  process.exit(0);
}

main();

