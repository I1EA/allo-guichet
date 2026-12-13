import assert from "node:assert/strict";
import test from "node:test";
import { createSession, handleInterrupt, handlePrompt, handleSilence, sessionFromSetup, SIM_PHONE } from "../src/agent.js";
import { createMockLlm } from "../src/mock-llm.js";
import { confirmBooking, lookupBooking, openDatabase, queue, seed } from "../src/store.js";

function harness() {
  const store = openDatabase(":memory:");
  seed(store, new Date("2026-12-14T08:00:00Z"));
  const events = [];
  const session = createSession({
    callSid: "test",
    from: SIM_PHONE,
    send: (message) => events.push(message),
  });
  const runtime = { store, llm: createMockLlm() };
  return { store, events, session, runtime };
}

function spoken(events) {
  return events.filter((event) => event.type === "text").map((event) => event.token).join("");
}

test("books only after the caller accepts, then reports the clerk decision", async () => {
  const { store, events, session, runtime } = harness();
  await handlePrompt(runtime, session, {
    voicePrompt: "Bonjour, j'ai besoin d'un certificat de résidence à Casablanca. Je m'appelle Sara.",
    last: true,
  });
  const offer = spoken(events);
  assert.match(offer, /résidence|CIN/i);
  assert.match(offer, /\d{2}:\d{2}/);
  assert.equal(lookupBooking(store, { phone: SIM_PHONE }).found, false);
  assert.equal(/AG-\d+/.test(offer), false);

  events.length = 0;
  await handlePrompt(runtime, session, { voicePrompt: "Oui, le matin.", last: true });
  const booked = spoken(events);
  assert.match(booked, /AG-\d+/);
  assert.match(booked, /attente/i);
  const pending = lookupBooking(store, { phone: SIM_PHONE });
  assert.equal(pending.booking.status, "pending_clerk");
  confirmBooking(store, pending.booking.ref, "Confirmé au guichet");

  events.length = 0;
  await handlePrompt(runtime, session, { voicePrompt: "darija, wach khassni chi wara9a okhra?", last: true });
  const arabic = spoken(events);
  assert.match(arabic, /لا يتوفر صوت بالدارجة/);
  assert.match(arabic, /البطاقة/);
  assert.ok(events.some((event) => event.type === "config" && event.session?.ttsLanguage === "ar-XA"));
  assert.equal(events.filter((event) => event.type === "text" && event.last).length > 0, true);

  events.length = 0;
  await handlePrompt(runtime, session, { voicePrompt: "Wash t2akkad l-guichetier?", last: true });
  const status = spoken(events);
  assert.match(status, /أكد|confirmé/i);
  assert.equal(status.includes("لا يتوفر صوت بالدارجة"), false);
  assert.equal(queue(store).pending.length, 0);
});

test("an interruption keeps only the speech already heard", async () => {
  const events = [];
  const session = createSession({
    callSid: "cut",
    send: (message) => {
      events.push(message);
      if (message.type === "text" && message.token.includes("Bonjour") && !session.interrupted) {
        handleInterrupt(session, { utteranceUntilInterrupt: "Bonjour" });
      }
    },
  });
  const runtime = {
    store: openDatabase(":memory:"),
    llm: {
      async *streamTurn() {
        yield { type: "text", text: "Bonjour, voici les papiers. Et encore une longue suite." };
      },
    },
  };
  seed(runtime.store);
  await handlePrompt(runtime, session, { voicePrompt: "bonjour", last: true });
  const said = spoken(events);
  assert.equal(said.includes("Et encore"), false);
  const modelText = session.history.filter((turn) => turn.role === "model").map((turn) => turn.parts.map((part) => part.text || "").join(" ")).join(" ");
  assert.match(modelText, /Bonjour/);
});

test("a model failure still leaves a note for the clerk", async () => {
  const { store, events, session } = harness();
  const runtime = {
    store,
    llm: {
      async *streamTurn() {
        throw Object.assign(new Error("down"), { name: "GeminiError" });
      },
    },
  };
  await handlePrompt(runtime, session, { voicePrompt: "Bonjour", last: true });
  assert.match(spoken(events), /guichetier/i);
  assert.equal(queue(store).handoffs.length, 1);
});

test("a partial transcript does not start a reply", async () => {
  const { events, session, runtime } = harness();
  await handlePrompt(runtime, session, { voicePrompt: "Bonjour", last: false });
  assert.equal(events.length, 0);
  assert.equal(session.history.length, 0);
});

test("outbound silence reads the file on the person's number", async () => {
  const { store, events } = harness();
  const slotRuntime = { store, llm: createMockLlm() };
  const inbound = createSession({ callSid: "in", from: "+212644444444", send: () => {} });
  await handlePrompt(slotRuntime, inbound, {
    voicePrompt: "Je m'appelle Sara. Certificat de résidence à Rabat. Oui, le matin.",
    last: true,
  });
  const found = lookupBooking(store, { phone: "+212644444444" });
  assert.equal(found.found, true);
  const session = sessionFromSetup(
    {
      callSid: "out",
      from: "+10000000000",
      to: "+212644444444",
      direction: "outbound-api",
      customParameters: { direction: "outbound", bookingRef: found.booking.ref },
    },
    undefined,
    (message) => events.push(message),
  );
  assert.equal(session.from, "+212644444444");
  await handleSilence(slotRuntime, session);
  assert.match(spoken(events), new RegExp(found.booking.ref));
});
