#!/usr/bin/env node
/**
 * Storefront screenshot harness.
 *
 * Captures the storefront at phone and laptop widths in headless Chrome:
 * public pages as a guest, account pages as the seeded customer, and admin
 * pages as the seeded owner. Then it re-runs the homepage with
 * `prefers-reduced-motion: reduce` forced to prove every reveal resolves to
 * visible content.
 *
 * It also asserts the things a screenshot cannot be trusted to show:
 * horizontal overflow, missing titles, rendered error pages, redirects away
 * from protected routes, JavaScript exceptions, the scrolled header state,
 * the reading stitch and that reduced motion leaves content visible.
 *
 *   npm run visual
 *   node scripts/visual.mjs --base http://localhost:3000 --out visual-review
 *   node scripts/visual.mjs --width 360 --height 740
 *   node scripts/visual.mjs --only home,shop,admin
 *   node scripts/visual.mjs --skip-auth            # public pages only
 *
 * Needs a running app (`npm run dev`), a migrated/seeded database with the demo
 * accounts, `OTP_DEV_MODE=true` for the signed-in pages, and Chrome. Sign-in
 * sessions are cached in the OS temp directory so repeat runs do not hit the
 * five-codes-per-ten-minutes OTP limit. Set CHROME_PATH if Chrome is installed
 * somewhere unusual. Screenshots go to `visual-review/`, which is git-ignored.
 *
 * Environment overrides: VISUAL_CUSTOMER_PHONE, VISUAL_OWNER_PHONE,
 * VISUAL_PRODUCT, APP_BASE_URL, CHROME_PATH.
 */
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const BASE = readArg("base", process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const OUT = readArg("out", "visual-review");
const ONLY = readArg("only", "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const PRODUCT_SLUG = readArg("product", process.env.VISUAL_PRODUCT ?? "ivory-linen-shirt");
const SKIP_AUTH = args.includes("--skip-auth");
const SESSION_CACHE = join(tmpdir(), "aaram-visual-sessions.json");

const PHONES = {
  customer: readArg("customer-phone", process.env.VISUAL_CUSTOMER_PHONE ?? "+9779811111111"),
  owner: readArg("owner-phone", process.env.VISUAL_OWNER_PHONE ?? "+9779800000001")
};

const VIEWPORTS = readArg("width")
  ? [{ width: Number(readArg("width", "360")), height: Number(readArg("height", "740")) }]
  : [
      { width: 360, height: 740 },
      { width: 1280, height: 800 }
    ];

const ROUTES = [
  { name: "home", path: "/", role: null },
  { name: "shop", path: "/shop", role: null },
  { name: "product", path: `/product/${PRODUCT_SLUG}`, role: null },
  { name: "cart", path: "/cart", role: null },
  { name: "account", path: "/account", role: "customer" },
  { name: "orders", path: "/account/orders", role: "customer" },
  { name: "wishlist", path: "/wishlist", role: "customer" },
  { name: "admin", path: "/admin", role: "owner" },
  { name: "admin-orders", path: "/admin/orders", role: "owner" },
  { name: "admin-settings", path: "/admin/settings", role: "owner" }
];

const failures = [];
const checks = [];

function pass(label) {
  checks.push(label);
  console.log(`  ok   ${label}`);
}

function fail(label, detail) {
  failures.push(`${label}${detail ? ` — ${detail}` : ""}`);
  console.log(`  FAIL ${label}${detail ? ` — ${detail}` : ""}`);
}

/* ---------------------------------------------------------------- auth */

function readSessionCache() {
  try {
    return JSON.parse(readFileSync(SESSION_CACHE, "utf8"));
  } catch {
    return {};
  }
}

function writeSessionCache(cache) {
  try {
    writeFileSync(SESSION_CACHE, JSON.stringify(cache, null, 2), { mode: 0o600 });
  } catch {
    // A failed cache write only costs one extra OTP request next run.
  }
}

async function sessionValid(token) {
  try {
    const response = await fetch(`${BASE}/api/v1/auth/session`, {
      headers: { cookie: `session_token=${token}` },
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return false;
    const body = await response.json().catch(() => null);
    return Boolean(body?.data);
  } catch {
    return false;
  }
}

async function signIn(phone) {
  const requested = await fetch(`${BASE}/api/v1/auth/otp/request`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ phone }),
    signal: AbortSignal.timeout(10_000)
  });
  const requestedBody = await requested.json().catch(() => null);
  const code = requestedBody?.data?.devCode;
  if (!code) {
    throw new Error(
      `Could not get a development OTP for ${phone} (HTTP ${requested.status}). ` +
        "The signed-in routes need OTP_DEV_MODE=true and the seeded demo accounts, " +
        "or run with --skip-auth."
    );
  }
  const verified = await fetch(`${BASE}/api/v1/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ phone, code }),
    signal: AbortSignal.timeout(10_000)
  });
  if (!verified.ok) {
    throw new Error(`OTP verification failed for ${phone} (HTTP ${verified.status})`);
  }
  const cookie = verified.headers
    .getSetCookie?.()
    .find((value) => value.startsWith("session_token="));
  if (!cookie) throw new Error(`No session cookie returned for ${phone}`);
  return cookie.split(";")[0].split("=")[1];
}

const tokens = new Map();

async function sessionFor(role) {
  if (!role) return null;
  if (tokens.has(role)) return tokens.get(role);
  const phone = PHONES[role];
  if (!phone) throw new Error(`No phone configured for role ${role}`);

  const cacheKey = `${BASE}|${phone}`;
  const cache = readSessionCache();
  if (cache[cacheKey] && (await sessionValid(cache[cacheKey]))) {
    tokens.set(role, cache[cacheKey]);
    return cache[cacheKey];
  }

  const token = await signIn(phone);
  cache[cacheKey] = token;
  writeSessionCache(cache);
  tokens.set(role, token);
  return token;
}

/* -------------------------------------------------------------- chrome */

function chromeCandidates() {
  const localAppData = process.env.LOCALAPPDATA ?? "";
  return [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    localAppData ? `${localAppData}/Google/Chrome/Application/chrome.exe` : null,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge"
  ].filter(Boolean);
}

function findChrome() {
  const found = chromeCandidates().find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error("Chrome not found. Set CHROME_PATH to a Chrome/Chromium/Edge executable.");
  }
  return found;
}

async function freePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function assertApp() {
  let response;
  try {
    response = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(5000) });
  } catch {
    throw new Error(`No app at ${BASE}. Start it with \`npm run dev\` first.`);
  }
  if (!response.ok) throw new Error(`${BASE}/api/health returned ${response.status}`);
  const body = await response.json().catch(() => null);
  if (body?.database && body.database !== "up") {
    throw new Error(`Database is not up at ${BASE} (${body.database})`);
  }
}

