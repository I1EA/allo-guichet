export function casablancaParts(now = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((part) => [part.type, part.value]));
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function upcomingWeekdays(now = new Date(), count = 6) {
  const { day } = casablancaParts(now);
  const [year, month, date] = day.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, date));
  const days = [];
  for (let offset = 0; days.length < count && offset < 21; offset += 1) {
    const cursor = new Date(start);
    cursor.setUTCDate(start.getUTCDate() + offset);
    const weekday = cursor.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    days.push(cursor.toISOString().slice(0, 10));
  }
  return days;
}

export function isUpcoming(day, time, now = new Date()) {
  const current = casablancaParts(now);
  if (day > current.day) return true;
  if (day < current.day) return false;
  return time > current.time;
}

export function slotLabel(day, time, lang) {
  const [year, month, date] = day.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, date));
  const locale = lang === "ar" ? "ar-EG-u-nu-latn" : "fr-FR";
  let datePart;
  try {
    datePart = new Intl.DateTimeFormat(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(utc);
  } catch {
    datePart = day;
  }
  return `${datePart}, ${time}`;
}
