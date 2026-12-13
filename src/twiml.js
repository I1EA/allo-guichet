import { ARABIC_HINTS, FRENCH_HINTS } from "./languages.js";

const WELCOME =
  "Allô. Ici Salma, au guichet de proximité. Ce n'est pas une administration. Parlez français, ou dites darija. Quelle démarche est-ce que je prépare ?";

const OUTBOUND_WELCOME = "Allô, ici Salma, du guichet de proximité. Je vous rappelle pour votre dossier.";

export function conversationRelayTwiml({ baseUrl, direction = "inbound", bookingRef = "", config }) {
  const wsUrl = `${baseUrl.replace(/^http/i, "ws")}/relay`;
  const action = `${baseUrl}/voice/action`;
  const greeting = direction === "outbound" ? OUTBOUND_WELCOME : WELCOME;
  const parameters = [
    parameter("direction", direction),
    bookingRef ? parameter("bookingRef", bookingRef) : "",
  ].join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect action="${escapeXml(action)}" method="POST">
    <ConversationRelay url="${escapeXml(wsUrl)}"
      welcomeGreeting="${escapeXml(greeting)}"
      welcomeGreetingInterruptible="any"
      ttsLanguage="fr-FR"
      ttsProvider="Google"
      voice="${escapeXml(config.frenchVoice)}"
      transcriptionLanguage="multi"
      transcriptionProvider="Deepgram"
      speechModel="nova-3-general"
      interruptible="any"
      interruptSensitivity="medium"
      dtmfDetection="true"
      turnDetection="${config.turnDetection ? "true" : "false"}"
      speechTimeout="auto"
      hints="${escapeXml(FRENCH_HINTS)}"
      applicationReconnect="true"
      events="config-updated">
      <Language code="fr-FR" ttsProvider="Google" voice="${escapeXml(config.frenchVoice)}" transcriptionProvider="Deepgram" speechModel="nova-3-general" hints="${escapeXml(FRENCH_HINTS)}"/>
      <Language code="ar-XA" ttsProvider="Google" voice="${escapeXml(config.arabicVoice)}" hints="${escapeXml(ARABIC_HINTS)}"/>
      ${parameters}
    </ConversationRelay>
  </Connect>
</Response>`;
}

export function hangupTwiml() {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>`;
}

export function sayTwiml(message) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="fr-FR">${escapeXml(message)}</Say></Response>`;
}

function parameter(name, value) {
  return `<Parameter name="${escapeXml(name)}" value="${escapeXml(value)}"/>`;
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