function createCdp(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  const events = [];
  let nextId = 0;

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const entry = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) {
        entry.reject(new Error(JSON.stringify(message.error)));
      } else {
        entry.resolve(message.result);
      }
    } else if (message.method) {
      events.push(message);
      if (events.length > 400) events.shift();
    }
  });

  const ready = new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("Could not connect to Chrome")), {
      once: true
    });
  });

  return {
    ready,
    events,
    send(method, params = {}) {
      const id = (nextId += 1);
      socket.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`Chrome did not answer ${method} within 20s`));
        }, 20_000);
        pending.set(id, {
          resolve: (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: (error) => {
            clearTimeout(timer);
            reject(error);
          }
        });
      });
    },
    close() {
      socket.close();
    }
  };
}

async function waitForChrome(port) {
  for (let attempt = 0; attempt < 180; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error("Chrome did not expose its debugging port");
}

async function waitFor(predicate, timeoutMs, label) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await predicate()) return;
    await sleep(120);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

const evaluate = async (page, expression, { awaitPromise = false } = {}) => {
  const result = await page.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise
  });
  return result.result?.value;
};

async function load(page, path) {
  page.events.length = 0;
  await page.send("Page.navigate", { url: `${BASE}${path}` });
  await waitFor(
    () => page.events.some((event) => event.method === "Page.loadEventFired"),
    20_000,
    `load of ${path}`
  );
  await evaluate(page, "document.fonts.ready.then(() => true)", { awaitPromise: true }).catch(
    () => null
  );
  await waitFor(
    async () =>
      !(await evaluate(
        page,
        `Boolean(document.querySelector('[aria-busy="true"]')) || /Loading your bag|Preparing checkout/.test(document.body.innerText)`
      )),
    20_000,
    `content of ${path}`
  );
  await sleep(900);
  await evaluate(
    page,
    "new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))",
    { awaitPromise: true }
  );
}

async function capture(page, file) {
  const shot = await page.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false
  });
  writeFileSync(file, Buffer.from(shot.data, "base64"));
}

async function auditPage(page, label) {
  const state = await evaluate(
    page,
    `(() => ({
      title: document.title.trim(),
      path: location.pathname,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      errorPage: /Application error|Unhandled Runtime Error/i.test(document.body.innerText),
      bodyText: document.body.innerText.trim().length
    }))()`
  );

  if (!state.title) fail(`${label}: page title`);
  else pass(`${label}: page title`);

  if (state.overflow > 1) fail(`${label}: horizontal overflow`, `${state.overflow}px`);
  else pass(`${label}: no horizontal overflow`);

  if (state.errorPage) fail(`${label}: rendered an error page`);
  else pass(`${label}: no error page`);

  if (!state.bodyText) fail(`${label}: empty body`);
  else pass(`${label}: content rendered`);

  return state;
}

