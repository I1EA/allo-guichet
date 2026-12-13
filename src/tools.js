import { citiesFr } from "./catalog.js";
import { scrubName, scrubText } from "./scrub.js";
import {
  bookSlot,
  createHandoff,
  getProcedure,
  listOffices,
  listProcedures,
  listSlots,
  lookupBooking,
} from "./store.js";

export const DECLARATIONS = [
  {
    name: "list_procedures",
    description: "List the five paperwork files this demonstration desk can prepare.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "get_procedure",
    description: "Get the documents and steps for one procedure. Use this before telling the caller what to bring.",
    parameters: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description:
            "certificat-residence, extrait-naissance, cin-renouvellement, attestation-scolarite, or cnss-premiere",
        },
      },
      required: ["id"],
    },
  },
  {
    name: "list_offices",
    description: "Find the demonstration desk in a Moroccan city.",
    parameters: {
      type: "object",
      properties: {
        city: { type: "string", description: "City name in French, Darija, or Arabic." },
      },
    },
  },
  {
    name: "check_slots",
    description: "List the next open appointment times at one office. Never invent a time.",
    parameters: {
      type: "object",
      properties: {
        officeId: { type: "string" },
        period: { type: "string", description: "morning or afternoon" },
      },
      required: ["officeId"],
    },
  },
  {
    name: "book_slot",
    description:
      "Hold a slot only after the caller agrees to a specific time. The booking stays pending until the clerk confirms it.",
    parameters: {
      type: "object",
      properties: {
        officeId: { type: "string" },
        procedureId: { type: "string" },
        slotId: { type: "string" },
        callerName: { type: "string" },
      },
      required: ["officeId", "procedureId", "slotId"],
    },
  },
  {
    name: "lookup_booking",
    description: "Read the latest booking on this caller's phone number. Always use this for a status question.",
    parameters: {
      type: "object",
      properties: {
        reference: { type: "string", description: "Optional file reference such as AG-1042." },
      },
    },
  },
  {
    name: "request_clerk",
    description: "Leave a French summary for the human clerk when the caller wants a person or the desk cannot answer.",
    parameters: {
      type: "object",
      properties: {
        summary: { type: "string", description: "French summary for the clerk. Do not include a CIN or a password." },
      },
      required: ["summary"],
    },
  },
  {
    name: "end_call",
    description: "End the call after the caller says goodbye and the task is done.",
    parameters: {
      type: "object",
      properties: { reason: { type: "string" } },
    },
  },
];

export function runTool(db, session, name, args = {}) {
  try {
    const result = dispatch(db, session, name, args || {});
    session.trace = session.trace || [];
    session.trace.push({ tool: name, ok: result.ok !== false, detail: traceDetail(name, result) });
    return result;
  } catch {
    return { ok: false, error: "tool_failed" };
  }
}

function dispatch(db, session, name, args) {
  if (name === "list_procedures") {
    return { ok: true, procedures: listProcedures(db) };
  }
  if (name === "get_procedure") {
    const procedure = getProcedure(db, String(args.id || ""));
    if (!procedure) return { ok: false, error: "unknown_procedure", procedures: listProcedures(db) };
    return { ok: true, ...procedure };
  }
  if (name === "list_offices") {
    const offices = listOffices(db, String(args.city || ""));
    if (!offices.length) return { ok: false, error: "unknown_city", cities: citiesFr() };
    return {
      ok: true,
      offices: offices.map((office) => ({
        id: office.id,
        name_fr: office.name_fr,
        name_ar: office.name_ar,
        city_fr: office.city_fr,
        city_ar: office.city_ar,
      })),
    };
  }
  if (name === "check_slots") {
    const period = args.period === "afternoon" || args.period === "morning" ? args.period : undefined;
    const slots = listSlots(db, { officeId: String(args.officeId || ""), period, limit: 4 });
    return { ok: true, office_id: args.officeId, period: period || "next", slots };
  }
  if (name === "book_slot") {
    const booked = bookSlot(db, {
      officeId: String(args.officeId || ""),
      slotId: String(args.slotId || ""),
      procedureId: String(args.procedureId || ""),
      phone: session.from,
      callerName: scrubName(args.callerName),
    });
    if (booked.ok) session.lastRef = booked.booking.ref;
    return booked;
  }
  if (name === "lookup_booking") {
    const found = lookupBooking(db, {
      phone: session.from,
      reference: args.reference ? String(args.reference).toUpperCase() : "",
    });
    if (found.found) session.lastRef = found.booking.ref;
    return { ok: true, ...found };
  }
  if (name === "request_clerk") {
    const summary = scrubText(args.summary || "Le correspondant demande une personne.");
    const handoff = createHandoff(db, {
      phone: session.from,
      summary: summary || "Le correspondant demande une personne.",
      bookingRef: session.lastRef || "",
    });
    return { ok: true, handoff_id: handoff.id, status: "with_clerk" };
  }
  if (name === "end_call") {
    return { ok: true, end: true, reason: scrubText(args.reason || "goodbye", 80) };
  }
  return { ok: false, error: "unknown_tool" };
}

function traceDetail(name, result) {
  if (name === "book_slot" && result.booking) return result.booking.ref;
  if (name === "lookup_booking" && result.booking) return `${result.booking.ref} ${result.booking.status}`;
  if (name === "check_slots") return `${result.slots?.length || 0} créneaux`;
  if (result.error) return result.error;
  return "ok";
}
