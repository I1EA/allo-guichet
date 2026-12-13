import { matchCity, procedureFromText } from "./catalog.js";
import {
  asksPapers,
  extractName,
  extractReference,
  userConfirms,
  wantsEnd,
  wantsHuman,
  wantsStatus,
} from "./languages.js";

export function createMockLlm() {
  return {
    provider: "mock",
    async *streamTurn({ system, history, signal }) {
      if (signal?.aborted) return;
      const action = planMockTurn(system || "", history || []);
      if (action.type === "tool") {
        yield { type: "tool", name: action.name, args: action.args };
        return;
      }
      yield { type: "text", text: action.text };
    },
  };
}

export function planMockTurn(system, history) {
  const lang = system.startsWith("SESSION_LANGUAGE=ar") ? "ar" : "fr";
  const last = history[history.length - 1];
  const response = lastFunctionResponse(last);
  if (response) return afterTool(lang, history, response);
  return fromUser(lang, history);
}

function fromUser(lang, history) {
  const user = lastUserText(history);
  const all = allUserText(history);
  if (wantsStatus(user) || user.includes("QUIET_PICKUP")) {
    return { type: "tool", name: "lookup_booking", args: { reference: extractReference(user) } };
  }
  if (wantsHuman(user)) {
    return {
      type: "tool",
      name: "request_clerk",
      args: { summary: `Le correspondant demande une personne. Dernière phrase : ${user.slice(0, 180)}` },
    };
  }
  if (wantsEnd(user)) return { type: "tool", name: "end_call", args: { reason: "goodbye" } };
  const procedure = lastResponse(history, "get_procedure");
  if (asksPapers(user) && procedure?.ok) return { type: "text", text: papersText(lang, procedure) };
  const slots = lastResponse(history, "check_slots");
  const booked = lastResponse(history, "book_slot");
  if (userConfirms(user) && booked?.ok) return { type: "text", text: bookedText(lang, booked.booking, extractName(all)) };
  if (userConfirms(user) && slots?.slots?.length) {
    const slot = slots.slots.find((item) => item.time < "13:00") || slots.slots[0];
    const procedureId = procedure?.id || procedureFromText(all);
    return {
      type: "tool",
      name: "book_slot",
      args: {
        officeId: slot.office_id,
        procedureId,
        slotId: slot.id,
        callerName: extractName(all),
      },
    };
  }
  const procedureId = procedureFromText(user) || procedureFromText(all);
  if (procedureId && procedure?.id !== procedureId) {
    return { type: "tool", name: "get_procedure", args: { id: procedureId } };
  }
  if (procedureId && !lastResponse(history, "list_offices")) {
    return { type: "tool", name: "list_offices", args: { city: matchCity(all) || "" } };
  }
  return { type: "text", text: menuText(lang) };
}

function afterTool(lang, history, response) {
  const all = allUserText(history);
  const name = response.name;
  const body = response.response || {};
  if (name === "get_procedure") {
    const city = matchCity(all);
    if (!city) return { type: "text", text: askCity(lang, body) };
    return { type: "tool", name: "list_offices", args: { city } };
  }
  if (name === "list_offices") {
    if (!body.ok || !body.offices?.length) return { type: "text", text: askCity(lang, lastResponse(history, "get_procedure")) };
    const procedure = lastResponse(history, "get_procedure");
    return {
      type: "tool",
      name: "check_slots",
      args: { officeId: body.offices[0].id, procedureId: procedure?.id || "" },
    };
  }
  if (name === "check_slots") {
    if (!body.slots?.length) {
      return {
        type: "tool",
        name: "request_clerk",
        args: { summary: "Aucun créneau ouvert. Le correspondant attend une proposition du guichetier." },
      };
    }
    if (userConfirms(all)) {
      const slot = body.slots.find((item) => item.time < "13:00") || body.slots[0];
      const procedure = lastResponse(history, "get_procedure");
      return {
        type: "tool",
        name: "book_slot",
        args: {
          officeId: slot.office_id,
          procedureId: procedure?.id || "",
          slotId: slot.id,
          callerName: extractName(all),
        },
      };
    }
    return { type: "text", text: offerText(lang, lastResponse(history, "get_procedure"), body.slots[0], extractName(all)) };
  }
  if (name === "book_slot") {
    if (!body.ok) return { type: "text", text: lang === "ar" ? "هذا الموعد لم يعد متاحاً. نختار وقتاً آخر." : "Ce créneau n'est plus libre. On en prend un autre." };
    return { type: "text", text: bookedText(lang, body.booking, extractName(all)) };
  }
  if (name === "lookup_booking") return { type: "text", text: statusText(lang, body) };
  if (name === "request_clerk") {
    return {
      type: "text",
      text: lang === "ar" ? "تركت الطلب عند الموظف. سيتابع شخص الملف." : "J'ai laissé la demande au guichetier. Une personne reprend le dossier.",
    };
  }
  if (name === "end_call") {
    return { type: "text", text: lang === "ar" ? "إلى اللقاء." : "Au revoir." };
  }
  if (name === "list_procedures") return { type: "text", text: menuText(lang) };
  return { type: "text", text: menuText(lang) };
}

