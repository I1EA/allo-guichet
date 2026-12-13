import {
  APOLOGY,
  FILLER,
  FRENCH_SWITCH_LINE,
  GOODBYE,
  INBOUND_NUDGE,
  MSA_FALLBACK_LINE,
  detectLanguage,
  languageSwitchMessage,
} from "./languages.js";
import { buildSystem } from "./prompts.js";
import { scrubText } from "./scrub.js";
import { createHandoff } from "./store.js";
import { runTool } from "./tools.js";

export const SIM_PHONE = "+212600000001";

export function createSession({
  callSid,
  from = SIM_PHONE,
  to = "",
  direction = "inbound",
  bookingRef = "",
  send = () => {},
  speech,
}) {
  return {
    callSid,
    from,
    to,
    direction,
    bookingRef,
    send,
    speech: speech || {
      frenchVoice: "fr-FR-Chirp3-HD-Aoede",
      arabicVoice: "ar-XA-Chirp3-HD-Aoede",
      arabicStt: "ar-MA",
      arabicSttModel: "telephony",
    },
    language: "fr",
    appliedLanguage: "fr",
    announcedAr: false,
    arabicSttFallback: false,
    history: [],
    generation: 0,
    abort: null,
    interrupted: false,
    spoken: "",
    committed: false,
    heardSomething: false,
    silenceTimer: null,
    lastRef: bookingRef || "",
    trace: [],
    ended: false,
  };
}

export function sessionFromSetup(msg, speech, send) {
  const custom = msg.customParameters || {};
  const direction =
    custom.direction || (String(msg.direction || "").toLowerCase().includes("outbound") ? "outbound" : "inbound");
  const citizen = direction === "outbound" ? msg.to || msg.from : msg.from;
  return createSession({
    callSid: msg.callSid,
    from: citizen,
    to: msg.to || "",
    direction,
    bookingRef: custom.bookingRef || "",
    send,
    speech,
  });
}

export async function handlePrompt(runtime, session, { voicePrompt = "", lang = "", last = true } = {}) {
  if (last === false || session.ended) return;
  const text = String(voicePrompt || "").trim();
  if (!text) return;
  session.heardSomething = true;
  clearSilence(session);
  session.generation += 1;
  const generation = session.generation;
  session.abort?.abort();
  session.interrupted = false;
  session.spoken = "";
  session.committed = false;
  session.trace = [];
  session.language = detectLanguage(text, lang, session.language);
  applyLanguage(session, generation);
  if (stale(session, generation)) return;
  session.history.push({ role: "user", parts: [{ text: text.slice(0, 2000) }] });
  trimHistory(session);
  await think(runtime, session, generation);
}

export async function handleSilence(runtime, session) {
  if (session.ended || session.heardSomething || session.history.length) return;
  session.heardSomething = true;
  session.generation += 1;
  const generation = session.generation;
  if (session.direction === "outbound" || session.bookingRef) {
    session.history.push({ role: "user", parts: [{ text: "QUIET_PICKUP" }] });
    await think(runtime, session, generation);
    return;
  }
  deliverSpeech(session, generation, INBOUND_NUDGE[session.language] || INBOUND_NUDGE.fr, true);
}

export function handleInterrupt(session, { utteranceUntilInterrupt = "" } = {}) {
  session.interrupted = true;
  session.abort?.abort();
  const heard = String(utteranceUntilInterrupt || "").trim();
  closeDanglingTools(session);
  if (!heard || session.committed) {
    if (heard && session.committed) replaceLastModelText(session, heard);
    return;
  }
  session.history.push({ role: "model", parts: [{ text: heard }] });
  session.committed = true;
}

