"use client";

/**
 * New day, new page. The planner keeps "today" numbers (water, steps, mood,
 * habit ticks, pages read) in the same stores as everything else, so when the
 * date changes this moves them on:
 *
 *   every new day   water, steps, plate, workout sets, mood, focus sessions and
 *                   done tasks reset; the finished day's mood and focus go to the
 *                   Journal; a habit you missed loses its streak
 *   every new week  habit ticks, steps/sleep/training for the week, the week
 *                   board and chore counts start clean (weeks start on Monday)
 *   also            plants and calls get a day older per day that passed
 */
import { getDay, update as updateDay } from "./store";
import { healthStore } from "./data/health";
import { libraryStore } from "./data/library";
import { journalStore } from "./data/journal";
import { familyStore } from "./data/family";
import { plansStore } from "./data/plans";
import { parseIso, toIso } from "./ethiopian";

const KEY = "planner_lastday_v2";
const OLD_KEYS = [
  "planner_day_v1",
  "planner_calendar_v1",
  "planner_health_v1",
  "planner_money_v1",
  "planner_family_v1",
  "planner_plans_v1",
  "planner_library_v1",
  "planner_journal_v1",
  "planner_review_v1",
];

const monIdx = (d: Date) => (d.getDay() + 6) % 7;
const mondayIso = (d: Date) => toIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - monIdx(d)));
const zeros = (n: number) => Array.from({ length: n }, () => 0);

/** The first version of this app shipped with someone else's demo data under *_v1 keys. */
export function dropOldDemoData() {
  try {
    OLD_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage blocked */
  }
}

export function rollover(now = new Date()) {
  if (typeof window === "undefined") return;
  const today = toIso(now);
  let last: string | null = null;
  try {
    last = localStorage.getItem(KEY);
    if (last === today) return;
    if (!last || last > today) {
      localStorage.setItem(KEY, today);
      return;
    }
    localStorage.setItem(KEY, today);
  } catch {
    return;
  }

  const lastD = parseIso(last);
  const gap = Math.max(1, Math.min(90, Math.round((parseIso(today).getTime() - lastD.getTime()) / 86_400_000)));
  const li = monIdx(lastD);
  const newWeek = mondayIso(lastD) !== mondayIso(now);
  const missed = gap > 1;
  const day = getDay();

  journalStore.update((j) => {
    const days = { ...j.days };
    if (day.mood) days[last!] = { mood: day.mood, grat: days[last!]?.grat ?? [] };
    const focusWeek = newWeek ? zeros(7) : j.focusWeek.map((v, i) => (i === li ? day.focus.done : v));
    const tasksDone = (newWeek ? 0 : j.tasksDone ?? 0) + (newWeek ? 0 : day.tasks.filter((t) => t.done).length);
    return { ...j, days, focusWeek, tasksDone };
  });

  updateDay((s) => ({
    ...s,
    blocks: [],
    tasks: s.tasks.filter((t) => !t.done),
    mood: null,
    focus: { ...s.focus, done: 0 },
    habits: s.habits.map((h) => ({
      ...h,
      streak: !missed && h.week[li] ? h.streak : 0,
      week: newWeek ? [false, false, false, false, false, false, false] : h.week,
    })),
  }));

  healthStore.update((h) => {
    const trained = newWeek ? {} : { ...h.trainedThisWeek };
    if (!newWeek)
      for (const ex of h.workout.exercises)
        if (ex.done > 0)
          for (const m of ex.muscles) {
            const days = trained[m] ?? [];
            if (!days.includes(String(li))) trained[m] = [...days, String(li)];
          }
    return {
      ...h,
      water: { ...h.water, glasses: 0, last: 0 },
      workout: { ...h.workout, exercises: h.workout.exercises.map((e) => ({ ...e, done: 0 })) },
      trainedThisWeek: trained,
      steps: { ...h.steps, today: 0, week: newWeek ? zeros(7) : h.steps.week.map((v, i) => (i === li ? Math.max(v, h.steps.today) : v)) },
      sleep: { ...h.sleep, nights: newWeek ? zeros(7) : h.sleep.nights },
      plate: { veg: 0, protein: 0, grains: 0, fruit: 0 },
    };
  });

  libraryStore.update((l) => ({
    ...l,
    pagesLog: [...l.pagesLog, ...zeros(gap)].slice(-14),
    heat: [...l.heat, ...zeros(gap)].slice(-84),
    learn: {
      ...l.learn,
      streak: !missed && l.learn.doneToday ? l.learn.streak : 0,
      doneToday: false,
      week: newWeek ? [false, false, false, false, false, false, false] : l.learn.week,
    },
  }));

  familyStore.update((f) => ({
    ...f,
    week: newWeek ? {} : f.week,
    plants: f.plants.map((p) => ({ ...p, since: p.since + gap })),
    friends: f.friends.map((x) => ({ ...x, last: x.last + gap })),
  }));

  if (newWeek) plansStore.update((p) => ({ ...p, week: [] }));
}