function offerText(lang, procedure, slot, name) {
  if (lang === "ar") {
    const who = name ? `أحجزه باسم ${name}. ` : "";
    return `${procedure?.title_ar || "الملف"} في ${slot.office_name_ar}. ${procedure?.bring_ar?.[0] || ""}. الموعد التالي: ${slot.label_ar}. ${who}هل أؤكده؟`;
  }
  const who = name ? `Je le bloque pour ${name}. ` : "";
  return `${procedure?.title_fr || "Le dossier"} à ${slot.office_name_fr}. ${procedure?.bring_fr?.[0] || ""}. Prochain créneau : ${slot.label_fr}. ${who}Vous confirmez ?`;
}

function bookedText(lang, booking, name) {
  const who = name ? (lang === "ar" ? ` باسم ${name}` : ` pour ${name}`) : "";
  if (lang === "ar") {
    return `تم حجز الموعد${who}. ${booking.label_ar}، ${booking.office_name_ar}. المرجع ${booking.ref}. الموعد في انتظار تأكيد الموظف.`;
  }
  return `C'est réservé${who}. ${booking.label_fr}, ${booking.office_name_fr}. Référence ${booking.ref}. Le créneau est en attente de confirmation du guichetier.`;
}

function papersText(lang, procedure) {
  if (lang === "ar") return `${procedure.title_ar}. ${procedure.bring_ar.slice(0, 2).join(". ")}.`;
  return `${procedure.title_fr}. ${procedure.bring_fr.slice(0, 2).join(". ")}.`;
}

function statusText(lang, body) {
  if (!body.found) {
    return lang === "ar" ? "لا أجد ملفاً على هذا الرقم." : "Je ne trouve pas de dossier sur ce numéro.";
  }
  const booking = body.booking;
  if (booking.status === "confirmed") {
    return lang === "ar"
      ? `الموظف أكد الموعد. المرجع ${booking.ref}. ${booking.label_ar}.`
      : `Le guichetier a confirmé. Référence ${booking.ref}. ${booking.label_fr}.`;
  }
  if (booking.status === "cancelled") {
    return lang === "ar" ? `أُلغي الملف ${booking.ref}.` : `Le dossier ${booking.ref} est annulé.`;
  }
  return lang === "ar"
    ? `الموعد ما زال في انتظار تأكيد الموظف. المرجع ${booking.ref}. ${booking.label_ar}.`
    : `Le dossier ${booking.ref} est encore en attente de confirmation du guichetier. ${booking.label_fr}.`;
}

function askCity(lang, procedure) {
  const cities = "Casablanca, Rabat, Fès, Marrakech, Tanger, Agadir";
  if (lang === "ar") return `${procedure?.title_ar || "الملف"}. ${procedure?.bring_ar?.[0] || ""} في أي مدينة: ${cities}؟`;
  return `${procedure?.title_fr || "Le dossier"}. ${procedure?.bring_fr?.[0] || ""} Dans quelle ville : ${cities} ?`;
}

function menuText(lang) {
  if (lang === "ar") {
    return "أجهز خمسة ملفات: شهادة السكنى، رسم الولادة، تجديد البطاقة الوطنية، شهادة التسجيل، وأول تسجيل في الضمان الاجتماعي. أيها تقصد؟";
  }
  return "Je prépare cinq démarches : le certificat de résidence, l'extrait de naissance, le renouvellement de la CIN, l'attestation de scolarité, et la première affiliation à la CNSS. Laquelle vous concerne ?";
}

function lastUserText(history) {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const text = textOf(history[index], "user");
    if (text) return text;
  }
  return "";
}

function allUserText(history) {
  return history
    .map((turn) => textOf(turn, "user"))
    .filter((text) => text && text !== "QUIET_PICKUP")
    .join(" ");
}

function textOf(turn, role) {
  if (!turn || turn.role !== role) return "";
  return (turn.parts || [])
    .map((part) => part.text || "")
    .join(" ")
    .trim();
}

function lastFunctionResponse(turn) {
  const part = (turn?.parts || []).find((item) => item.functionResponse);
  if (!part) return null;
  return part.functionResponse;
}

function lastResponse(history, name) {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    for (const part of history[index].parts || []) {
      if (part.functionResponse?.name === name) return part.functionResponse.response;
    }
  }
  return null;
}
