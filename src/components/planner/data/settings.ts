"use client";

import { createStore } from "../kv";

/** Small personal settings. Not part of "start fresh", so it uses createStore directly. */
export interface Settings {
  fasting: boolean; // mark Orthodox fasting days on the calendar and Today
  city: number; // index into CITIES, used for the weather
}

export const CITIES: { name: string; am: string; lat: number; lon: number }[] = [
  { name: "Dire Dawa", am: "ድሬ ዳዋ", lat: 9.6, lon: 41.86 },
  { name: "Addis Ababa", am: "አዲስ አበባ", lat: 9.03, lon: 38.74 },
  { name: "Gondar", am: "ጎንደር", lat: 12.6, lon: 37.47 },
  { name: "Bahir Dar", am: "ባህር ዳር", lat: 11.59, lon: 37.39 },
  { name: "Hawassa", am: "ሃዋሳ", lat: 7.06, lon: 38.48 },
  { name: "Mekelle", am: "መቀሌ", lat: 13.5, lon: 39.47 },
  { name: "Jimma", am: "ጅማ", lat: 7.67, lon: 36.83 },
  { name: "Adama", am: "አዳማ", lat: 8.54, lon: 39.27 },
  { name: "Harar", am: "ሐረር", lat: 9.31, lon: 42.12 },
];

export const settingsStore = createStore<Settings>("planner_settings_v2", { fasting: false, city: 0 });
