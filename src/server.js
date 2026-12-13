import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { WebSocketServer } from "ws";
import {
  handleDtmf,
  handleInterrupt,
  handlePrompt,
  handleRelayError,
  handleSilence,
  sessionFromSetup,
  SIM_PHONE,
} from "./agent.js";
import { placeCall } from "./calls.js";
import { loadConfig, loadDotEnv, speechProfile } from "./config.js";
import { createLlm } from "./llm.js";
import { normalizeE164 } from "./scrub.js";
import { publicRequestUrl, validTwilioSignature } from "./signature.js";
import { cancelBooking, clearPhone, closeHandoff, confirmBooking, moveBooking, openDatabase, queue, seed } from "./store.js";
import { conversationRelayTwiml, hangupTwiml, sayTwiml } from "./twiml.js";

const PUBLIC_DIR = path.resolve("public");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

export async function startServer({ env = process.env, port, host } = {}) {
  const config = loadConfig(env);
  const db = openDatabase(config.dbPath);
  seed(db);
  const runtime = { store: db, llm: createLlm(config), config };
  const sockets = new Map();
  const callLimits = new Map();
  const server = http.createServer((req, res) => {
    handleRequest(req, res, { config, db, runtime, callLimits }).catch((error) => {
      if (!res.headersSent) sendText(res, 500, "Erreur interne.");
      console.error("http_error", error?.name || "Error");
    });
  });
  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    const pathname = new URL(req.url || "/", "http://localhost").pathname;
    if (pathname !== "/relay") {
      socket.destroy();
      return;
    }
    if (config.validateTwilio && !validTwilioSignature(config.twilioToken, websocketUrl(req, config), {}, req.headers["x-twilio-signature"])) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });
  wss.on("connection", (ws) => attachRelay(ws, runtime, sockets));

  await new Promise((resolve) => {
    server.listen(port ?? config.port, host || config.host, resolve);
  });
  const address = server.address();
  return {
    server,
    port: address.port,
    host: address.address,
    config,
    close() {
      for (const timer of sockets.values()) clearTimeout(timer);
      return new Promise((resolve, reject) => {
        wss.close();
        server.close((error) => {
          try {
            db.close();
          } catch {
            // Already closed in a test.
          }
          if (error) reject(error);
          else resolve();
        });
      });
    },
  };
}

function attachRelay(ws, runtime, sockets) {
  let session = null;
  const send = (message) => {
    if (ws.readyState === 1) ws.send(JSON.stringify(message));
  };
  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (msg.type === "setup") {
      const existing = runtime.sessions?.get(msg.callSid);
      if (existing && msg.connectionType === "reconnect") {
        existing.send = send;
        existing.disconnectedAt = 0;
        session = existing;
        return;
      }
      session = sessionFromSetup(msg, speechOf(runtime.config), send);
      remember(runtime, sockets, session);
      armSilence(runtime, session);
      return;
    }
    if (!session) return;
    if (msg.type === "prompt") {
      handlePrompt(runtime, session, msg).catch((error) => console.error("prompt", error?.name || "Error"));
    } else if (msg.type === "interrupt") {
      handleInterrupt(session, msg);
    } else if (msg.type === "dtmf") {
      handleDtmf(runtime, session, String(msg.digit || ""));
    } else if (msg.type === "error") {
      handleRelayError(session, msg.description || "");
    }
  });
  ws.on("close", () => {
    if (!session) return;
    clearTimeout(session.silenceTimer);
    session.disconnectedAt = Date.now();
    const timer = setTimeout(() => {
      if (runtime.sessions?.get(session.callSid)?.disconnectedAt) runtime.sessions.delete(session.callSid);
    }, 30_000);
    sockets.set(session.callSid, timer);
  });
}

function remember(runtime, sockets, session) {
  if (!runtime.sessions) runtime.sessions = new Map();
  const pending = sockets.get(session.callSid);
  if (pending) clearTimeout(pending);
  runtime.sessions.set(session.callSid, session);
}

function armSilence(runtime, session) {
  clearTimeout(session.silenceTimer);
  session.silenceTimer = setTimeout(() => {
    handleSilence(runtime, session).catch((error) => console.error("silence", error?.name || "Error"));
  }, 8000);
}

