import { normalizeE164 } from "./scrub.js";

export async function placeCall({ config, to, bookingRef = "" }) {
  const number = normalizeE164(to);
  if (!number) return { ok: false, error: "invalid_number" };
  if (!config.twilioSid || !config.twilioToken || !config.twilioFrom) {
    return { ok: false, error: "twilio_not_configured" };
  }
  if (!config.allowlist.includes(number)) return { ok: false, error: "number_not_allowed" };
  if (!config.publicBaseUrl) return { ok: false, error: "public_base_url_missing" };

  const url = new URL("/voice/outbound", config.publicBaseUrl);
  if (bookingRef) url.searchParams.set("bookingRef", bookingRef);
  const body = new URLSearchParams({
    To: number,
    From: config.twilioFrom,
    Url: url.toString(),
    Method: "POST",
  });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.twilioSid)}/Calls.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.twilioSid}:${config.twilioToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      ok: false,
      error: "twilio_rejected",
      status: response.status,
      message: payload.message || "Twilio a refusé l'appel.",
    };
  }
  return { ok: true, callSid: payload.sid || "" };
}
