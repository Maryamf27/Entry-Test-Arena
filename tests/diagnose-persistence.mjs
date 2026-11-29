/**
 * Minimal diagnostic: starts the mock + dev server exactly as the full E2E does,
 * waits for the server to be ready, then fires ONLY the 8 persistence-section
 * requests and prints the raw result (status code or error cause).
 *
 * Run from the project root:
 *   node tests/diagnose-persistence.mjs
 */
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startMock, STUDENT, questions, attempts, SUBJECT_ID } from "./mock-supabase.mjs";

const MOCK_PORT = 54399;
const APP_PORT  = 3199;
const NEXT_CLI  = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));

// ── 1. start mock ────────────────────────────────────────────────────────────
const mock = await startMock(MOCK_PORT);
console.log(`[diag] mock listening on 127.0.0.1:${MOCK_PORT}`);

// ── 2. start Next.js dev server ──────────────────────────────────────────────
const app = spawn(process.execPath, [NEXT_CLI, "dev", "-p", String(APP_PORT)], {
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL:  `http://127.0.0.1:${MOCK_PORT}`,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-role",
    NEXT_TELEMETRY_DISABLED: "1",
  },
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
});
let appLog = "";
app.stdout.on("data", (d) => (appLog += d));
app.stderr.on("data", (d) => (appLog += d));

const cleanup = () => {
  if (process.platform === "win32") {
    try { spawnSync("taskkill.exe", ["/pid", String(app.pid), "/t", "/f"], { stdio: "ignore" }); } catch {}
    const listeners = spawnSync("netstat.exe", ["-ano"], { encoding: "utf-8" }).stdout ?? "";
    for (const line of listeners.split(/\r?\n/)) {
      if (!line.includes(`:${APP_PORT}`) || !line.includes("LISTENING")) continue;
      const pid = line.trim().split(/\s+/).at(-1);
      if (pid && /^\d+$/.test(pid)) {
        try { spawnSync("taskkill.exe", ["/pid", pid, "/t", "/f"], { stdio: "ignore" }); } catch {}
      }
    }
  } else {
    try { process.kill(-app.pid, "SIGKILL"); } catch {}
  }
  mock.close();
};
process.on("exit", cleanup);

// ── 3. wait for dev server ───────────────────────────────────────────────────
const BASE = `http://127.0.0.1:${APP_PORT}`;
let serverReady = false;
for (let i = 0; i < 120; i++) {
  try {
    await fetch(`${BASE}/api/practice/questions`);
    serverReady = true;
    console.log(`[diag] dev server ready after ${i + 1}s`);
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 1000));
  }
}
if (!serverReady) {
  console.error("[diag] dev server never became ready. Last log:\n", appLog.slice(-2000));
  process.exit(1);
}

// ── 4. build auth session cookie (identical to full E2E) ─────────────────────
const cookieName = `sb-${new URL(`http://127.0.0.1:${MOCK_PORT}`).hostname.split(".")[0]}-auth-token`;
const session = {
  access_token: STUDENT.token, token_type: "bearer", expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "rt",
  user: { id: STUDENT.id, aud: "authenticated", role: "authenticated", email: STUDENT.email,
          app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" },
};
const AUTH = { Cookie: `${cookieName}=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}` };

const send = async (path, body, { auth = true } = {}) => {
  try {
    const r = await fetch(BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(auth ? AUTH : {}) },
      body: JSON.stringify(body),
    });
    return { ok: true, status: r.status, text: await r.text() };
  } catch (err) {
    return { ok: false, error: err.cause?.code ?? err.cause?.message ?? err.message };
  }
};
const get = async (path) => {
  try {
    const r = await fetch(BASE + path);
    return { ok: true, status: r.status };
  } catch (err) {
    return { ok: false, error: err.cause?.code ?? err.cause?.message ?? err.message };
  }
};

// ── 5. fire each of the 8 persistence probes individually ────────────────────
console.log("\n[diag] === persistence probe results ===\n");

// (a) mock-tests GET without auth — first request that fails in test #1
const r1 = await get("/api/mock-tests");
console.log("GET  /api/mock-tests (no auth)          →", r1);

// (b) attempts POST without auth — also in test #1
const r2 = await send("/api/practice/attempts", { subject: "biology" }, { auth: false });
console.log("POST /api/practice/attempts (no auth)   →", r2);

// (c) history GET without auth — test #1
const r3 = await get("/api/practice/history");
console.log("GET  /api/practice/history (no auth)    →", r3);

// (d) attempts POST WITH auth — test #2
const r4 = await send("/api/practice/attempts", { subject: "biology" }, { auth: true });
console.log("POST /api/practice/attempts (with auth) →", r4);

// (e) attempts POST with ecat subject — test #3
const r5 = await send("/api/practice/attempts", { subject: "ecat_mathematics" }, { auth: true });
console.log("POST /api/practice/attempts (ecat_math) →", r5);

// (f) start rejects unknown subject
const r6 = await send("/api/practice/attempts", { subject: "astrology" }, { auth: true });
console.log("POST /api/practice/attempts (bad subj)  →", r6);

// (g) GET /api/practice/submit (should be 405)
const r7 = await get("/api/practice/submit");
console.log("GET  /api/practice/submit               →", r7);

// (h) mock server still alive?
try {
  const ping = await fetch(`http://127.0.0.1:${MOCK_PORT}/auth/v1/user`,
    { headers: { authorization: `Bearer ${STUDENT.token}` } });
  console.log("\n[diag] mock server ping →", ping.status);
} catch (err) {
  console.error("\n[diag] mock server DEAD →", err.cause?.code ?? err.message);
}

// (i) check if dev server still alive
const still = await get("/api/practice/questions?subject=biology");
console.log("[diag] dev server still alive →", still);

// (j) print last 1 kB of dev server log to catch any crash
console.log("\n[diag] last 1kB of dev server log:\n", appLog.slice(-1000));

cleanup();
process.exit(0);
