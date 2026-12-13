import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { OFFICES, PROCEDURES, SLOT_TIMES } from "./catalog.js";
import { isUpcoming, slotLabel, upcomingWeekdays } from "./time.js";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS procedures (
  id TEXT PRIMARY KEY,
  title_fr TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  summary_fr TEXT NOT NULL,
  summary_ar TEXT NOT NULL,
  bring_fr TEXT NOT NULL,
  bring_ar TEXT NOT NULL,
  steps_fr TEXT NOT NULL,
  steps_ar TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS offices (
  id TEXT PRIMARY KEY,
  city_fr TEXT NOT NULL,
  city_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  aliases TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS slots (
  id TEXT PRIMARY KEY,
  office_id TEXT NOT NULL,
  day TEXT NOT NULL,
  time TEXT NOT NULL,
  booking_ref TEXT
);
CREATE TABLE IF NOT EXISTS bookings (
  ref TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  caller_name TEXT,
  procedure_id TEXT NOT NULL,
  office_id TEXT NOT NULL,
  slot_id TEXT NOT NULL,
  status TEXT NOT NULL,
  clerk_note TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS handoffs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  summary TEXT NOT NULL,
  booking_ref TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export function openDatabase(filename = ":memory:") {
  if (filename !== ":memory:") {
    fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  }
  const db = new DatabaseSync(filename);
  db.exec(SCHEMA);
  return db;
}

export function seed(db, now = new Date()) {
  const existing = db.prepare("SELECT COUNT(*) AS n FROM offices").get();
  if (existing.n > 0) return;
  const insertProcedure = db.prepare(
    `INSERT INTO procedures (id, title_fr, title_ar, summary_fr, summary_ar, bring_fr, bring_ar, steps_fr, steps_ar)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const item of PROCEDURES) {
    insertProcedure.run(
      item.id,
      item.title_fr,
      item.title_ar,
      item.summary_fr,
      item.summary_ar,
      JSON.stringify(item.bring_fr),
      JSON.stringify(item.bring_ar),
      JSON.stringify(item.steps_fr),
      JSON.stringify(item.steps_ar),
    );
  }
  const insertOffice = db.prepare(
    `INSERT INTO offices (id, city_fr, city_ar, name_fr, name_ar, aliases) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const office of OFFICES) insertOffice.run(office.id, office.city_fr, office.city_ar, office.name_fr, office.name_ar, JSON.stringify(office.aliases));

  const insertSlot = db.prepare("INSERT INTO slots (id, office_id, day, time, booking_ref) VALUES (?, ?, ?, ?, NULL)");
  const days = upcomingWeekdays(now, 6);
  for (const office of OFFICES) {
    for (const day of days) {
      for (const time of SLOT_TIMES) {
        insertSlot.run(`${office.id}|${day}|${time}`, office.id, day, time);
      }
    }
  }
  db.prepare("INSERT INTO meta (key, value) VALUES ('next_ref', '1042')").run();

  const heldDay = days[0];
  holdSlot(db, `casa-maarif|${heldDay}|10:00`, "HELD-1000");
  holdSlot(db, `rabat-agdal|${heldDay}|10:30`, "HELD-1001");
}

function holdSlot(db, slotId, ref) {
  const slot = db.prepare("SELECT id FROM slots WHERE id = ?").get(slotId);
  if (!slot) return;
  db.prepare("UPDATE slots SET booking_ref = ? WHERE id = ?").run(ref, slotId);
  db.prepare(
    `INSERT INTO bookings (ref, phone, caller_name, procedure_id, office_id, slot_id, status, clerk_note, created_at)
     VALUES (?, '+212600000000', 'Réservé démo', 'certificat-residence', ?, ?, 'held', 'Créneau déjà pris dans le jeu d''essai', ?)`,
  ).run(ref, slotId.split("|")[0], slotId, new Date().toISOString());
}

export function listProcedures(db) {
  return db.prepare("SELECT id, title_fr, title_ar, summary_fr, summary_ar FROM procedures ORDER BY rowid").all();
}

export function getProcedure(db, id) {
  const row = db.prepare("SELECT * FROM procedures WHERE id = ?").get(id);
  if (!row) return null;
  return {
    ...row,
    bring_fr: JSON.parse(row.bring_fr),
    bring_ar: JSON.parse(row.bring_ar),
    steps_fr: JSON.parse(row.steps_fr),
    steps_ar: JSON.parse(row.steps_ar),
  };
}

export function listOffices(db, city) {
  const offices = db.prepare("SELECT * FROM offices ORDER BY rowid").all().map(hydrateOffice);
  if (!city) return offices;
  const needle = foldCity(city);
  return offices.filter((office) => {
    if (foldCity(office.city_fr) === needle || office.city_ar === city.trim()) return true;
    return office.aliases.some((alias) => foldCity(alias) === needle || alias === city.trim() || foldCity(office.city_fr).includes(needle));
  });
}

function hydrateOffice(row) {
  return { ...row, aliases: JSON.parse(row.aliases) };
}

function foldCity(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim();
}

export function listSlots(db, { officeId, period, limit = 4, now = new Date() } = {}) {
  const rows = db
    .prepare(
      `SELECT slots.*, offices.name_fr, offices.name_ar, offices.city_fr, offices.city_ar
       FROM slots JOIN offices ON offices.id = slots.office_id
       WHERE slots.booking_ref IS NULL AND (? IS NULL OR slots.office_id = ?)
       ORDER BY slots.day, slots.time`,
    )
    .all(officeId || null, officeId || null);
  const open = rows.filter((row) => isUpcoming(row.day, row.time, now));
  const filtered = open.filter((row) => {
    if (period === "morning") return row.time < "13:00";
    if (period === "afternoon") return row.time >= "13:00";
    return true;
  });
  const mornings = filtered.filter((row) => row.time < "13:00");
  const afternoons = filtered.filter((row) => row.time >= "13:00");
  const ordered = period === "afternoon" ? afternoons : [...mornings, ...afternoons];
  return ordered.slice(0, limit).map(presentSlot);
}

function presentSlot(row) {
  return {
    id: row.id,
    office_id: row.office_id,
    day: row.day,
    time: row.time,
    label_fr: slotLabel(row.day, row.time, "fr"),
    label_ar: slotLabel(row.day, row.time, "ar"),
    office_name_fr: row.name_fr,
    office_name_ar: row.name_ar,
    city_fr: row.city_fr,
    city_ar: row.city_ar,
  };
}

export function bookSlot(db, { officeId, slotId, procedureId, phone, callerName, now = new Date() }) {
  const procedure = getProcedure(db, procedureId);
  const office = db.prepare("SELECT * FROM offices WHERE id = ?").get(officeId);
  if (!procedure || !office) return { ok: false, error: "unknown_procedure_or_office" };

  let chosen = slotId;
  if (!chosen) {
    const slots = listSlots(db, { officeId, period: "morning", limit: 1, now });
    chosen = slots[0]?.id;
  }
  if (!chosen) return { ok: false, error: "no_slot" };

  db.exec("BEGIN");
  try {
    const slot = db.prepare("SELECT * FROM slots WHERE id = ?").get(chosen);
    if (!slot || slot.office_id !== officeId || slot.booking_ref || !isUpcoming(slot.day, slot.time, now)) {
      db.exec("ROLLBACK");
      return { ok: false, error: "slot_taken" };
    }
    const ref = nextRef(db);
    const updated = db.prepare("UPDATE slots SET booking_ref = ? WHERE id = ? AND booking_ref IS NULL").run(ref, chosen);
    if (updated.changes !== 1) {
      db.exec("ROLLBACK");
      return { ok: false, error: "slot_taken" };
    }
    db.prepare(
      `INSERT INTO bookings (ref, phone, caller_name, procedure_id, office_id, slot_id, status, clerk_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending_clerk', '', ?)`,
    ).run(ref, phone, callerName || "", procedureId, officeId, chosen, new Date().toISOString());
    db.exec("COMMIT");
    return { ok: true, booking: presentBooking(db, ref) };
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // The transaction was already closed.
    }
    throw error;
  }
}

function nextRef(db) {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'next_ref'").get();
  const current = Number(row?.value || 1042);
  db.prepare("UPDATE meta SET value = ? WHERE key = 'next_ref'").run(String(current + 1));
  return `AG-${current}`;
}

export function lookupBooking(db, { phone, reference }) {
  if (reference) {
    const row = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(reference);
    if (!row || row.phone !== phone || row.status === "held") return { found: false };
    return { found: true, booking: presentBooking(db, row.ref) };
  }
  const rows = db
    .prepare("SELECT * FROM bookings WHERE phone = ? AND status != 'held' ORDER BY created_at DESC")
    .all(phone);
  const active = rows.find((row) => row.status !== "cancelled") || rows[0];
  if (!active) return { found: false };
  return { found: true, booking: presentBooking(db, active.ref) };
}

export function confirmBooking(db, ref, note = "") {
  const row = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
  if (!row || row.status === "held" || row.status === "cancelled") return null;
  db.prepare("UPDATE bookings SET status = 'confirmed', clerk_note = ? WHERE ref = ?").run(note, ref);
  return presentBooking(db, ref);
}

export function cancelBooking(db, ref, note = "") {
  const row = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
  if (!row || row.status === "held") return null;
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE slots SET booking_ref = NULL WHERE id = ? AND booking_ref = ?").run(row.slot_id, ref);
    db.prepare("UPDATE bookings SET status = 'cancelled', clerk_note = ? WHERE ref = ?").run(note, ref);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return presentBooking(db, ref);
}

export function moveBooking(db, ref, slotId, note = "", now = new Date()) {
  const row = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
  const slot = db.prepare("SELECT * FROM slots WHERE id = ?").get(slotId);
  if (!row || row.status === "held" || row.status === "cancelled" || !slot) return { ok: false, error: "not_movable" };
  if (slot.booking_ref || !isUpcoming(slot.day, slot.time, now)) return { ok: false, error: "slot_taken" };
  db.exec("BEGIN");
  try {
    const taken = db.prepare("UPDATE slots SET booking_ref = ? WHERE id = ? AND booking_ref IS NULL").run(ref, slotId);
    if (taken.changes !== 1) {
      db.exec("ROLLBACK");
      return { ok: false, error: "slot_taken" };
    }
    db.prepare("UPDATE slots SET booking_ref = NULL WHERE id = ? AND booking_ref = ?").run(row.slot_id, ref);
    db.prepare("UPDATE bookings SET slot_id = ?, office_id = ?, status = 'confirmed', clerk_note = ? WHERE ref = ?").run(
      slotId,
      slot.office_id,
      note || "Déplacé par le guichetier",
      ref,
    );
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return { ok: true, booking: presentBooking(db, ref) };
}

export function createHandoff(db, { phone, summary, bookingRef = "" }) {
  const result = db
    .prepare("INSERT INTO handoffs (phone, summary, booking_ref, status, created_at) VALUES (?, ?, ?, 'open', ?)")
    .run(phone, summary, bookingRef || "", new Date().toISOString());
  return db.prepare("SELECT * FROM handoffs WHERE id = ?").get(Number(result.lastInsertRowid));
}

export function closeHandoff(db, id) {
  db.prepare("UPDATE handoffs SET status = 'closed' WHERE id = ?").run(id);
  return db.prepare("SELECT * FROM handoffs WHERE id = ?").get(id);
}

export function queue(db) {
  const pending = db
    .prepare("SELECT ref FROM bookings WHERE status = 'pending_clerk' ORDER BY created_at")
    .all()
    .map((row) => decorate(db, presentBooking(db, row.ref)));
  const confirmed = db
    .prepare("SELECT ref FROM bookings WHERE status = 'confirmed' ORDER BY created_at DESC LIMIT 8")
    .all()
    .map((row) => presentBooking(db, row.ref));
  const handoffs = db.prepare("SELECT * FROM handoffs WHERE status = 'open' ORDER BY created_at DESC LIMIT 12").all();
  return { pending, confirmed, handoffs };
}

function decorate(db, booking) {
  return {
    ...booking,
    alternatives: listSlots(db, { officeId: booking.office_id, limit: 5 }).filter((slot) => slot.id !== booking.slot_id),
  };
}

export function clearPhone(db, phone) {
  const rows = db.prepare("SELECT ref, slot_id FROM bookings WHERE phone = ?").all(phone);
  for (const row of rows) {
    db.prepare("UPDATE slots SET booking_ref = NULL WHERE id = ? AND booking_ref = ?").run(row.slot_id, row.ref);
    db.prepare("DELETE FROM bookings WHERE ref = ?").run(row.ref);
  }
  db.prepare("DELETE FROM handoffs WHERE phone = ?").run(phone);
}

function presentBooking(db, ref) {
  const row = db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
  const procedure = getProcedure(db, row.procedure_id);
  const office = db.prepare("SELECT * FROM offices WHERE id = ?").get(row.office_id);
  const slot = db.prepare("SELECT * FROM slots WHERE id = ?").get(row.slot_id);
  return {
    ref: row.ref,
    phone: row.phone,
    caller_name: row.caller_name,
    status: row.status,
    clerk_note: row.clerk_note,
    procedure_id: row.procedure_id,
    title_fr: procedure?.title_fr || row.procedure_id,
    title_ar: procedure?.title_ar || row.procedure_id,
    office_id: row.office_id,
    office_name_fr: office?.name_fr || "",
    office_name_ar: office?.name_ar || "",
    city_fr: office?.city_fr || "",
    city_ar: office?.city_ar || "",
    slot_id: row.slot_id,
    day: slot?.day || "",
    time: slot?.time || "",
    label_fr: slot ? slotLabel(slot.day, slot.time, "fr") : "",
    label_ar: slot ? slotLabel(slot.day, slot.time, "ar") : "",
    created_at: row.created_at,
  };
}