export function handleDtmf(runtime, session, digit) {
  const next = digit === "1" ? "fr" : digit === "2" ? "ar" : "";
  if (!next || session.ended) return;
  session.heardSomething = true;
  clearSilence(session);
  session.generation += 1;
  session.abort?.abort();
  session.interrupted = false;
  session.language = next;
  applyLanguage(session, session.generation);
  if (session.language === "ar" && session.announcedAr && session.history.at(-1)?.parts?.[0]?.text === MSA_FALLBACK_LINE) {
    return;
  }
  const line = next === "ar" ? "قل لي أي إجراء تريد تجهيزه." : "Dites-moi quelle démarche vous préparez.";
  deliverSpeech(session, session.generation, line, true);
  session.history.push({ role: "model", parts: [{ text: line }] });
  void runtime;
}

export function handleRelayError(session, description = "") {
  const text = String(description || "");
  if (session.language === "ar" && /ar-MA|Transcription for|not configured|64106/i.test(text) && !session.arabicSttFallback) {
    session.arabicSttFallback = true;
    session.send(languageSwitchMessage("ar", session.speech, true));
    return;
  }
  if (session.language === "fr" && /transcriptionLanguage.*multi|Transcription for 'multi'/i.test(text)) {
    session.send({ type: "config", session: { ttsLanguage: "fr-FR", transcriptionLanguage: "fr-FR" } });
  }
}

async function think(runtime, session, generation) {
  const controller = new AbortController();
  session.abort = controller;
  let fillerUsed = false;
  try {
    for (let step = 0; step < 5; step += 1) {
      if (stale(session, generation)) return;
      const buffer = new SpeechBuffer(session, generation);
      const tools = [];
      for await (const event of runtime.llm.streamTurn({
        system: buildSystem(session),
        history: session.history,
        signal: controller.signal,
      })) {
        if (stale(session, generation)) return;
        if (event.type === "text") buffer.push(event.text);
        if (event.type === "tool") tools.push(event);
      }
      if (stale(session, generation)) return;
      if (tools.length) {
        buffer.drain(false);
        if (buffer.pending.trim() && !stale(session, generation)) {
          buffer.emit(buffer.pending, false);
          buffer.pending = "";
        }
        const endsCall = tools.some((tool) => tool.name === "end_call");
        if (!buffer.any && !fillerUsed && !endsCall) {
          fillerUsed = true;
          session.send({
            type: "text",
            token: FILLER[session.language] || FILLER.fr,
            last: false,
            interruptible: true,
          });
        }
        const modelParts = tools.map((tool) => ({ functionCall: { name: tool.name, args: tool.args || {} } }));
        session.history.push({ role: "model", parts: modelParts });
        const responses = tools.map((tool) => {
          const result = runTool(runtime.store, session, tool.name, tool.args || {});
          return { functionResponse: { name: tool.name, response: result } };
        });
        session.history.push({ role: "user", parts: responses });
        if (tools.some((tool) => tool.name === "end_call")) {
          finishCall(session, generation);
          return;
        }
        continue;
      }
      if (!buffer.any && !buffer.pending.trim()) {
        buffer.push(fallbackLine(session));
      }
      buffer.drain(true);
      if (!buffer.any) deliverSpeech(session, generation, fallbackLine(session), true);
      const spoken = (buffer.emitted || fallbackLine(session)).trim();
      if (!session.committed && !stale(session, generation)) {
        session.history.push({ role: "model", parts: [{ text: spoken }] });
        session.committed = true;
      }
      return;
    }
  } catch (error) {
    if (stale(session, generation) || error?.name === "AbortError") return;
    failOpen(runtime, session, generation);
  }
}

function finishCall(session, generation) {
  const line = GOODBYE[session.language] || GOODBYE.fr;
  deliverSpeech(session, generation, line, true);
  if (!session.committed) {
    session.history.push({ role: "model", parts: [{ text: line }] });
    session.committed = true;
  }
  if (session.ended || stale(session, generation)) return;
  session.ended = true;
  session.send({
    type: "end",
    handoffData: JSON.stringify({ reason: "goodbye", reference: session.lastRef || null }),
  });
}