async function handleRequest(req, res, ctx) {
  const url = new URL(req.url || "/", "http://localhost");
  if (req.method === "GET" && url.pathname === "/api/health") {
    return sendJson(res, 200, health(ctx));
  }
  if (req.method === "POST" && (url.pathname === "/voice/inbound" || url.pathname === "/voice/outbound")) {
    return voiceWebhook(req, res, ctx, url);
  }
  if (req.method === "POST" && url.pathname === "/voice/action") {
    const params = await readForm(req);
    if (!authorizedTwilio(req, ctx.config, params)) return sendText(res, 403, "Signature Twilio refusée.");
    return sendXml(res, hangupTwiml());
  }
  if (req.method === "POST" && url.pathname === "/api/simulate/turn") {
    if (!simulatorAllowed(req, ctx.config)) return sendJson(res, 403, { error: "simulator_is_local" });
    return simulateTurn(req, res, ctx);
  }
  if (req.method === "POST" && url.pathname === "/api/simulate/reset") {
    if (!simulatorAllowed(req, ctx.config)) return sendJson(res, 403, { error: "simulator_is_local" });
    clearPhone(ctx.db, SIM_PHONE);
    ctx.runtime.simSessions = new Map();
    return sendJson(res, 200, { ok: true });
  }
  if (url.pathname.startsWith("/api/staff/") || url.pathname === "/api/staff") {
    if (!staffAllowed(req, ctx.config)) return sendJson(res, 401, { error: "staff_pin_required" });
    return staffApi(req, res, ctx, url);
  }
  if (req.method === "POST" && url.pathname === "/api/call") {
    if (!callAllowed(req, ctx.config)) return sendJson(res, 401, { error: "demo_token_required" });
    return callApi(req, res, ctx);
  }
  if (req.method === "GET") return serveStatic(req, res, url.pathname);
  sendText(res, 404, "Introuvable.");
}

async function voiceWebhook(req, res, ctx, url) {
  const params = await readForm(req);
  if (!authorizedTwilio(req, ctx.config, params)) return sendText(res, 403, "Signature Twilio refusée.");
  const base = requestBase(req, ctx.config);
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(base)) {
    return sendXml(res, sayTwiml("Cette adresse n'est pas publique. Réglez PUBLIC_BASE_URL avec l'adresse https du tunnel."));
  }
  const bookingRef = url.searchParams.get("bookingRef") || "";
  const direction = url.pathname.endsWith("/outbound") ? "outbound" : "inbound";
  return sendXml(res, conversationRelayTwiml({ baseUrl: base, direction, bookingRef, config: ctx.config }));
}

async function simulateTurn(req, res, ctx) {
  const body = await readJson(req);
  const sessionId = String(body.sessionId || "local").replace(/[^\w-]/g, "").slice(0, 40) || "local";
  const text = String(body.text || "").slice(0, 2000);
  if (!text.trim()) return sendJson(res, 400, { error: "empty" });
  if (!ctx.runtime.simSessions) ctx.runtime.simSessions = new Map();
  let bucket = ctx.runtime.simSessions.get(sessionId);
  if (!bucket) {
    const messages = [];
    const session = sessionFromSetup(
      {
        callSid: `sim-${sessionId}`,
        from: SIM_PHONE,
        to: "",
        direction: "inbound",
        customParameters: { direction: "simulator" },
      },
      speechOf(ctx.config),
      (message) => messages.push(message),
    );
    bucket = { session, messages };
    ctx.runtime.simSessions.set(sessionId, bucket);
  }
  bucket.messages.length = 0;
  await handlePrompt(ctx.runtime, bucket.session, { voicePrompt: text, lang: body.lang || "", last: true });
  const reply = bucket.messages
    .filter((message) => message.type === "text")
    .map((message) => message.token)
    .join("");
  return sendJson(res, 200, {
    language: bucket.session.language,
    messages: bucket.messages,
    reply,
    trace: bucket.session.trace || [],
    queue: queue(ctx.db),
    llm: ctx.runtime.llm.provider,
  });
}

async function staffApi(req, res, ctx, url) {
  if (req.method === "GET" && url.pathname === "/api/staff/queue") return sendJson(res, 200, queue(ctx.db));
  const confirm = url.pathname.match(/^\/api\/staff\/bookings\/(AG-\d+)\/(confirm|cancel|move)$/);
  if (req.method === "POST" && confirm) {
    const body = await readJson(req);
    const ref = confirm[1];
    const action = confirm[2];
    const note = String(body.note || "").slice(0, 280);
    if (action === "confirm") {
      const booking = confirmBooking(ctx.db, ref, note || "Confirmé au guichet.");
      return sendJson(res, booking ? 200 : 404, booking ? { ok: true, booking } : { error: "not_found" });
    }
    if (action === "cancel") {
      const booking = cancelBooking(ctx.db, ref, note || "Annulé par le guichetier.");
      return sendJson(res, booking ? 200 : 404, booking ? { ok: true, booking } : { error: "not_found" });
    }
    const moved = moveBooking(ctx.db, ref, String(body.slotId || ""), note);
    return sendJson(res, moved.ok ? 200 : 409, moved);
  }
  const handoff = url.pathname.match(/^\/api\/staff\/handoffs\/(\d+)\/close$/);
  if (req.method === "POST" && handoff) {
    return sendJson(res, 200, { ok: true, handoff: closeHandoff(ctx.db, Number(handoff[1])) });
  }
  return sendJson(res, 404, { error: "not_found" });
}

