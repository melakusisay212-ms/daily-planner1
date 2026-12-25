"use client";

import { registerStore } from "../kv";
import type { Tone } from "../store";
import { ethMonthDays, ethToDate, ethMonthName, toEth, toIso } from "../ethiopian";

/** Ethiopian Birr. */
export const CURRENCY = "Br\u00A0";
export const money = (n: number, dp = 0) => `${n < 0 ? "-" : ""}${CURRENCY}${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;

export type Cat = "food" | "transport" | "fun" | "home" | "health" | "shopping";

export const CATS: Record<Cat, { label: string; am: string; tone: Tone; color: string }> = {
  food: { label: "Food", am: "ምግብ", tone: "coral", color: "#e5486a" },
  transport: { label: "Transport", am: "ትራንስፖርት", tone: "sky", color: "#1d8fe1" },
  fun: { label: "Fun", am: "መዝናኛ", tone: "violet", color: "#7c5cff" },
  home: { label: "Home", am: "ቤት", tone: "sun", color: "#f5a700" },
  health: { label: "Health", am: "ጤና", tone: "green", color: "#0e9f6e" },
  shopping: { label: "Shopping", am: "ግብይት", tone: "pink", color: "#e0559b" },
};

export interface Jar {
  id: string;
  name: string;
  goal: number;
  saved: number;
  monthly: number;
  tone: Tone;
  emoji: string;
}

export interface Spend {
  id: string;
  label: string;
  amount: number;
  cat: Cat;
  at: string; // HH:MM
  date: string; // YYYY-MM-DD
}

export interface Bill {
  id: string;
  name: string;
  amount: number;
  /** Day of the ETHIOPIAN month it is due (1–30). */
  day: number;
  tone: Tone;
  kind: "bill" | "sub";
  /** Ethiopian month key ("2019-4") when paid. */
  paidMonth: string | null;
}

export interface MoneyState {
  dailyBudget: number;
  jars: Jar[];
  spends: Spend[];
  bills: Bill[];
  monthBudget: number;
}

export const SEED: MoneyState = {
  dailyBudget: 500,
  monthBudget: 12000,
  jars: [],
  spends: [],
  bills: [],
};

export const moneyStore = registerStore<MoneyState>("planner_money_v2", SEED);

/** Ideas to add with one tap (the way money actually moves here). */
export const BILL_IDEAS: { name: string; am: string; kind: Bill["kind"]; tone: Tone }[] = [
  { name: "Rent", am: "ኪራይ", kind: "bill", tone: "ink" },
  { name: "Equb", am: "ዕቁብ", kind: "bill", tone: "green" },
  { name: "Idir", am: "ዕድር", kind: "bill", tone: "violet" },
  { name: "Electricity", am: "ኤሌክትሪክ", kind: "bill", tone: "sun" },
  { name: "Water", am: "ውሃ", kind: "bill", tone: "sky" },
  { name: "Internet", am: "ኢንተርኔት", kind: "bill", tone: "blue" },
  { name: "Mobile airtime", am: "የሞባይል ካርድ", kind: "sub", tone: "coral" },
];
export const JAR_IDEAS: { name: string; emoji: string; tone: Tone }[] = [
  { name: "Emergency fund", emoji: "☂️", tone: "green" },
  { name: "Laptop", emoji: "💻", tone: "violet" },
  { name: "House", emoji: "🏠", tone: "sun" },
  { name: "Travel", emoji: "✈️", tone: "sky" },
  { name: "Equb savings", emoji: "🤝", tone: "pink" },
];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** "2019-4": the Ethiopian month a date falls in. */
export const monthKey = (d = new Date()) => {
  const e = toEth(d);
  return `${e.y}-${e.m}`;
};

/** The next date a bill falls due (Ethiopian day of month), today included. */
export function nextDue(day: number, now = new Date()) {
  const today = startOfDay(now);
  const e = toEth(today);
  for (let i = 0; i < 14; i++) {
    let m = e.m + i;
    let y = e.y;
    while (m > 13) {
      m -= 13;
      y++;
    }
    const due = ethToDate(y, m, Math.min(day, ethMonthDays(y, m)));
    if (due >= today) return due;
  }
  return today;
}

/** Days until a bill is next due (0 = today). */
export function daysUntil(day: number, now = new Date()) {
  return Math.round((nextDue(day, now).getTime() - startOfDay(now).getTime()) / 86400000);
}

/** A bill is paid when its next due date's month is marked paid. */
export const isPaid = (b: Bill, now = new Date()) => b.paidMonth === monthKey(nextDue(b.day, now));

export function spentToday(s: MoneyState, now = new Date()) {
  const key = toIso(now);
  return s.spends.filter((x) => x.date === key).reduce((n, x) => n + x.amount, 0);
}

/** Spends that fall in the same Ethiopian month as `now`. */
export function monthSpends(s: MoneyState, now = new Date()) {
  const k = monthKey(now);
  return s.spends.filter((x) => monthKey(new Date(`${x.date}T12:00:00`)) === k);
}

export const monthSpent = (s: MoneyState, now = new Date()) => monthSpends(s, now).reduce((n, x) => n + x.amount, 0);

/** This Ethiopian month's spending by category. */
export function monthByCat(s: MoneyState, now = new Date()) {
  const out: Record<Cat, number> = { food: 0, transport: 0, fun: 0, home: 0, health: 0, shopping: 0 };
  monthSpends(s, now).forEach((x) => (out[x.cat] += x.amount));
  return out;
}

/** Total spent in each of the last six Ethiopian months, oldest first. */
export function lastMonths(s: MoneyState, now = new Date(), n = 6) {
  const e = toEth(now);
  const out: { key: string; label: string; spent: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    let m = e.m - i;
    let y = e.y;
    while (m < 1) {
      m += 13;
      y--;
    }
    const key = `${y}-${m}`;
    const spent = s.spends.filter((x) => monthKey(new Date(`${x.date}T12:00:00`)) === key).reduce((t, x) => t + x.amount, 0);
    out.push({ key, label: ethMonthName(m), spent });
  }
  return out;
}

/** Small summary for the Today page. */
export function moneySummary(s: MoneyState, now = new Date()) {
  const leftToday = s.dailyBudget - spentToday(s, now);
  const upcoming = s.bills
    .filter((b) => !isPaid(b, now))
    .map((b) => ({ name: b.name, days: daysUntil(b.day, now), amount: b.amount }))
    .sort((a, b) => a.days - b.days);
  const goal = s.jars.reduce((n, j) => n + j.goal, 0);
  const saved = s.jars.reduce((n, j) => n + Math.min(j.saved, j.goal), 0);
  return {
    leftToday,
    dailyBudget: s.dailyBudget,
    nextBill: upcoming[0] ?? null,
    savedPct: goal ? Math.round((saved / goal) * 100) : 0,
  };
}
