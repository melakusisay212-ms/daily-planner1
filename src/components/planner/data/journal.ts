"use client";

import { registerStore } from "../kv";

/**
 * Journal data: a mood + three gratitude lines per day, written entries,
 * and the focus sessions of earlier days this week (today's come from the
 * day store). Starts empty.
 */

export interface DayLog {
  mood: number; // 1..5
  grat: string[]; // up to three lines
}

export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  text: string;
  mood: number;
  tags: string[];
}

export interface JournalState {
  v: 1;
  days: Record<string, DayLog>;
  entries: Entry[];
  focusWeek: number[]; // sessions Mon..Sun for days before today
  tasksDone: number; // tasks finished on earlier days this week
}

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const SEED: JournalState = {
  v: 1,
  days: {},
  entries: [],
  focusWeek: [0, 0, 0, 0, 0, 0, 0],
  tasksDone: 0,
};

export const journalStore = registerStore<JournalState>("planner_journal_v2", SEED);

export const MOOD_WORDS = ["Rough", "Low", "Okay", "Good", "Great"];
export const MOOD_COLOR = ["#e5486a", "#ff8a65", "#ffc53d", "#1d8fe1", "#0e9f6e"];
export const MOOD_SOFT = ["#ffe8ee", "#ffeee6", "#fff3d1", "#e3f1ff", "#e0f6ec"];

/** For the Today page: lines written today and the gratitude streak. */
export function journalSummary(s: JournalState, today = new Date()) {
  const key = iso(today);
  const gratitudeToday = s.days[key]?.grat.filter((l) => l.trim()).length ?? 0;
  let streak = 0;
  const d = new Date(today);
  if (!gratitudeToday) d.setDate(d.getDate() - 1);
  while (s.days[iso(d)]?.grat.some((l) => l.trim())) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return { gratitudeToday, streak };
}
