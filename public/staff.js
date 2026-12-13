const pinInput = document.querySelector("#pin");
pinInput.value = sessionStorage.getItem("allo-pin") || "";

document.querySelector("#pin-form").addEventListener("submit", (event) => {
  event.preventDefault();
  sessionStorage.setItem("allo-pin", pinInput.value.trim());
  refresh();
});

document.body.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-ref], button[data-handoff]");
  if (!button) return;
  if (button.dataset.handoff) {
    await staff(`/api/staff/handoffs/${button.dataset.handoff}/close`, {});
  } else {
    const card = button.closest(".card");
    await staff(`/api/staff/bookings/${button.dataset.ref}/${button.dataset.action}`, {
      slotId: card.querySelector("select")?.value || "",
      note: "Décision du guichetier.",
    });
  }
  refresh();
});

async function staff(url, body) {
  const headers = { "Content-Type": "application/json" };
  const pin = sessionStorage.getItem("allo-pin");
  if (pin) headers["x-staff-pin"] = pin;
  const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  if (response.status === 401) alert("Code guichetier refusé.");
  return response;
}

async function refresh() {
  const headers = {};
  const pin = sessionStorage.getItem("allo-pin");
  if (pin) headers["x-staff-pin"] = pin;
  const response = await fetch("/api/staff/queue", { headers });
  if (response.status === 401) {
    document.querySelector("#pending").innerHTML = `<p class="empty">Cette adresse publique demande STAFF_PIN.</p>`;
    return;
  }
  const data = await response.json();
  document.querySelector("#pending").innerHTML = renderPending(data.pending);
  document.querySelector("#confirmed").innerHTML = (data.confirmed || [])
    .map((booking) => `<article class="card"><h3>${booking.ref}</h3><p class="meta">${booking.title_fr}<br>${booking.label_fr}<br>${booking.phone}</p></article>`)
    .join("") || `<p class="empty">Rien de confirmé.</p>`;
  document.querySelector("#handoffs").innerHTML = (data.handoffs || [])
    .map((item) => `<article class="card"><h3>Message ${item.id}</h3><p>${escapeHtml(item.summary)}</p><button class="button" type="button" data-handoff="${item.id}">Classer</button></article>`)
    .join("") || `<p class="empty">Aucun message.</p>`;
}

function renderPending(rows) {
  if (!rows?.length) return `<p class="empty">Aucun dossier en attente.</p>`;
  return rows.map((booking) => {
    const options = (booking.alternatives || []).map((slot) => `<option value="${slot.id}">${slot.label_fr}</option>`).join("");
    return `<article class="card">
      <h3>${booking.ref} · ${escapeHtml(booking.title_fr)}</h3>
      <p class="meta">${escapeHtml(booking.caller_name || "Sans nom")} · ${escapeHtml(booking.phone)}<br>${escapeHtml(booking.label_fr)} · ${escapeHtml(booking.office_name_fr)}</p>
      <div class="row">
        <button class="button solid" type="button" data-ref="${booking.ref}" data-action="confirm">Confirmer</button>
        <button class="button" type="button" data-ref="${booking.ref}" data-action="cancel">Annuler</button>
      </div>
      ${options ? `<label>Autre créneau<select>${options}</select></label><button class="button" type="button" data-ref="${booking.ref}" data-action="move">Déplacer et confirmer</button>` : ""}
    </article>`;
  }).join("");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[char]));
}

refresh();
setInterval(refresh, 4000);