async function run() {
  mkdirSync(OUT, { recursive: true });
  await assertApp();

  const selected = ROUTES.filter(
    (route) => (!ONLY.length || ONLY.includes(route.name)) && (!route.role || !SKIP_AUTH)
  );
  if (!selected.length) throw new Error("No routes selected.");
  if (SKIP_AUTH && ROUTES.some((route) => route.role && (!ONLY.length || ONLY.includes(route.name)))) {
    console.log("visual: --skip-auth set, signed-in routes are skipped");
  }

  const executable = findChrome();
  const port = await freePort();
  const profile = mkdtempSync(join(tmpdir(), "aaram-visual-"));
  const chrome = spawn(
    executable,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      "--window-size=1280,800",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      `--user-data-dir=${profile}`
    ],
    { stdio: "ignore" }
  );

  let page;
  try {
    await waitForChrome(port);
    const target = await (
      await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })
    ).json();
    page = createCdp(target.webSocketDebuggerUrl);
    await page.ready;
    await page.send("Page.enable");
    await page.send("Network.enable");
    await page.send("Runtime.enable");
    await page.send("Network.setCacheDisabled", { cacheDisabled: true });

    for (const viewport of VIEWPORTS) {
      const tag = String(viewport.width);
      console.log(`\n${tag}px × ${viewport.height}px`);
      await page.send("Emulation.setDeviceMetricsOverride", {
        width: viewport.width,
        height: viewport.height,
        deviceScaleFactor: 1,
        mobile: viewport.width < 500
      });
      // Headless Chrome can report reduced motion by default, which would make
      // every "normal" screenshot static and the reduced-motion pass vacuous.
      await page.send("Emulation.setEmulatedMedia", {
        features: [
          { name: "prefers-reduced-motion", value: "no-preference" },
          // Pin the scheme so the main screenshots are the light theme and do
          // not change with the machine that runs the harness.
          { name: "prefers-color-scheme", value: "light" }
        ]
      });

      for (const route of selected) {
        const label = `${tag} ${route.name}`;
        await page.send("Network.clearBrowserCookies");
        if (route.role) {
          const token = await sessionFor(route.role);
          await page.send("Network.setCookie", {
            name: "session_token",
            value: token,
            url: BASE,
            path: "/"
          });
          await sleep(250);
        }

        await load(page, route.path);
        await capture(page, join(OUT, `${tag}-${route.name}.png`));

        const exceptions = page.events.filter((event) => event.method === "Runtime.exceptionThrown");
        if (exceptions.length) {
          fail(
            `${label}: JavaScript exception`,
            exceptions[0].params?.exceptionDetails?.text ?? "unknown"
          );
        } else {
          pass(`${label}: no JavaScript exception`);
        }

        const state = await auditPage(page, label);
        if (state.path !== route.path) {
          fail(`${label}: stayed on ${route.path}`, `redirected to ${state.path}`);
        } else {
          pass(`${label}: stayed on ${route.path}`);
        }
        console.log(`       ${OUT}/${tag}-${route.name}.png`);
      }

      // The header should step aside on the way down and come back on the way up.
      await page.send("Network.clearBrowserCookies");
      await load(page, "/");
      await evaluate(
        page,
        "window.scrollTo(0, Math.min(700, document.body.scrollHeight - innerHeight))"
      );
      await sleep(700);
      await capture(page, join(OUT, `${tag}-home-scrolled.png`));
      const scrolled = await evaluate(
        page,
        `(() => {
          const header = document.querySelector(".site-header");
          const progress = document.querySelector(".stitch-progress");
          const style = progress ? getComputedStyle(progress) : null;
          const thread = progress ? getComputedStyle(progress, "::after") : null;
          return {
            hidden: header?.dataset.hidden,
            progressDisplay: style?.display ?? "missing",
            progressAnimation: thread?.animationName ?? "missing",
            progressTransform: thread?.transform ?? "missing",
            reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches
          };
        })()`
      );
      if (scrolled.reducedMotion === false) pass(`${tag} normal motion preference is active`);
      else fail(`${tag} normal motion preference is active`, "headless reported reduce");
      if (scrolled.hidden === "true") pass(`${tag} header hides on scroll down`);
      else fail(`${tag} header hides on scroll down`, `data-hidden=${scrolled.hidden}`);
      // The reading line is a desktop affordance; phones keep the full width.
      if (viewport.width < 1180 && scrolled.progressDisplay === "none") {
        pass(`${tag} reading stitch is off on narrow screens`);
      } else if (scrolled.progressDisplay !== "none" && scrolled.progressAnimation === "stitch-draw") {
        pass(`${tag} reading stitch is present`);
      } else {
        fail(
          `${tag} reading stitch is present`,
          `display=${scrolled.progressDisplay} animation=${scrolled.progressAnimation}`
        );
      }
      if (
        viewport.width < 1180 ||
        (scrolled.progressTransform !== "none" && scrolled.progressTransform !== "missing")
      ) {
        pass(`${tag} reading stitch follows scroll`);
      } else {
        fail(`${tag} reading stitch follows scroll`, `transform=${scrolled.progressTransform}`);
      }

      await evaluate(page, "window.scrollBy(0, -320)");
      await sleep(500);
      const returned = await evaluate(
        page,
        `document.querySelector(".site-header")?.dataset.hidden ?? "missing"`
      );
      if (returned === "false") pass(`${tag} header returns on scroll up`);
      else fail(`${tag} header returns on scroll up`, `data-hidden=${returned}`);

      // Reduced motion: every reveal has to resolve to visible content.
      await page.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "reduce" }]
      });
      await load(page, "/");
      await evaluate(page, "window.scrollTo(0, 640)");
      await sleep(600);
      await capture(page, join(OUT, `${tag}-reduced-motion.png`));
      const reduced = await evaluate(
        page,
        `(() => {
          const reveal = document.querySelector(".reveal");
          const progress = document.querySelector(".stitch-progress");
          const hero = document.querySelector(".hero-copy > *");
          const wordmark = document.querySelector(".footer-wordmark");
          const heroStyle = hero ? getComputedStyle(hero) : null;
          return {
            media: matchMedia("(prefers-reduced-motion: reduce)").matches,
            revealClip: reveal ? getComputedStyle(reveal).clipPath : "missing",
            revealOpacity: reveal ? getComputedStyle(reveal).opacity : "missing",
            progressDisplay: progress ? getComputedStyle(progress).display : "missing",
            heroAnimation: heroStyle?.animationName ?? "missing",
            heroDuration: heroStyle?.animationDuration ?? "missing",
            wordmarkOpacity: wordmark ? getComputedStyle(wordmark).opacity : "missing"
          };
        })()`
      );
      if (reduced.media) pass(`${tag} reduced-motion media query is active`);
      else fail(`${tag} reduced-motion media query is active`, "matchMedia false");
      if (reduced.revealClip === "none" && reduced.revealOpacity === "1") {
        pass(`${tag} reveals resolve to visible content`);
      } else {
        fail(
          `${tag} reveals resolve to visible content`,
          `clip-path=${reduced.revealClip} opacity=${reduced.revealOpacity}`
        );
      }
      if (reduced.progressDisplay === "none") pass(`${tag} reading stitch is hidden`);
      else fail(`${tag} reading stitch is hidden`, `display=${reduced.progressDisplay}`);
      // Browsers shorten animation-duration to a near-zero value under reduce,
      // and report it either as "0.01ms" or as a small number of seconds.
      const heroSeconds = reduced.heroDuration.endsWith("s")
        ? parseFloat(reduced.heroDuration)
        : Number.NaN;
      if (reduced.heroAnimation === "none" || heroSeconds <= 0.02) {
        pass(`${tag} hero entrance is disabled`);
      } else {
        fail(
          `${tag} hero entrance is disabled`,
          `animation=${reduced.heroAnimation} duration=${reduced.heroDuration}`
        );
      }
      if (reduced.wordmarkOpacity === "1") pass(`${tag} footer wordmark is visible`);
      else fail(`${tag} footer wordmark is visible`, `opacity=${reduced.wordmarkOpacity}`);
      console.log(`       ${OUT}/${tag}-reduced-motion.png`);

      await page.send("Emulation.setEmulatedMedia", {
        features: [
          { name: "prefers-reduced-motion", value: "no-preference" },
          { name: "prefers-color-scheme", value: "dark" }
        ]
      });
      await load(page, "/");
      await sleep(400);
      await capture(page, join(OUT, `${tag}-home-dark.png`));
      console.log(`       ${OUT}/${tag}-home-dark.png`);

      await page.send("Emulation.setEmulatedMedia", {
        features: [
          { name: "prefers-reduced-motion", value: "no-preference" },
          { name: "prefers-color-scheme", value: "light" }
        ]
      });
    }
  } finally {
    page?.close();
    chrome.kill();
    await sleep(300);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // Chrome can keep a handle on Windows; a temp folder is harmless.
    }
  }

  console.log(`\n${checks.length} checks passed, ${failures.length} failed.`);
  if (failures.length) {
    console.error("\nFailures:");
    for (const failure of failures) console.error(`- ${failure}`);
    process.exitCode = 1;
  } else {
    console.log(`Screenshots written to ${OUT}/`);
  }
}

run().catch((error) => {
  console.error(`\nvisual: ${error.message}`);
  process.exitCode = 1;
});
