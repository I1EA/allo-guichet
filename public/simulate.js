const log = document.querySelector("#log");
const form = document.querySelector("#form");
const text = document.querySelector("#text");
const lang = document.querySelector("#lang");
const desk = document.querySelector("#desk");
const trace = document.querySelector("#trace");
const mode = document.querySelector("#mode");
const sessionId = sessionStorage.getItem("allo-session") || `s${Date.now()}`;
sessionStorage.setItem("allo-session", sessionId);

const chips = [
  "Bonjour, j'ai besoin d'un certificat de résidence à Casablanca. Je m'appelle Sara.",
  "Oui, le matin.",
  "darija, wach khassni chi wara9a okhra?",
  "Wash t2akkad l-guichetier?",
  "Je voudrais parler à quelqu'un pour les photos de la CIN.",
];

document.querySelector("#chips").innerHTML = chips
  .map((line) => `<button type="button">${escapeHtml(line)}</button>`)
  .join("");
document.querySelector("#chips").addEventListener("click", (event) => {
  if (event.target.tagName !== "BUTTON") return;
  text.value = event.target.textContent;
  form.requestSubmit();
});

fetch("/api/health")
  .then((response) => response.json())
  .then((health) => {
    mode.textContent = health.llm === "mock"
      ? "Mode répétition, sans clé de modèle. Les phrases du script suffisent. Ajoutez GEMINI_API_KEY pour une conversation libre."
      : "Modèle Gemini branché. Le simulateur n'appelle pas Twilio.";
  })
  .catch(() => {
    mode.textContent = "Le serveur ne répond pas.";
  });

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const line = text.value.trim();
  if (!line) return;
  addBubble("user", line);
  text.value = "";
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const response = await fetch("/api/simulate/turn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, text: line }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "erreur");
    renderReply(payload);
    renderDesk(payload.queue);
  } catch {
    addBubble("agent", "La ligne locale n'a pas répondu.");
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#reset").addEventListener("click", async () => {
  await fetch("/api/simulate/reset", { method: "POST" });
  log.innerHTML = "";
  sessionStorage.removeItem("allo-session");
  location.reload();
});

desk.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-ref]");
  if (!button) return;
  const ref = button.dataset.ref;
  const action = button.dataset.action;
  const card = button.closest(".card");
  const slotId = card.querySelector("select")?.value || "";
  await fetch(`/api/staff/bookings/${ref}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slotId, note: action === "confirm" ? "Confirmé au guichet." : "Décision du guichetier." }),
  });
  const queue = await fetch("/api/staff/queue").then((response) => response.json());
  renderDesk(queue);
});

function renderReply(payload) {
  lang.textContent = payload.language === "ar" ? "ar-XA" : "fr-FR";
  const bubbles = [];
  let current = "";
  for (const message of payload.messages || []) {
    if (message.type !== "text") continue;
    current += message.token ?? "";
    if (message.last) {
      const clean = current.trim();
      if (clean) bubbles.push(clean);
      current = "";
    }
  }
  const tail = current.trim();
  if (tail) bubbles.push(tail);
  for (const bubble of bubbles) {
    addBubble("agent", bubble, payload.language === "ar" ? "arabe standard" : "français");
  }
  const tools = (payload.trace || []).map((item) => `${item.tool} · ${item.detail}`).join("\n");
  trace.textContent = tools || "Aucun outil sur ce tour.";
  log.scrollTop = log.scrollHeight;
}

function renderDesk(data) {
  const pending = data?.pending || [];
  const handoffs = data?.handoffs || [];
  if (!pending.length && !handoffs.length) {
    desk.innerHTML = `<p class="empty">Aucun dossier en attente sur le numéro d'essai.</p>`;
    return;
  }
  const cards = pending.map((booking) => {
    const options = (booking.alternatives || [])
      .map((slot) => `<option value="${escapeHtml(slot.id)}">${escapeHtml(slot.label_fr)}</option>`)
      .join("");
    return `<article class="card">
      <h3>${escapeHtml(booking.ref)} · ${escapeHtml(booking.title_fr)}</h3>
      <p class="meta">${escapeHtml(booking.caller_name || "Sans nom")} · ${escapeHtml(booking.label_fr)}<br>${escapeHtml(booking.office_name_fr)}</p>
      <div class="row">
        <button class="button solid" type="button" data-ref="${escapeHtml(booking.ref)}" data-action="confirm">Confirmer</button>
        <button class="button" type="button" data-ref="${escapeHtml(booking.ref)}" data-action="cancel">Annuler</button>
      </div>
      ${options ? `<label>Déplacer<select>${options}</select></label><button class="button" type="button" data-ref="${escapeHtml(booking.ref)}" data-action="move">Déplacer ici</button>` : ""}
    </article>`;
  });
  const notes = handoffs.map((item) => `<article class="card"><h3>Message ${escapeHtml(item.id)}</h3><p>${escapeHtml(item.summary)}</p></article>`);
  desk.innerHTML = cards.concat(notes).join("");
}

function addBubble(role, content, caption) {
  const node = document.createElement("div");
  node.className = `bubble ${role}`;
  const captionHtml = caption ? `<small>${escapeHtml(caption)}</small>` : "";
  node.innerHTML = `${captionHtml}${escapeHtml(content)}`;
  log.append(node);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

fetch("/api/staff/queue").then((response) => response.json()).then(renderDesk).catch(() => {});
