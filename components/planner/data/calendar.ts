"use client";

import { registerStore } from "../kv";
import type { Tone } from "../store";

/**
 * Calendar: your own events, plus everything other pages already know
 * (today's blocks, trips, birthdays, bills) gathered into one view.
 * Dates are stored as Gregorian YYYY-MM-DD and shown in the Ethiopian calendar.
 */
export type Kind = "me" | "work" | "family" | "health" | "money" | "trip";

export const KINDS: { id: Kind; label: string; tone: Tone }[] = [
  { id: "work", label: "Work", tone: "blue" },
  { id: "me", label: "Me", tone: "violet" },
  { id: "family", label: "Family", tone: "pink" },
  { id: "health", label: "Health", tone: "green" },
  { id: "money", label: "Money", tone: "sun" },
  { id: "trip", label: "Trips", tone: "coral" },
];
export const KIND_TONE = Object.fromEntries(KINDS.map((k) => [k.id, k.tone])) as Record<Kind, Tone>;

export interface CalEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  start?: number; // minutes; missing = all day
  end?: number;
  kind: Kind;
  where?: string;
  weekly?: boolean; // repeats on this weekday
  task?: boolean; // a to-do with a date: shows a checkbox
  done?: boolean;
}

export interface CalendarState {
  events: CalEvent[];
}

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const SEED: CalendarState = { events: [] };

export const calendarStore = registerStore<CalendarState>("planner_calendar_v2", SEED);

/** Your own events on a day, weekly repeats included, timed ones first. */
export function eventsOn(s: CalendarState, date: Date): CalEvent[] {
  const key = iso(date);
  const wd = date.getDay();
  return s.events
    .filter((e) => (e.weekly ? e.date <= key && new Date(`${e.date}T12:00:00`).getDay() === wd : e.date === key))
    .sort((a, b) => (a.start ?? -1) - (b.start ?? -1));
}
