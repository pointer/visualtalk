import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Guards the automatic light/dark theme (2027-01-01).
 *
 * The app follows the OS appearance through `prefers-color-scheme`; there is no
 * in-app preference. `src/App.css` owns the palettes: `:root` is light,
 * `@media (prefers-color-scheme: dark)` is dark (values are the exact hexes the
 * app used before the change, so dark mode did not move), and `@theme inline`
 * exposes them to Tailwind as `bg-vt-*` / `text-vt-*` / `border-vt-*`.
 *
 * Two failure modes this catches without a browser:
 *   1. a token added to one palette only (light gets a value, dark inherits the
 *      light one → white text on a light surface in dark mode, or vice versa);
 *   2. a component drifting back to a hardcoded grey (`bg-[#1a1a1a]`,
 *      `text-gray-400`, …), which simply ignores the system theme.
 */
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const css = readFileSync(join(ROOT, "src/App.css"), "utf8");

const block = (pattern) => {
  const match = css.match(pattern);
  assert.ok(match, `App.css: ${pattern} not found`);
  return match[1];
};

const tokenNames = (source) =>
  [...source.matchAll(/(--vt-[a-z0-9-]+)\s*:/g)].map(([, name]) => name).sort();

const light = block(/:root\s*\{([\s\S]*?)\n\}/);
const dark = block(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([\s\S]*?)\n {2}\}\n\}/);
const theme = block(/@theme inline\s*\{([\s\S]*?)\n\}/);

test("both palettes define exactly the same tokens", () => {
  const lightNames = tokenNames(light);
  const darkNames = tokenNames(dark);
  assert.ok(lightNames.length > 20, "the palettes look empty — did the CSS shape change?");
  assert.deepEqual(darkNames, lightNames, "a token is missing from one of the two palettes");
});

test("every Tailwind colour utility is backed by a token that exists", () => {
  const defined = new Set(tokenNames(light));
  const mapped = [...theme.matchAll(/--color-(vt-[a-z0-9-]+)\s*:\s*var\((--vt-[a-z0-9-]+)\)/g)];
  assert.ok(mapped.length > 20, "the @theme inline bridge looks empty");
  const missing = mapped.filter(([, , target]) => !defined.has(target)).map(([, name]) => name);
  assert.deepEqual(missing, [], "these utilities point at an undefined --vt-* token");
});

test("color-scheme follows the same switch, so native widgets match", () => {
  assert.match(light, /color-scheme:\s*light\b/);
  assert.match(dark, /color-scheme:\s*dark\b/);
});

// Video surfaces stay dark on purpose (tiles, name chips over video, scrims),
// and the brand accents are literal on purpose — everything else is a token.
const ALLOWED_HEX = new Set(["0E71EB", "0d65d4", "4F46E5", "FF7429"]);
const FORBIDDEN = [
  /\b(?:bg|text|border|ring)-\[#([0-9a-fA-F]{3,8})\]/g,
  /\b(?:text|bg|border)-gray-\d{2,3}\b/g,
  /\bbg-white\/\d{1,2}\b/g,
];

const jsxFiles = (dir) =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return jsxFiles(full);
    return entry.endsWith(".jsx") ? [full] : [];
  });

test("no component hardcodes a grey again", () => {
  const offenders = [];
  for (const file of jsxFiles(join(ROOT, "src"))) {
    const source = readFileSync(file, "utf8");
    const rel = relative(ROOT, file);
    source.split("\n").forEach((line, index) => {
      // Scrims and video tiles are dark in both themes on purpose: their text
      // is light-on-video, so a literal grey there is correct.
      if (/bg-black\/|bg-slate-9/.test(line)) return;
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // comments
      for (const pattern of FORBIDDEN) {
        for (const match of line.matchAll(pattern)) {
          const hex = match[1];
          if (hex && ALLOWED_HEX.has(hex)) continue;
          if (hex && !/^(?:0|1|2)/i.test(hex)) continue; // only dark greys are banned
          offenders.push(`${rel}:${index + 1}: ${match[0]}`);
        }
      }
    });
  }
  assert.deepEqual(
    offenders,
    [],
    "hardcoded colours bypass the theme tokens — use bg-vt-*/text-vt-*/border-vt-* instead",
  );
});
