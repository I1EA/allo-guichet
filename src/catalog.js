export const PROCEDURES = [
  {
    id: "certificat-residence",
    title_fr: "Certificat de résidence",
    title_ar: "شهادة السكنى",
    summary_fr:
      "Preuve d'adresse pour une école, une banque ou un autre dossier. Ce guichet prépare la demande pour la mairie d'arrondissement. Il ne met pas le cachet officiel.",
    summary_ar:
      "وثيقة تثبت العنوان لمدرسة أو بنك أو ملف آخر. هذا الشباك يجهز الطلب للملحقة الإدارية، ولا يضع الختم الرسمي.",
    bring_fr: [
      "Votre CIN, à montrer au guichet, sans lire le numéro au téléphone",
      "Une preuve d'adresse récente si vous en avez une, comme une facture d'eau ou d'électricité, ou une attestation de la personne qui vous héberge",
    ],
    bring_ar: [
      "البطاقة الوطنية، تُعرض في الشباك دون قراءة رقمها في الهاتف",
      "ما يثبت العنوان إن وُجد، مثل فاتورة الماء أو الكهرباء، أو شهادة من الشخص الذي تسكن معه",
    ],
    steps_fr: [
      "Le guichet vérifie le quartier et la commune.",
      "Le guichetier confirme le timbre et les pièces demandées par votre commune.",
      "Vous repartez avec un créneau et la liste à apporter.",
    ],
    steps_ar: [
      "يراجع الشباك الحي والجماعة.",
      "يؤكد الموظف الطابع والوثائق التي تطلبها جماعتك.",
      "تخرج بموعد وبالقائمة التي تحضرها معك.",
    ],
  },
  {
    id: "extrait-naissance",
    title_fr: "Extrait d'acte de naissance",
    title_ar: "نسخة موجزة من رسم الولادة",
    summary_fr:
      "Le registre est tenu par la commune où la naissance a été déclarée, pas toujours par la ville où vous vivez. Ce guichet prépare la demande. Il n'imprime pas l'extrait.",
    summary_ar:
      "السجل محفوظ في الجماعة التي سُجّلت فيها الولادة، وقد لا تكون المدينة التي تعيش فيها. هذا الشباك يجهز الطلب ولا يطبع الرسم.",
    bring_fr: [
      "Votre CIN, sans en dicter le numéro",
      "Le livret de famille si vous demandez l'extrait pour un parent ou un enfant",
    ],
    bring_ar: [
      "بطاقتك الوطنية، من غير إملاء رقمها",
      "دفتر الحالة المدنية إن كان الطلب لوالد أو لطفل",
    ],
    steps_fr: [
      "On identifie la commune de déclaration.",
      "Le guichetier dit si cette commune propose aussi une demande en ligne.",
      "Le rendez-vous sert à relire le dossier, pas à imprimer l'acte.",
    ],
    steps_ar: [
      "نحدد الجماعة التي سُجّلت فيها الولادة.",
      "يخبرك الموظف إن كانت تلك الجماعة تقبل الطلب عبر الإنترنت.",
      "الموعد لمراجعة الملف، لا لطباعة الرسم.",
    ],
  },
  {
    id: "cin-renouvellement",
    title_fr: "Renouvellement de la CIN",
    title_ar: "تجديد البطاقة الوطنية للتعريف",
    summary_fr:
      "La carte se renouvelle auprès de la DGSN, pas à la commune. Ce guichet sert à préparer le dossier et à vérifier la liste des pièces avant les photos.",
    summary_ar:
      "تجديد البطاقة يتم عند المديرية العامة للأمن الوطني، لا في الجماعة. هذا الشباك يجهز الملف ويراجع لائحة الوثائق قبل الصور.",
    bring_fr: [
      "L'ancienne CIN, sans en lire le numéro au téléphone",
      "Ne faites les photos qu'après confirmation du format par le guichetier",
    ],
    bring_ar: [
      "البطاقة القديمة، دون قراءة رقمها في الهاتف",
      "لا تلتقط الصور إلا بعد أن يؤكد الموظف المقاس المطلوب",
    ],
    steps_fr: [
      "Ce rendez-vous n'est pas le rendez-vous de la police.",
      "Le guichetier relit la liste du jour pour éviter des photos inutiles.",
      "Un certificat de résidence est parfois demandé. Il le confirme.",
    ],
    steps_ar: [
      "هذا الموعد ليس موعد الأمن الوطني.",
      "يراجع الموظف لائحة اليوم حتى لا تلتقط صوراً غير صالحة.",
      "قد تُطلب شهادة السكنى، وهو من يؤكد ذلك.",
    ],
  },
  {
    id: "attestation-scolarite",
    title_fr: "Attestation de scolarité",
    title_ar: "شهادة التسجيل",
    summary_fr:
      "Pour une bourse, une banque ou un dossier de logement. La scolarité de la faculté reste responsable du cachet. Ce guichet réserve un passage au comptoir de démonstration.",
    summary_ar:
      "للمنحة أو للبنك أو لملف السكن. كتابة الكلية هي التي تختم الوثيقة. هذا الشباك يحجز مروراً بشباك التجربة.",
    bring_fr: [
      "Votre CIN et votre numéro étudiant Apogée ou Massar",
      "Aucun mot de passe. Épelez seulement le numéro étudiant si besoin",
    ],
    bring_ar: [
      "البطاقة الوطنية ورقم الطالب في أبوجي أو مسار",
      "لا كلمة سر. يمكن تهجئة رقم الطالب فقط عند الحاجة",
    ],
    steps_fr: [
      "Le guichetier indique quel comptoir met le cachet.",
      "Le rendez-vous ne remplace pas la scolarité de votre établissement.",
    ],
    steps_ar: [
      "يدلّك الموظف على الشباك الذي يضع الختم.",
      "الموعد لا يعوّض كتابة مؤسستك.",
    ],
  },
  {
    id: "cnss-premiere",
    title_fr: "Première affiliation à la CNSS",
    title_ar: "أول تسجيل في الصندوق الوطني للضمان الاجتماعي",
    summary_fr:
      "Pour un premier emploi, l'employeur dépose l'affiliation. Ce guichet n'a aucun accès aux dossiers de la CNSS. Il explique quoi demander et peut relire vos papiers.",
    summary_ar:
      "في أول عمل، المشغّل هو الذي يودع طلب التسجيل. هذا الشباك لا يتصل بملفات الصندوق. يشرح ما الذي تطلبه ويمكنه مراجعة أوراقك.",
    bring_fr: [
      "Votre CIN",
      "Le contrat de travail si vous l'avez déjà, et aucun mot de passe CNSS",
    ],
    bring_ar: [
      "بطاقتك الوطنية",
      "عقد العمل إن كان بين يديك، ومن غير كلمة سر الصندوق",
    ],
    steps_fr: [
      "Sans employeur, il n'y a souvent rien à déposer vous-même.",
      "Avec un numéro d'immatriculation, le guichetier explique comment demander une attestation, sans ouvrir votre dossier ici.",
    ],
    steps_ar: [
      "من غير مشغّل، غالباً لا يوجد ما تودعه بنفسك.",
      "إذا كان لديك رقم تسجيل، يشرح الموظف كيف تطلب شهادة دون فتح ملفك هنا.",
    ],
  },
];

