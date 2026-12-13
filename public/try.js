const result = document.querySelector("#result");
document.querySelector("#call-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  result.textContent = "Appel en cours de création…";
  const headers = { "Content-Type": "application/json" };
  const token = document.querySelector("#token").value.trim();
  if (token) headers["x-demo-token"] = token;
  const response = await fetch("/api/call", {
    method: "POST",
    headers,
    body: JSON.stringify({
      to: document.querySelector("#to").value.trim(),
      bookingRef: document.querySelector("#ref").value.trim(),
    }),
  });
  const payload = await response.json();
  if (payload.ok) {
    result.textContent = `Appel lancé. Identifiant ${payload.callSid}. Décrochez le téléphone vérifié.`;
    return;
  }
  const hints = {
    twilio_not_configured: "Renseignez TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN et TWILIO_PHONE_NUMBER.",
    number_not_allowed: "Ajoutez ce numéro à OUTBOUND_ALLOWLIST, et vérifiez-le dans la console Twilio.",
    public_base_url_missing: "Renseignez PUBLIC_BASE_URL avec l'adresse https du tunnel.",
    invalid_number: "Le numéro doit commencer par + et l'indicatif pays.",
    demo_token_required: "Depuis une adresse publique, ajoutez le jeton DEMO_CALL_TOKEN.",
    rate_limited: "Cinq appels par heure pour ce numéro. Réessayez plus tard.",
    twilio_rejected: payload.message || "Twilio a refusé l'appel.",
  };
  result.textContent = hints[payload.error] || payload.message || "L'appel n'a pas été créé.";
});
