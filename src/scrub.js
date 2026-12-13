const CIN = /\b[A-Za-z]{1,2}\d{4,8}\b/g;
const LONG_NUMBER = /\b\d{6,}\b/g;

export function scrubText(value, max = 280) {
  if (!value) return "";
  const cleaned = String(value)
    .replace(CIN, "[carte]")
    .replace(LONG_NUMBER, "[numéro]")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, max);
}

export function scrubName(value) {
  const cleaned = scrubText(value, 40).replace(/\[carte\]|\[numéro\]/g, "").trim();
  if (!cleaned || cleaned.length < 2) return "";
  return cleaned;
}

export function normalizeE164(value) {
  const compact = String(value || "").replace(/[\s().-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(compact)) return null;
  return compact;
}
