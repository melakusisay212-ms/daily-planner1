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
  "4-28": [H("የገና ዋዜማ", "Genna eve", "orthodox")],
  "4-29": [H("ገና", "Genna (Ethiopian Christmas)", "orthodox")],
  "5-10": [H("የጥምቀት ዋዜማ (ከተራ)", "Ketera (eve of Timkat)", "orthodox")],
  "5-11": [H("ጥምቀት", "Timkat (Epiphany)", "orthodox")],
  "6-23": [H("የአድዋ ድል በዓል", "Adwa Victory Day", "national")],
  "8-27": [H("የአርበኞች ቀን", "Patriots' Victory Day", "national")],
  "9-20": [H("ደርግ የወደቀበት ቀን", "Downfall of the Derg", "national")],
};

/** Fixed on the Gregorian calendar, keyed "month-day". */
const FIXED_GREG: Record<string, Holiday[]> = {
  "5-1": [H("የሰራተኞች ቀን", "International Labour Day", "national")],
};

const yearCache = new Map<number, Map<string, Holiday[]>>();
const add = (map: Map<string, Holiday[]>, d: Date, h: Holiday) => {
  const k = `${d.getMonth() + 1}-${d.getDate()}`;
  map.set(k, [...(map.get(k) ?? []), h]);
};

/** Orthodox Easter (Fasika) for a Gregorian year, as a Gregorian date. */
function fasika(year: number) {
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
