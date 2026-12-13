import assert from "node:assert/strict";
import test from "node:test";
import { conversationRelayTwiml } from "../src/twiml.js";
import { loadConfig } from "../src/config.js";

test("Conversation Relay is configured for French and Arabic", () => {
  const config = loadConfig({
    TURN_DETECTION: "true",
    FRENCH_TTS_VOICE: "fr-FR-Chirp3-HD-Aoede",
    ARABIC_TTS_VOICE: "ar-XA-Chirp3-HD-Aoede",
    TWILIO_AUTH_TOKEN: "super-secret-token",
    GEMINI_API_KEY: "super-secret-gemini",
  });
  const xml = conversationRelayTwiml({
    baseUrl: "https://example.test",
    direction: "inbound",
    config,
  });
  assert.match(xml, /<ConversationRelay /);
  assert.match(xml, /wss:\/\/example\.test\/relay/);
  assert.match(xml, /ttsLanguage="fr-FR"/);
  assert.match(xml, /transcriptionLanguage="multi"/);
  assert.match(xml, /transcriptionProvider="Deepgram"/);
  assert.match(xml, /ttsProvider="Google"/);
  assert.match(xml, /code="ar-XA"/);
  assert.match(xml, /interruptible="any"/);
  assert.match(xml, /dtmfDetection="true"/);
  assert.match(xml, /turnDetection="true"/);
  assert.match(xml, /darija/);
  assert.equal(xml.includes("super-secret-token"), false);
  assert.equal(xml.includes("super-secret-gemini"), false);
});
