"use client";

import { registerStore } from "../kv";

/**
 * Health: water, today's workout, steps, sleep and the week's meals.
 * Starts empty; everything here is yours.
 */

export type Muscle = "shoulders" | "chest" | "arms" | "core" | "back" | "legs";

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  done: number; // sets finished
  muscles: Muscle[];
}

export interface Meal {
  id: string;
  day: number; // 0 = Monday
  name: string;
  items: string[];
  on: boolean; // in this week's plan
}

export interface HealthState {
  v: 1;
  water: { glasses: number; goal: number; last: number }; // last sip, minutes from midnight
  workout: { name: string; exercises: Exercise[] };
  /** Earlier days this week, per muscle: Monday-first day numbers as strings ("0" = Monday). */
  trainedThisWeek: Partial<Record<Muscle, string[]>>;
  steps: { today: number; goal: number; week: number[] }; // Mon..Sun, today live
  /** Hours slept, one slot per day of this week (Mon..Sun), 0 = not logged. */
  sleep: { bed: number; wake: number; nights: number[] };
  plate: { veg: number; protein: number; grains: number; fruit: number };
  meals: Meal[];
  bought: string[]; // ticked grocery items
}

export const PLATE_GOAL = { veg: 3, protein: 2, grains: 2, fruit: 2 };

export const SEED: HealthState = {
  v: 1,
  water: { glasses: 0, goal: 8, last: 0 },
  workout: { name: "Today's workout", exercises: [] },
  trainedThisWeek: {},
  steps: { today: 0, goal: 8000, week: [0, 0, 0, 0, 0, 0, 0] },
  sleep: { bed: 22 * 60 + 30, wake: 6 * 60, nights: [0, 0, 0, 0, 0, 0, 0] },
  plate: { veg: 0, protein: 0, grains: 0, fruit: 0 },
  meals: [],
  bought: [],
};

export const healthStore = registerStore<HealthState>("planner_health_v2", SEED);

export function healthSummary(s: HealthState) {
  const workoutTotal = s.workout.exercises.reduce((n, e) => n + e.sets, 0);
  const workoutDone = s.workout.exercises.reduce((n, e) => n + Math.min(e.done, e.sets), 0);
  return {
    glasses: s.water.glasses,
    glassGoal: s.water.goal,
    steps: s.steps.today,
    stepGoal: s.steps.goal,
    sleepHours: sleepHours(s.sleep.bed, s.sleep.wake),
    workoutDone,
    workoutTotal,
  };
}

export function sleepHours(bed: number, wake: number) {
  const m = (wake - bed + 24 * 60) % (24 * 60);
  return Math.round((m / 60) * 10) / 10;
}

/** Dish ideas to add with one tap (Ethiopian kitchen). */
export const DISH_IDEAS: { name: string; items: string[] }[] = [
  { name: "ፉል · Ful", items: ["Fava beans", "Onions", "Tomatoes", "Bread", "Eggs"] },
  { name: "ሽሮ ወጥ · Shiro", items: ["Shiro powder", "Onions", "Berbere", "Tomatoes", "Injera"] },
  { name: "ምስር ወጥ · Misir wot", items: ["Red lentils", "Onions", "Berbere", "Garlic", "Injera"] },
  { name: "ፍርፍር · Firfir", items: ["Injera", "Berbere", "Onions", "Niter kibbeh"] },
  { name: "ጥብስ · Tibs", items: ["Beef", "Onions", "Peppers", "Rosemary", "Injera"] },
  { name: "ዶሮ ወጥ · Doro wot", items: ["Chicken", "Eggs", "Onions", "Berbere", "Injera"] },
  { name: "አትክልት · Atkilt wot", items: ["Cabbage", "Carrots", "Potatoes", "Onions"] },
  { name: "ገንፎ · Genfo", items: ["Barley flour", "Butter", "Berbere"] },
  { name: "ቆሎ · Kolo", items: ["Roasted barley", "Peanuts"] },
];
