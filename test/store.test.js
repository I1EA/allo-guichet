import assert from "node:assert/strict";
import test from "node:test";
import { bookSlot, confirmBooking, lookupBooking, moveBooking, openDatabase, seed, listSlots } from "../src/store.js";
import { runTool } from "../src/tools.js";

function db() {
  const database = openDatabase(":memory:");
  seed(database, new Date("2026-12-14T08:00:00Z"));
  return database;
}

test("slots skip the weekend and past times", () => {
  const database = db();
  const evening = new Date("2026-12-16T20:00:00Z");
  const slots = listSlots(database, { officeId: "casa-maarif", limit: 20, now: evening });
  assert.ok(slots.length > 0);
  for (const slot of slots) {
    const weekday = new Date(`${slot.day}T00:00:00Z`).getUTCDay();
    assert.notEqual(weekday, 0);
    assert.notEqual(weekday, 6);
    assert.ok(slot.day > "2026-12-16");
  }
});

test("a slot cannot be booked twice and another phone cannot read it", () => {
  const database = db();
  const slot = listSlots(database, { officeId: "casa-maarif", limit: 1, now: new Date("2026-12-14T08:00:00Z") })[0];
  const first = bookSlot(database, {
    officeId: "casa-maarif",
    slotId: slot.id,
    procedureId: "certificat-residence",
    phone: "+212611111111",
    callerName: "Sara",
    now: new Date("2026-12-14T08:00:00Z"),
  });
  assert.equal(first.ok, true);
  assert.match(first.booking.ref, /^AG-\d+$/);
  const second = bookSlot(database, {
    officeId: "casa-maarif",
    slotId: slot.id,
    procedureId: "certificat-residence",
    phone: "+212622222222",
    callerName: "Youssef",
    now: new Date("2026-12-14T08:00:00Z"),
  });
  assert.equal(second.ok, false);
  assert.equal(lookupBooking(database, { phone: "+212622222222", reference: first.booking.ref }).found, false);
  const confirmed = confirmBooking(database, first.booking.ref, "Vu au guichet");
  assert.equal(confirmed.status, "confirmed");
  const other = listSlots(database, { officeId: "rabat-agdal", limit: 1, now: new Date("2026-12-14T08:00:00Z") })[0];
  const moved = moveBooking(database, first.booking.ref, other.id, "Déplacé", new Date("2026-12-14T08:00:00Z"));
  assert.equal(moved.ok, true);
  assert.equal(moved.booking.office_id, "rabat-agdal");
});

test("a dictated card number is not stored", () => {
  const database = db();
  const slot = listSlots(database, { officeId: "fes-medina", limit: 1, now: new Date("2026-12-14T08:00:00Z") })[0];
  const session = { from: "+212633333333", trace: [] };
  const result = runTool(database, session, "book_slot", {
    officeId: "fes-medina",
    slotId: slot.id,
    procedureId: "extrait-naissance",
    callerName: "Sara AB123456",
  });
  assert.equal(result.ok, true);
  assert.equal(result.booking.caller_name, "Sara");
  assert.equal(result.booking.caller_name.includes("123456"), false);
});
