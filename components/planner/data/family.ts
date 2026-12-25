"use client";

import { registerStore } from "../kv";
import type { Tone } from "../store";
import { ethMonthDayKey, nextEthOccurrence, toEth } from "../ethiopian";

/**
 * Family & home: people, whose-turn rota, birthdays, chore wheel, keep in
 * touch, plants and the shared lists. Starts with just you.
 *
 * Birthdays are kept as Ethiopian month-day ("4-11" = Tahsas 11) with the
 * Ethiopian birth year, so they come round on the Ethiopian calendar.
 */

export interface Person {
  id: string;
  name: string;
  role: string;
  tone: Tone;
  photo?: string;
  look: { skin: string; hair: string; hairStyle: "bun" | "short" | "curly" | "grey"; shirt: string };
}

export interface Rota {
  id: string;
  job: string;
  icon: "car" | "pan" | "dish" | "bin";
  order: string[]; // person ids; order[turn] is up now
  turn: number;
}

export interface Birthday {
  id: string;
  name: string;
  /** Ethiopian "month-day", e.g. "4-11". */
  date: string;
  /** Ethiopian birth year, if known. */
  year?: number;
  tone: Tone;
}

export interface Friend {
  id: string;
  name: string;
  last: number; // days since the last call
  every: number; // aim: call every N days
  tone: Tone;
}

export interface Plant {
  id: string;
  name: string;
  kind: "monstera" | "cactus" | "fern" | "snake";
  every: number; // water every N days
  since: number; // days since last watered
}

export interface Item {
  id: string;
  text: string;
  who: string; // person id
  done: boolean;
  from?: "meals"; // added by the Health meal plan
}

export interface FamilyState {
  people: Person[];
  rota: Rota[];
  birthdays: Birthday[];
  wheel: string[];
  friends: Friend[];
  plants: Plant[];
  chores: Item[];
  groceries: Item[];
  week: Record<string, number>; // chores done this week per person
}

export const SEED: FamilyState = {
  people: [{ id: "me", name: "Melaku", role: "Me", tone: "blue", look: { skin: "#8a5a3b", hair: "#15131c", hairStyle: "short", shirt: "#3451e8" } }],
  rota: [],
  birthdays: [],
  wheel: ["Clean the house", "Laundry", "Dishes", "Market run", "Cook", "Coffee ceremony", "Tidy up", "Water the plants"],
  friends: [],
  plants: [],
  chores: [],
  groceries: [],
  week: {},
};

export const familyStore = registerStore<FamilyState>("planner_family_v2", SEED);

/** Ethiopian "month-day" key for any date, to store a birthday. */
export const birthdayKey = (date: Date) => ethMonthDayKey(date);

/** Next date a birthday falls (Gregorian Date), and how old they turn. */
export function birthdayInfo(b: Birthday, from = new Date()) {
  const date = nextEthOccurrence(b.date, from);
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const days = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  const turns = b.year ? toEth(date).y - b.year : undefined;
  return { date, days, turns };
}

/** Days until an Ethiopian month-day ("4-11"), counting from today (0 = today). */
export function daysUntil(key: string, from = new Date()) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((nextEthOccurrence(key, from).getTime() - today.getTime()) / 86_400_000);
}

export function familySummary(s: FamilyState) {
  const next = [...s.birthdays].map((b) => ({ name: b.name, days: daysUntil(b.date) })).sort((a, b) => a.days - b.days)[0] ?? null;
  return {
    nextBirthday: next,
    thirstyPlants: s.plants.filter((p) => p.since >= p.every).length,
    choresLeft: s.chores.filter((c) => !c.done).length,
  };
}