async function callApi(req, res, ctx) {
  const body = await readJson(req);
  const to = normalizeE164(body.to);
  if (!to) return sendJson(res, 400, { error: "invalid_number" });
  if (!allowCall(to, ctx.callLimits)) return sendJson(res, 429, { error: "rate_limited" });
  const result = await placeCall({ config: ctx.config, to, bookingRef: String(body.bookingRef || "") });
  return sendJson(res, result.ok ? 200 : 400, result);
}

function allowCall(to, limits) {
  const now = Date.now();
  const recent = (limits.get(to) || []).filter((stamp) => now - stamp < 60 * 60 * 1000);
  if (recent.length >= 5) {
    limits.set(to, recent);
    return false;
  }
  recent.push(now);
  limits.set(to, recent);
  return true;
}

function health(ctx) {
  const speech = speechProfile(ctx.config);
  return {
    ok: true,
    llm: ctx.runtime.llm.provider,
    twilio: Boolean(ctx.config.twilioSid && ctx.config.twilioToken && ctx.config.twilioFrom),
    outboundReady: Boolean(ctx.config.publicBaseUrl && ctx.config.allowlist.length && ctx.config.twilioFrom),
    speech: {
      french: "fr-FR",
      listenArabic: speech.arabicStt,
      speakArabic: speech.speakArabic,
      fallback: "Modern Standard Arabic",
    },
  };
}

function authorizedTwilio(req, config, params) {
  if (!config.validateTwilio) return true;
  return validTwilioSignature(config.twilioToken, publicRequestUrl(req, config), params, req.headers["x-twilio-signature"]);
}

function requestBase(req, config) {
  if (config.publicBaseUrl) return config.publicBaseUrl;
  const forwarded = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const proto = forwarded || "http";
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "localhost").split(",")[0].trim();
  return `${proto}://${host}`;
}

function websocketUrl(req, config) {
  const base = (config.publicBaseUrl || requestBase(req, config)).replace(/^http/i, "ws");
  return `${base}${req.url || "/relay"}`;
}

function speechOf(config) {
  return {
    frenchVoice: config.frenchVoice,
    arabicVoice: config.arabicVoice,
    arabicStt: config.arabicStt,
    arabicSttModel: config.arabicSttModel,
  };
}

function localRequest(req) {
  const host = String(req.headers.host || "").replace(/:\d+$/, "");
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

function staffAllowed(req, config) {
  if (localRequest(req)) return true;
  return Boolean(config.staffPin) && req.headers["x-staff-pin"] === config.staffPin;
}

function callAllowed(req, config) {
  if (localRequest(req)) return true;
  return Boolean(config.demoCallToken) && req.headers["x-demo-token"] === config.demoCallToken;
}

function simulatorAllowed(req, config) {
  return localRequest(req) || config.publicSimulator;
}

function serveStatic(req, res, pathname) {
  const pages = {
    "/": "index.html",
    "/simulate": "simulate.html",
    "/staff": "staff.html",
    "/try": "try.html",
  };
  const relative = pages[pathname] || pathname.replace(/^\/+/, "");
  const file = path.resolve(PUBLIC_DIR, relative);
  if (!file.startsWith(PUBLIC_DIR + path.sep) && file !== PUBLIC_DIR) return sendText(res, 403, "Interdit.");
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return sendText(res, 404, "Introuvable.");
  const type = TYPES[path.extname(file)] || "application/octet-stream";
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
}

async function readBody(req, limit = 100_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) {
      const error = new Error("too_large");
      error.name = "PayloadTooLarge";
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readForm(req) {
  const raw = await readBody(req);
  return Object.fromEntries(new URLSearchParams(raw.toString()));
}

async function readJson(req) {
  const raw = await readBody(req);
  if (!raw.length) return {};
  return JSON.parse(raw.toString());
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

function sendXml(res, xml) {
  res.writeHead(200, { "Content-Type": "text/xml; charset=utf-8" });
  res.end(xml);
}

function sendText(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
  loadDotEnv();
  startServer()
    .then(({ host, port }) => {
      const shown = host === "127.0.0.1" || host === "::1" ? "localhost" : host;
      console.log(`Allo Guichet  http://${shown}:${port}`);
      console.log(`Simulateur    http://${shown}:${port}/simulate`);
      console.log(`Guichetier    http://${shown}:${port}/staff`);
      console.log(`Rappel        http://${shown}:${port}/try`);
    })
    .catch((error) => {
      console.error("start_failed", error?.name || "Error");
      process.exitCode = 1;
    });
}