export const OFFICES = [
  {
    id: "casa-maarif",
    city_fr: "Casablanca",
    city_ar: "الدار البيضاء",
    name_fr: "Guichet démo Maarif",
    name_ar: "شباك التجربة المعاريف",
    aliases: ["casablanca", "casa", "الدار البيضاء", "كازا", "المعاريف", "maarif"],
  },
  {
    id: "rabat-agdal",
    city_fr: "Rabat",
    city_ar: "الرباط",
    name_fr: "Guichet démo Agdal",
    name_ar: "شباك التجربة أكدال",
    aliases: ["rabat", "الرباط", "agdal", "أكدال"],
  },
  {
    id: "fes-medina",
    city_fr: "Fès",
    city_ar: "فاس",
    name_fr: "Guichet démo Médina",
    name_ar: "شباك التجربة فاس",
    aliases: ["fes", "fès", "fez", "فاس"],
  },
  {
    id: "marrakech-gueliz",
    city_fr: "Marrakech",
    city_ar: "مراكش",
    name_fr: "Guichet démo Guéliz",
    name_ar: "شباك التجربة كليز",
    aliases: ["marrakech", "marrakesh", "مراكش", "gueliz", "guéliz", "كليز"],
  },
  {
    id: "tanger-centre",
    city_fr: "Tanger",
    city_ar: "طنجة",
    name_fr: "Guichet démo Centre",
    name_ar: "شباك التجربة طنجة",
    aliases: ["tanger", "tangier", "طنجة"],
  },
  {
    id: "agadir-talborjt",
    city_fr: "Agadir",
    city_ar: "أكادير",
    name_fr: "Guichet démo Talborjt",
    name_ar: "شباك التجربة تالبرجت",
    aliases: ["agadir", "أكادير", "talborjt", "تالبرجت"],
  },
];

export const SLOT_TIMES = ["09:30", "10:00", "10:30", "11:30", "15:00", "15:30"];

export function fold(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function matchCity(text) {
  const raw = String(text || "");
  const folded = fold(raw);
  for (const office of OFFICES) {
    const aliases = [...office.aliases].sort((a, b) => b.length - a.length);
    for (const alias of aliases) {
      if (/[\u0600-\u06FF]/.test(alias)) {
        if (raw.includes(alias)) return office.city_fr;
      } else if (alias.length >= 3 && folded.includes(fold(alias))) {
        return office.city_fr;
      }
    }
  }
  return null;
}

export function procedureFromText(text) {
  const raw = String(text || "");
  const folded = fold(raw);
  if (folded.includes("residenc") || raw.includes("سكن")) return "certificat-residence";
  if (folded.includes("naissanc") || raw.includes("ولاد") || raw.includes("ازدياد")) return "extrait-naissance";
  if (/\bcin\b/i.test(raw) || folded.includes("carte nationale") || raw.includes("البطاقة") || folded.includes("renouvel")) {
    return "cin-renouvellement";
  }
  if (
    folded.includes("scolar") ||
    folded.includes("universit") ||
    folded.includes("apogee") ||
    folded.includes("massar") ||
    raw.includes("جامعة") ||
    raw.includes("تسجيل")
  ) {
    return "attestation-scolarite";
  }
  if (folded.includes("cnss") || raw.includes("الضمان")) return "cnss-premiere";
  return null;
}

export function citiesFr() {
  return OFFICES.map((office) => office.city_fr);
}
