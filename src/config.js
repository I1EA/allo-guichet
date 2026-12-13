import fs from "node:fs";
import path from "node:path";

export function loadDotEnv(file = path.resolve(".env")) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function loadConfig(env = process.env) {
  const geminiKey = env.GEMINI_API_KEY || "";
  const provider = (env.LLM_PROVIDER || (geminiKey ? "gemini" : "mock")).toLowerCase();
  const token = env.TWILIO_AUTH_TOKEN || "";
  return {
    port: Number(env.PORT || 8787),
    host: env.HOST || "127.0.0.1",
    llmProvider: provider === "gemini" && geminiKey ? "gemini" : provider === "gemini" ? "mock" : provider,
    geminiKey,
    geminiModel: env.GEMINI_MODEL || "gemini-2.5-flash",
    dbPath: env.DATABASE_PATH || "./data/guichet.sqlite",
    publicBaseUrl: (env.PUBLIC_BASE_URL || "").replace(/\/$/, ""),
    twilioSid: env.TWILIO_ACCOUNT_SID || "",
    twilioToken: token,
    twilioFrom: env.TWILIO_PHONE_NUMBER || "",
    validateTwilio: env.TWILIO_VALIDATE ? env.TWILIO_VALIDATE === "true" : Boolean(token),
    allowlist: (env.OUTBOUND_ALLOWLIST || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    demoCallToken: env.DEMO_CALL_TOKEN || "",
    staffPin: env.STAFF_PIN || "",
    publicSimulator: env.PUBLIC_SIMULATOR === "true",
    frenchVoice: env.FRENCH_TTS_VOICE || "fr-FR-Chirp3-HD-Aoede",
    arabicVoice: env.ARABIC_TTS_VOICE || "ar-XA-Chirp3-HD-Aoede",
    arabicStt: env.ARABIC_STT_LANGUAGE || "ar-MA",
    arabicSttModel: env.ARABIC_STT_MODEL || "telephony",
    turnDetection: env.TURN_DETECTION !== "false",
  };
}

export function speechProfile(config) {
  return {
    frenchVoice: config.frenchVoice,
    arabicVoice: config.arabicVoice,
    arabicStt: config.arabicStt,
    arabicSttModel: config.arabicSttModel,
    speakArabic: "ar-XA",
    listenDefault: "multi",
  };
}