function failOpen(runtime, session, generation) {
  const user = [...session.history].reverse().find((turn) => turn.role === "user");
  const phrase = scrubText((user?.parts || []).map((part) => part.text || "").join(" "));
  createHandoff(runtime.store, {
    phone: session.from,
    summary: `Panne du modèle. Dernière phrase : ${phrase || "non transcrite"}`,
    bookingRef: session.lastRef || "",
  });
  const line = APOLOGY[session.language] || APOLOGY.fr;
  deliverSpeech(session, generation, line, true);
  if (!session.committed) {
    session.history.push({ role: "model", parts: [{ text: line }] });
    session.committed = true;
  }
}

function applyLanguage(session, generation) {
  if (session.language === session.appliedLanguage) return;
  const previous = session.appliedLanguage;
  session.send(languageSwitchMessage(session.language, session.speech, session.arabicSttFallback));
  session.appliedLanguage = session.language;
  if (session.language === "ar" && !session.announcedAr) {
    session.announcedAr = true;
    deliverSpeech(session, generation, MSA_FALLBACK_LINE, true);
    session.history.push({ role: "model", parts: [{ text: MSA_FALLBACK_LINE }] });
    return;
  }
  if (session.language === "fr" && previous === "ar") {
    deliverSpeech(session, generation, FRENCH_SWITCH_LINE, true);
    session.history.push({ role: "model", parts: [{ text: FRENCH_SWITCH_LINE }] });
  }
}

function deliverSpeech(session, generation, text, final) {
  const buffer = new SpeechBuffer(session, generation);
  buffer.push(text);
  buffer.drain(final);
}

class SpeechBuffer {
  constructor(session, generation) {
    this.session = session;
    this.generation = generation;
    this.pending = "";
    this.emitted = "";
    this.any = false;
  }

  stale() {
    return this.session.generation !== this.generation || this.session.interrupted;
  }

  push(delta) {
    this.pending += delta || "";
    this.drain(false);
  }

  drain(final) {
    while (!this.stale()) {
      const match = this.pending.match(/^[^.!?؟\n]*[.!?؟]\s*/);
      if (!match) break;
      const sentence = match[0];
      const rest = this.pending.slice(sentence.length);
      if (!final && rest.length === 0) break;
      this.emit(sentence, final && rest.length === 0);
      this.pending = rest;
      if (final && rest.length === 0) return;
    }
    if (final && this.pending.trim() && !this.stale()) {
      this.emit(this.pending, true);
      this.pending = "";
    }
  }

  emit(token, last) {
    this.any = true;
    this.emitted += token;
    this.session.spoken += token;
    this.session.send({ type: "text", token, last: Boolean(last), interruptible: true });
  }
}

function fallbackLine(session) {
  return session.language === "ar" ? "قل لي المدينة والإجراء، من فضلك." : "Dites-moi la ville et la démarche, s'il vous plaît.";
}

function stale(session, generation) {
  return session.generation !== generation || session.interrupted;
}

function trimHistory(session) {
  if (session.history.length > 16) session.history.splice(0, session.history.length - 16);
  while (session.history[0]?.parts?.some((part) => part.functionResponse)) session.history.shift();
}

function closeDanglingTools(session) {
  const last = session.history[session.history.length - 1];
  if (last?.role !== "model") return;
  const calls = (last.parts || []).filter((part) => part.functionCall);
  if (!calls.length) return;
  session.history.push({
    role: "user",
    parts: calls.map((part) => ({
      functionResponse: { name: part.functionCall.name, response: { ok: false, error: "interrupted" } },
    })),
  });
}

function replaceLastModelText(session, heard) {
  const last = session.history[session.history.length - 1];
  if (last?.role !== "model") return;
  if ((last.parts || []).some((part) => part.functionCall)) return;
  last.parts = [{ text: heard }];
}

function clearSilence(session) {
  if (session.silenceTimer) clearTimeout(session.silenceTimer);
  session.silenceTimer = null;
}
