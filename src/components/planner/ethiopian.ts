/**
 * The Ethiopian calendar for the whole planner: 13 months (twelve of 30 days
 * and Pagume of 5 or 6), 7 years behind the Gregorian count, plus the
 * Ethiopian public and religious holidays.
 *
 * Change LANG to "en" to show Latin spellings (Tahsas, Genna…) instead of Amharic.
 */
export type Lang = "am" | "en";
export const LANG: Lang = "am";

export const MONTHS: Record<Lang, string[]> = {
  am: ["መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት", "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን"],
  en: ["Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit", "Megabit", "Miazia", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume"],
};

// Sunday first, like Date.getDay().
const WEEK: Record<Lang, string[]> = {
  am: ["እሑድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "አርብ", "ቅዳሜ"],
  en: ["Ehud", "Segno", "Maksegno", "Rob", "Hamus", "Arb", "Kidame"],
};
const WEEK_SHORT: Record<Lang, string[]> = {
  am: ["እሑ", "ሰኞ", "ማክ", "ረቡ", "ሐሙ", "አርብ", "ቅዳ"],
  en: ["Ehu", "Seg", "Mak", "Rob", "Ham", "Arb", "Kid"],
};

const EPOCH = 1723856; // Julian day number of 1 Meskerem, year 1

function gregJdn(y: number, m: number, d: number) {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
}

export interface EthDate {
  y: number;
  m: number; // 1..13
  d: number; // 1..30 (1..5/6 in Pagume)
}

/** The Ethiopian date for a (local) Gregorian date. */
export function toEth(date: Date): EthDate {
  const jdn = gregJdn(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const r = (jdn - EPOCH) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return {
    y: 4 * Math.floor((jdn - EPOCH) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460),
    m: Math.floor(n / 30) + 1,
    d: (n % 30) + 1,
  };
}

export const ethDay = (date: Date) => toEth(date).d;
export const ethYear = (date: Date) => toEth(date).y;
export const ethMonthName = (m: number, lang: Lang = LANG) => MONTHS[lang][m - 1];

/** "ታኅሣሥ 11" */
export const ethShort = (date: Date, lang: Lang = LANG) => {
  const e = toEth(date);
  return `${MONTHS[lang][e.m - 1]} ${e.d}`;
};

export const ethWeekday = (date: Date, short = false, lang: Lang = LANG) => (short ? WEEK_SHORT : WEEK)[lang][date.getDay()];

/** Monday = 0 … Sunday = 6, the order the planner's weeks use. */
export const weekdayMonFirst = (i: number, short = false, lang: Lang = LANG) => (short ? WEEK_SHORT : WEEK)[lang][(i + 1) % 7];

/** "እሑድ ታኅሣሥ 11" */
export const ethLong = (date: Date, lang: Lang = LANG) => `${ethWeekday(date, false, lang)} ${ethShort(date, lang)}`;

/** "እሑድ ታኅሣሥ 11, 2019" */
export const ethFull = (date: Date, lang: Lang = LANG) => `${ethLong(date, lang)}, ${toEth(date).y}`;

// ── Holidays ──────────────────────────────────────────────────────────────

export interface Holiday {
  name: string; // in LANG
  en: string;
  kind: "national" | "orthodox" | "muslim";
}

const H = (am: string, en: string, kind: Holiday["kind"]): Holiday => ({ name: LANG === "am" ? am : en, en, kind });

/** Fixed on the Ethiopian calendar, keyed "month-day". */
const FIXED_ETH: Record<string, Holiday[]> = {
  "1-1": [H("እንቁጣጣሽ (አዲስ ዓመት)", "Enkutatash (New Year)", "national")],
  "1-16": [H("የመስቀል ደመራ", "Demera (eve of Meskel)", "orthodox")],
  "1-17": [H("መስቀል", "Meskel", "orthodox")],
  "6-23": [H("የአድዋ ድል በዓል", "Adwa Victory Day", "national")],
  "8-27": [H("የአርበኞች ቀን", "Patriots' Victory Day", "national")],
  "9-20": [H("ደርግ የወደቀበት ቀን", "Downfall of the Derg", "national")],
};

/** Fixed on the Gregorian calendar, keyed "month-day". */
const FIXED_GREG: Record<string, Holiday[]> = {
  "5-1": [H("የሰራተኞች ቀን", "International Labour Day", "national")],
  // Genna and Timkat are always 7 and 19 January (28 Tahsas / 10 Tir in an Ethiopian leap year).
  "1-6": [H("የገና ዋዜማ", "Genna eve", "orthodox")],
  "1-7": [H("ገና", "Genna (Ethiopian Christmas)", "orthodox")],
  "1-18": [H("የጥምቀት ዋዜማ (ከተራ)", "Ketera (eve of Timkat)", "orthodox")],
  "1-19": [H("ጥምቀት", "Timkat (Epiphany)", "orthodox")],
};

const yearCache = new Map<number, Map<string, Holiday[]>>();
const add = (map: Map<string, Holiday[]>, d: Date, h: Holiday) => {
  const k = `${d.getMonth() + 1}-${d.getDate()}`;
  map.set(k, [...(map.get(k) ?? []), h]);
};

/** Orthodox Easter (Fasika) for a Gregorian year, as a Gregorian date. */
export function fasika(year: number) {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  return new Date(year, month - 1, day + 13); // Julian → Gregorian (1900–2099)
}

/**
 * Movable holidays for one Gregorian year: Siklet and Fasika from the Orthodox
 * Easter, and the Islamic holidays from the Hijri calendar. The Islamic dates
 * follow moon sighting, so the real day can differ by one.
 */
function movable(year: number) {
  const hit = yearCache.get(year);
  if (hit) return hit;
  const map = new Map<string, Holiday[]>();
  const easter = fasika(year);
  const good = new Date(easter);
  good.setDate(easter.getDate() - 2);
  add(map, good, H("ስቅለት", "Siklet (Good Friday)", "orthodox"));
  add(map, easter, H("ፋሲካ", "Fasika (Easter)", "orthodox"));
  try {
    const f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric" });
    for (let d = new Date(year, 0, 1); d.getFullYear() === year; d.setDate(d.getDate() + 1)) {
      const p = f.formatToParts(d);
      const hm = Number(p.find((x) => x.type === "month")?.value);
      const hd = Number(p.find((x) => x.type === "day")?.value);
      if (hm === 10 && hd === 1) add(map, new Date(d), H("ዒድ አል-ፈጥር", "Eid al-Fitr", "muslim"));
      if (hm === 12 && hd === 10) add(map, new Date(d), H("ዒድ አል-አድሃ (አረፋ)", "Eid al-Adha (Arefa)", "muslim"));
      if (hm === 3 && hd === 12) add(map, new Date(d), H("መውሊድ", "Mawlid", "muslim"));
    }
  } catch {
    /* no Hijri calendar in this browser: skip the Islamic holidays */
  }
  yearCache.set(year, map);
  return map;
}

/** Holidays that fall on a given day. */
export function holidaysOn(date: Date): Holiday[] {
  const e = toEth(date);
  return [
    ...(FIXED_ETH[`${e.m}-${e.d}`] ?? []),
    ...(FIXED_GREG[`${date.getMonth() + 1}-${date.getDate()}`] ?? []),
    ...(movable(date.getFullYear()).get(`${date.getMonth() + 1}-${date.getDate()}`) ?? []),
  ];
}

/** Holidays in the next `within` days, today included, soonest first. */
export function upcomingHolidays(from: Date, within = 30) {
  const out: { date: Date; days: number; holiday: Holiday }[] = [];
  for (let i = 0; i <= within; i++) {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    for (const holiday of holidaysOn(date)) out.push({ date, days: i, holiday });
  }
  return out;
}

// ── Going the other way, month grids, time and fasting ────────────────────

function jdnToDate(jdn: number) {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return new Date(year, month - 1, day);
}

/** The (local) Gregorian date of an Ethiopian year / month / day. */
export function ethToDate(y: number, m: number, d: number): Date {
  return jdnToDate(EPOCH + 365 * y + Math.floor(y / 4) + 30 * (m - 1) + d - 1);
}

/** Pagume has 6 days in an Ethiopian leap year (the year before one divisible by 4), else 5. */
export const ethMonthDays = (y: number, m: number) => (m < 13 ? 30 : (y + 1) % 4 === 0 ? 6 : 5);

/** "2026-12-20" → a Date at local noon. */
export const parseIso = (s: string) => new Date(`${s}T12:00:00`);
export const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** "ታኅሣሥ 2019" */
export const ethMonthYear = (y: number, m: number, lang: Lang = LANG) => `${MONTHS[lang][m - 1]} ${y}`;

/** Ethiopian "MM-DD" (month-day) for a Date, used for yearly dates like birthdays. */
export const ethMonthDayKey = (date: Date) => {
  const e = toEth(date);
  return `${e.m}-${e.d}`;
};

/** Next time an Ethiopian month-day ("4-11") comes round, today included. */
export function nextEthOccurrence(key: string, from = new Date()): Date {
  const [m, d] = key.split("-").map(Number);
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const y = toEth(today).y;
  for (const yy of [y, y + 1, y + 2]) {
    const day = Math.min(d, ethMonthDays(yy, m));
    const date = ethToDate(yy, m, day);
    if (date >= today) return date;
  }
  return ethToDate(y + 1, m, Math.min(d, ethMonthDays(y + 1, m)));
}

/**
 * Ethiopian clock time: the day starts at 6:00 (Gregorian), so 7:00 is
 * 1 o'clock, noon is 6 and 18:00 is 12.
 */
export function ethTime(minutes: number) {
  const h = Math.floor(minutes / 60) % 24;
  const mm = Math.floor(minutes % 60);
  const eh = ((h + 5) % 12) + 1;
  return `${eh}:${String(mm).padStart(2, "0")}`;
}
export function ethPeriod(minutes: number, lang: Lang = LANG) {
  const h = Math.floor(minutes / 60) % 24;
  const names = lang === "am" ? ["ሌሊት", "ጠዋት", "ከሰዓት", "ማታ"] : ["night", "morning", "afternoon", "evening"];
  return names[Math.floor(h / 6)];
}
/** "3:45 ጠዋት" */
export const ethClock = (minutes: number, lang: Lang = LANG) => `${ethTime(minutes)} ${ethPeriod(minutes, lang)}`;

/** Greeting for the time of day (masculine forms; the first one asks how you woke). */
export function ethGreeting(minutes: number, lang: Lang = LANG) {
  const h = minutes / 60;
  if (lang === "en") return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return h < 12 ? "እንደምን አደርክ" : h < 18 ? "እንደምን ዋልክ" : "እንደምን አመሸህ";
}

// ── Fasting days (Ethiopian Orthodox) ─────────────────────────────────────

export interface Fast {
  name: string;
  en: string;
  season: boolean; // a fasting season rather than the weekly Wednesday/Friday fast
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const between = (d: Date, a: Date, b: Date) => dayStart(d) >= dayStart(a) && dayStart(d) <= dayStart(b);

/** The fast that falls on this day, if any. */
export function fastingOn(date: Date, lang: Lang = LANG): Fast | null {
  const pick = (am: string, en: string, season: boolean): Fast => ({ name: lang === "am" ? am : en, en, season });
  const e = toEth(date);
  const gm = date.getMonth() + 1;
  const gd = date.getDate();
  const easter = fasika(date.getFullYear());

  if (between(date, addDays(easter, -55), addDays(easter, -1))) return pick("ዐቢይ ጾም", "Abiy Tsome (Great Lent)", true);
  if (between(date, addDays(easter, -69), addDays(easter, -67))) return pick("ጾመ ነነዌ", "Tsome Nenewe (Nineveh)", true);
  const hawStart = addDays(easter, 50);
  const hawEnd = addDays(ethToDate(toEth(hawStart).y, 11, 5), -1);
  if (hawStart <= hawEnd && between(date, hawStart, hawEnd)) return pick("ጾመ ሐዋርያት", "Tsome Hawaryat (Apostles' Fast)", true);
  if (e.m === 12 && e.d <= 15) return pick("ጾመ ፍልሰታ", "Tsome Filseta", true);
  if (((e.m === 3 && e.d >= 15) || e.m === 4) && !(gm === 1 && gd >= 7)) return pick("ጾመ ነቢያት", "Tsome Nebiyat (Advent)", true);

  const wd = date.getDay();
  const eased = between(date, easter, addDays(easter, 49)) || (gm === 1 && gd >= 7 && gd <= 19);
  if (!eased && wd === 3) return pick("የረቡዕ ጾም", "Wednesday fast", false);
  if (!eased && wd === 5) return pick("የዓርብ ጾም", "Friday fast", false);
  return null;
}
