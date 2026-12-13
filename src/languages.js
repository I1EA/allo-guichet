export const FRENCH_HINTS =
  "certificat de résidence,extrait de naissance,carte nationale,CIN,CNSS,scolarité,attestation,Casablanca,Rabat,Fès,Marrakech,Tanger,Agadir,Maarif,guichet,rendez-vous,darija";

export const ARABIC_HINTS =
  "شهادة السكنى,رسم الولادة,البطاقة الوطنية,الصندوق الوطني,موعد,الدار البيضاء,الرباط,فاس,مراكش,طنجة,أكادير,المعاريف";

export const MSA_FALLBACK_LINE =
  "لا يتوفر صوت بالدارجة على هذا الخط، لذلك سأجيب بالعربية الفصحى.";

export const FRENCH_SWITCH_LINE = "D'accord, on continue en français.";

export const FILLER = {
  fr: "Un instant, je vérifie le registre. ",
  ar: "لحظة، أراجع السجل. ",
};

export const GOODBYE = {
  fr: "Merci d'avoir appelé le guichet démo. Au revoir.",
  ar: "شكراً لاتصالك بشباك التجربة. إلى اللقاء.",
};

export const APOLOGY = {
  fr: "Je n'arrive pas à répondre tout de suite. Je laisse la demande au guichetier, une personne reprendra le dossier.",
  ar: "لا أستطيع الإجابة الآن. تركت الطلب عند الموظف، وسيتولى شخص الملف.",
};

export const INBOUND_NUDGE = {
  fr: "Je suis là. Dites-moi quelle démarche vous préparez.",
  ar: "أنا هنا. قل لي أي إجراء تريد تجهيزه.",
};

const STRONG_DARIJA = [
  "bghit",
  "bghiti",
  "wach",
  "wash",
  "chno",
  "chnou",
  "khassni",
  "dyal",
  "dyali",
  "dial",
  "3afak",
  "smiti",
  "wakha",
  "ouakha",
  "daba",
  "bslama",
  "beslama",
];

const FR_PATTERNS = [/en fran[cç]ais/i, /parle[rz]?\s+fran[cç]ais/i, /بالفرنسية/, /بالفرنسيه/];
const AR_PATTERNS = [/\bdarija\b/i, /\bdarja\b/i, /\bderija\b/i, /\ben arabe\b/i, /بالدارجة/, /بالدارجه/, /دارجة/, /بالعربية/, /بالعربيه/];

export function detectLanguage(text, twilioLang, current = "fr") {
  const raw = String(text || "");
  const explicit = explicitLanguage(raw);
  if (explicit) return explicit;
  if (/[\u0600-\u06FF]/.test(raw)) return "ar";
  if (hasStrongDarija(raw)) return "ar";
  const tag = String(twilioLang || "");
  if (/^ar\b/i.test(tag)) return "ar";
  if (/^fr\b/i.test(tag)) return "fr";
  return current === "ar" ? "ar" : "fr";
}

export function explicitLanguage(text) {
  const marks = [];
  for (const pattern of FR_PATTERNS) {
    const match = pattern.exec(text);
    if (match) marks.push({ lang: "fr", index: match.index });
  }
  for (const pattern of AR_PATTERNS) {
    const match = pattern.exec(text);
    if (match) marks.push({ lang: "ar", index: match.index });
  }
  if (!marks.length) return null;
  marks.sort((a, b) => a.index - b.index);
  return marks[marks.length - 1].lang;
}

function hasStrongDarija(text) {
  const tokens = foldTokens(text);
  return STRONG_DARIJA.some((marker) => tokens.has(marker));
}

function foldTokens(text) {
  return new Set(
    String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  );
}

export function languageSwitchMessage(language, speech, arabicSttFallback) {
  if (language === "ar") {
    if (arabicSttFallback) {
      return { type: "config", session: { ttsLanguage: "ar-XA" } };
    }
    return {
      type: "config",
      language: [
        {
          code: speech.arabicStt,
          transcriptionProvider: "Google",
          speechModel: speech.arabicSttModel,
          hints: ARABIC_HINTS,
        },
        {
          code: "ar-XA",
          ttsProvider: "Google",
          voice: speech.arabicVoice,
        },
      ],
      session: {
        transcriptionLanguage: speech.arabicStt,
        ttsLanguage: "ar-XA",
      },
    };
  }
  return {
    type: "config",
    session: {
      ttsLanguage: "fr-FR",
      transcriptionLanguage: "multi",
    },
  };
}

export function wantsStatus(text) {
  return /o[uù]\s+en est|confirm[eé]|statut|mon dossier|t2akkad|takkad|تأكد|فين وصل|look up the file|QUIET_PICKUP/i.test(
    text,
  );
}

export function wantsHuman(text) {
  return /quelqu'un|une personne|guichetier|humain|human|opérateur|operateur|شي حد|شي واحد|إنسان|موظف/i.test(text);
}

export function wantsEnd(text) {
  return /au revoir|bonne journ[eé]e|bslama|beslama|مع السلامة|إلى اللقاء/i.test(text);
}

export function asksPapers(text) {
  return /wara9|papier|document|pi[eè]ce|ورقة|وثائق|khassni|خصني/i.test(text);
}

export function userConfirms(text) {
  return /(?:^|[\s,])(?:oui|yes|ok|d'accord|daccord|wakha|ouakha|نعم|موافق|واخا)(?:$|[\s,.!?])/i.test(text);
}

export function extractName(text) {
  const match = /(?:je m'appelle|je suis|smiti|اسمي)\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{1,40})/i.exec(text);
  if (!match) return "";
  return match[1].split(/[,.]/)[0].trim();
}

export function extractReference(text) {
  const match = /AG-\d{3,6}/i.exec(text || "");
  return match ? match[0].toUpperCase() : "";
}
