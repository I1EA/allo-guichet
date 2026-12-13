import assert from "node:assert/strict";
import test from "node:test";
import { detectLanguage, languageSwitchMessage } from "../src/languages.js";

const speech = {
  frenchVoice: "fr-FR-Chirp3-HD-Aoede",
  arabicVoice: "ar-XA-Chirp3-HD-Aoede",
  arabicStt: "ar-MA",
  arabicSttModel: "telephony",
};

test("french stays french and darija switches", () => {
  assert.equal(detectLanguage("Bonjour, un certificat", "fr-FR", "fr"), "fr");
  assert.equal(detectLanguage("fin", "fr-FR", "fr"), "fr");
  assert.equal(detectLanguage("wach bghit certificat", "", "fr"), "ar");
  assert.equal(detectLanguage("بغيت شهادة السكنى", "fr-FR", "fr"), "ar");
  assert.equal(detectLanguage("darija, puis en français s'il vous plaît", "", "ar"), "fr");
});

test("arabic switch listens in Morocco and speaks standard Arabic", () => {
  const message = languageSwitchMessage("ar", speech, false);
  assert.equal(message.session.transcriptionLanguage, "ar-MA");
  assert.equal(message.session.ttsLanguage, "ar-XA");
  assert.equal(message.language[1].voice, speech.arabicVoice);
  const fallback = languageSwitchMessage("ar", speech, true);
  assert.equal(fallback.session.ttsLanguage, "ar-XA");
  assert.equal(fallback.session.transcriptionLanguage, undefined);
});
