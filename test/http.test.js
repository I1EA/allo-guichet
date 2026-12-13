import assert from "node:assert/strict";
import test from "node:test";
import { startServer } from "../src/server.js";
import { twilioSignature } from "../src/signature.js";

async function withServer(env, fn) {
  const app = await startServer({ port: 0, host: "127.0.0.1", env });
  try {
    await fn(app);
  } finally {
    await app.close();
  }
}

test("local simulator books, the clerk confirms, and the line says so", async () => {
  await withServer(
    {
      LLM_PROVIDER: "mock",
      DATABASE_PATH: ":memory:",
      PUBLIC_BASE_URL: "https://example.test",
      TWILIO_AUTH_TOKEN: "test-token",
      TWILIO_VALIDATE: "true",
      GEMINI_API_KEY: "super-secret-gemini",
    },
    async ({ port }) => {
      const base = `http://127.0.0.1:${port}`;
      const first = await post(base, "/api/simulate/turn", {
        sessionId: "demo",
        text: "Bonjour, j'ai besoin d'un certificat de résidence à Casablanca. Je m'appelle Sara.",
      });
      assert.equal(first.status, 200);
      const offer = await first.json();
      assert.match(offer.reply, /CIN|résidence/i);
      assert.equal(/AG-\d+/.test(offer.reply), false);

      const second = await post(base, "/api/simulate/turn", { sessionId: "demo", text: "Oui, le matin." });
      const booked = await second.json();
      const ref = booked.reply.match(/AG-\d+/)?.[0];
      assert.ok(ref);
      assert.equal(booked.queue.pending.some((item) => item.ref === ref), true);

      const confirmed = await post(base, `/api/staff/bookings/${ref}/confirm`, { note: "Confirmé au guichet." });
      assert.equal(confirmed.status, 200);

      const status = await post(base, "/api/simulate/turn", { sessionId: "demo", text: "Où en est mon dossier ?" });
      const body = await status.json();
      assert.match(body.reply, /confirmé/i);

      const home = await fetch(`${base}/simulate`);
      assert.equal(home.status, 200);
      assert.match(await home.text(), /Salma/);

      const params = { CallSid: "CA123", From: "+212600000001" };
      const good = twilioSignature("test-token", "https://example.test/voice/inbound", params);
      const voice = await fetch(`${base}/voice/inbound`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Twilio-Signature": good },
        body: new URLSearchParams(params),
      });
      const xml = await voice.text();
      assert.equal(voice.status, 200);
      assert.match(xml, /<ConversationRelay /);
      assert.equal(xml.includes("test-token"), false);
      assert.equal(xml.includes("super-secret-gemini"), false);

      const bad = await fetch(`${base}/voice/inbound`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Twilio-Signature": "nope" },
        body: new URLSearchParams(params),
      });
      assert.equal(bad.status, 403);
    },
  );
});

test("a localhost webhook without a public URL does not point Twilio at the laptop", async () => {
  await withServer({ LLM_PROVIDER: "mock", DATABASE_PATH: ":memory:", TWILIO_VALIDATE: "false" }, async ({ port }) => {
    const response = await fetch(`http://127.0.0.1:${port}/voice/inbound`, { method: "POST", body: "CallSid=CA1" });
    const xml = await response.text();
    assert.match(xml, /PUBLIC_BASE_URL/);
    assert.equal(xml.includes("<ConversationRelay"), false);
  });
});

async function post(base, pathname, body) {
  return fetch(`${base}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
