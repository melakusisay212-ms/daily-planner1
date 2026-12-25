"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Check, CheckSquare, Droplet, Flame, Footprints, HeartPulse, Minus, Moon, Plus, Target, Trash2 } from "lucide-react";
import type { View } from "../Planner";
import { EmptyState, Eyebrow, Meter, Metric, Panel, PanelHead, PageHeader, Select } from "../ui";
import { TONE, fmt, uid } from "../store";
import { ethClock, ethShort, weekdayMonFirst } from "../ethiopian";
import { burst, cheer } from "../motion";
import { DISH_IDEAS, PLATE_GOAL, healthStore, healthSummary, sleepHours, type Meal, type Muscle } from "../data/health";

const MUSCLES: { id: Muscle; label: string; am: string }[] = [
  { id: "shoulders", label: "Shoulders", am: "ትከሻ" },
  { id: "chest", label: "Chest", am: "ደረት" },
  { id: "arms", label: "Arms", am: "ክንድ" },
  { id: "core", label: "Core", am: "ሆድ" },
  { id: "back", label: "Back", am: "ጀርባ" },
  { id: "legs", label: "Legs", am: "እግር" },
];

const PLATE: { id: keyof typeof PLATE_GOAL; label: string; am: string; tone: keyof typeof TONE }[] = [
  { id: "veg", label: "Veg", am: "አትክልት", tone: "green" },
  { id: "protein", label: "Protein", am: "ፕሮቲን", tone: "coral" },
  { id: "grains", label: "Grains", am: "እህል", tone: "sun" },
  { id: "fruit", label: "Fruit", am: "ፍራፍሬ", tone: "pink" },
];

/** Minutes from midnight as an Ethiopian clock time, e.g. "3:45 ከሰዓት". */
const fmtEth = (m: number) => ethClock(m);

const num = (s: string) => {
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const toMin = (v: string) => {
  const [h, m] = v.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
};
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const parseItems = (s: string) => Array.from(new Set(s.split(",").map((x) => cap(x.trim())).filter(Boolean)));

/** Seven Monday-first bars with a label under each, today highlighted. */
function WeekBars({ values, max, todayIdx, tone, goal, unit = "" }: { values: number[]; max: number; todayIdx: number; tone: keyof typeof TONE; goal?: number; unit?: string }) {
  const top = Math.max(1, max);
  return (
    <div className="relative">
      <div className="relative flex h-[120px] items-end gap-1.5 sm:gap-2.5">
        {goal != null && goal > 0 && (
          <div className="pointer-events-none absolute right-0 left-0 border-t border-dashed" style={{ bottom: `${Math.min(1, goal / top) * 100}%`, borderColor: "var(--dl-line-2)" }} />
        )}
        {Array.from({ length: 7 }, (_, i) => {
          const v = values[i] ?? 0;
          const on = i === todayIdx;
          return (
            <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10.5px] tabular-nums text-[var(--dl-ink-3)]">{v > 0 ? `${v >= 1000 && unit === "" ? `${(v / 1000).toFixed(1)}k` : v}${unit}` : ""}</span>
              <div className="w-full rounded-lg" style={{ height: `${Math.max(v > 0 ? 6 : 3, (v / top) * 86)}%`, background: v > 0 ? TONE[tone].ink : "var(--dl-track)", opacity: on || v === 0 ? 1 : 0.55 }} />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5 sm:gap-2.5">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className={`flex-1 text-center text-[11.5px] ${i === todayIdx ? "font-semibold text-[var(--dl-ink)]" : "text-[var(--dl-ink-3)]"}`}>
            {weekdayMonFirst(i, true)}
          </span>
        ))}
      </div>
    </div>
  );
}

function Stepper({ onMinus, onPlus, disabled }: { onMinus: (e: React.MouseEvent) => void; onPlus: (e: React.MouseEvent) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" className="dl-btn dl-btn-ghost h-11 w-11 !p-0" onClick={onMinus} disabled={disabled} aria-label="One less">
        <Minus className="h-4 w-4" />
      </button>
      <button type="button" className="dl-btn dl-btn-primary h-11 w-11 !p-0" onClick={onPlus} aria-label="One more">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function HealthPage({ now, go }: { now: Date; go: (v: View) => void }) {
  const h = healthStore.use() ?? healthStore.get();
  const sum = healthSummary(h);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayIdx = (now.getDay() + 6) % 7;

  // ── water ───────────────────────────────────────────────────────────────
  const addGlass = (e: React.MouseEvent) => {
    const reached = h.water.glasses + 1 === h.water.goal;
    healthStore.update((s) => ({ ...s, water: { ...s.water, glasses: s.water.glasses + 1, last: nowMin } }));
    if (reached) burst(e.clientX, e.clientY, { word: cheer() });
  };
  const dropGlass = () => healthStore.update((s) => ({ ...s, water: { ...s.water, glasses: Math.max(0, s.water.glasses - 1) } }));

  // ── steps ───────────────────────────────────────────────────────────────
  const [stepIn, setStepIn] = useState("");
  const setSteps = (v: number) =>
    healthStore.update((s) => {
      const t = Math.max(0, Math.round(v));
      return { ...s, steps: { ...s.steps, today: t, week: Array.from({ length: 7 }, (_, i) => (i === todayIdx ? t : (s.steps.week[i] ?? 0))) } };
    });
  const addSteps = (n: number, e?: React.MouseEvent) => {
    const before = h.steps.today;
    setSteps(before + n);
    if (e && before < h.steps.goal && before + n >= h.steps.goal) burst(e.clientX, e.clientY, { word: cheer() });
  };

  // ── sleep ───────────────────────────────────────────────────────────────
  const hours = sleepHours(h.sleep.bed, h.sleep.wake);
  const logged = h.sleep.nights.filter((n) => n > 0);
  const sleepAvg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : 0;
  const logNight = () => healthStore.update((s) => ({ ...s, sleep: { ...s.sleep, nights: Array.from({ length: 7 }, (_, i) => (i === todayIdx ? hours : (s.sleep.nights[i] ?? 0))) } }));

  // ── workout ─────────────────────────────────────────────────────────────
  const [exName, setExName] = useState("");
  const [exSets, setExSets] = useState("3");
  const [exReps, setExReps] = useState("10");
  const [exMuscles, setExMuscles] = useState<Muscle[]>([]);
  const addExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const name = exName.trim();
    if (!name) return;
    const sets = Math.max(1, Math.min(12, Math.round(num(exSets)) || 3));
    healthStore.update((s) => ({ ...s, workout: { ...s.workout, exercises: [...s.workout.exercises, { id: uid(), name, sets, reps: exReps.trim() || "10", done: 0, muscles: exMuscles }] } }));
    setExName("");
    setExMuscles([]);
  };
  const setDone = (id: string, i: number, e: React.MouseEvent) => {
    const list = h.workout.exercises;
    const next = list.map((x) => (x.id === id ? { ...x, done: x.done === i + 1 ? i : i + 1 } : x));
    const wasAll = list.length > 0 && list.every((x) => x.done >= x.sets);
    const isAll = next.every((x) => x.done >= x.sets);
    healthStore.update((s) => ({ ...s, workout: { ...s.workout, exercises: next } }));
    if (isAll && !wasAll) burst(e.clientX, e.clientY, { word: cheer(), count: 24 });
  };
  const trained: Record<string, Set<string>> = {};
  for (const m of MUSCLES) trained[m.id] = new Set(h.trainedThisWeek[m.id] ?? []);
  for (const ex of h.workout.exercises) if (ex.done > 0) for (const m of ex.muscles) trained[m].add(String(todayIdx));

  // ── plate ───────────────────────────────────────────────────────────────
  const bumpPlate = (k: keyof typeof PLATE_GOAL, d: number) => healthStore.update((s) => ({ ...s, plate: { ...s.plate, [k]: Math.max(0, s.plate[k] + d) } }));

  // ── meals ───────────────────────────────────────────────────────────────
  const [mDay, setMDay] = useState(todayIdx);
  const [mName, setMName] = useState("");
  const [mItems, setMItems] = useState("");
  const addMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const name = mName.trim();
    if (!name) return;
    const meal: Meal = { id: uid(), day: mDay, name, items: parseItems(mItems), on: true };
    healthStore.update((s) => ({ ...s, meals: [...s.meals, meal] }));
    setMName("");
    setMItems("");
  };
  const addIdea = (d: { name: string; items: string[] }) => healthStore.update((s) => ({ ...s, meals: [...s.meals, { id: uid(), day: mDay, name: d.name, items: d.items, on: true }] }));
  const toggleMeal = (id: string) => healthStore.update((s) => ({ ...s, meals: s.meals.map((m) => (m.id === id ? { ...m, on: !m.on } : m)) }));
  const deleteMeal = (id: string) => healthStore.update((s) => ({ ...s, meals: s.meals.filter((m) => m.id !== id) }));
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIdx);
  const shopping = Array.from(new Set(h.meals.filter((m) => m.on).flatMap((m) => m.items)));
  const toggleBought = (t: string) => healthStore.update((s) => ({ ...s, bought: s.bought.includes(t) ? s.bought.filter((x) => x !== t) : [...s.bought, t] }));
  const left = shopping.filter((t) => !h.bought.includes(t)).length;

  const stepMax = Math.max(h.steps.goal, ...h.steps.week);

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title="Health" am="ጤና" sub="Water, steps, sleep, training and what you eat. Resets every day by itself." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Water" tone="sky" value={`${sum.glasses}/${sum.glassGoal}`} sub="glasses today" pct={sum.glasses / Math.max(1, sum.glassGoal)} />
        <Metric label="Steps" tone="green" value={sum.steps.toLocaleString("en-US")} sub={`goal ${sum.stepGoal.toLocaleString("en-US")}`} pct={sum.steps / Math.max(1, sum.stepGoal)} />
        <Metric label="Planned sleep" tone="violet" value={`${sum.sleepHours}h`} sub={`${fmt(h.sleep.bed)} to ${fmt(h.sleep.wake)}`} pct={sum.sleepHours / 8} />
        <Metric label="Workout" tone="coral" value={`${sum.workoutDone}/${sum.workoutTotal}`} sub="sets done" pct={sum.workoutTotal ? sum.workoutDone / sum.workoutTotal : 0} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Water */}
        <Panel>
          <PanelHead icon={Droplet} tone="sky" title="Water" sub={h.water.last ? `Last sip at ${fmtEth(h.water.last)}` : "No sip logged yet today"} right={<Stepper onMinus={dropGlass} onPlus={addGlass} disabled={h.water.glasses === 0} />} />
          <div className="flex flex-wrap gap-1.5" aria-label={`${h.water.glasses} of ${h.water.goal} glasses`}>
            {Array.from({ length: Math.max(h.water.goal, h.water.glasses) }, (_, i) => (
              <motion.span key={i} initial={false} animate={{ scale: i < h.water.glasses ? 1 : 0.92 }} className="flex h-10 w-8 items-end justify-center overflow-hidden rounded-b-xl rounded-t-md border" style={{ borderColor: i < h.water.glasses ? TONE.sky.ink : "var(--dl-line-2)", background: "var(--dl-surface-2)" }}>
                <span className="w-full transition-all" style={{ height: i < h.water.glasses ? "82%" : "0%", background: TONE.sky.ink, opacity: 0.85 }} />
              </motion.span>
            ))}
          </div>
          <div className="mt-auto flex items-center gap-2 pt-5 text-[13px] text-[var(--dl-ink-2)]">
            <span>Daily goal</span>
            <input className="dl-input h-9 w-[72px]" type="number" min={1} max={30} aria-label="Water goal in glasses" value={h.water.goal} onChange={(e: React.ChangeEvent<HTMLInputElement>) => healthStore.update((s) => ({ ...s, water: { ...s.water, goal: Math.max(1, Math.min(30, Math.round(num(e.target.value)) || 1)) } }))} />
            <span>glasses</span>
          </div>
        </Panel>

        {/* Steps */}
        <Panel>
          <PanelHead icon={Footprints} tone="green" title="Steps" sub={`${h.steps.today.toLocaleString("en-US")} of ${h.steps.goal.toLocaleString("en-US")} today`} />
          <WeekBars values={h.steps.week} max={stepMax} todayIdx={todayIdx} tone="green" goal={h.steps.goal} />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {[500, 1000, 2000].map((n) => (
              <button key={n} type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={(e) => addSteps(n, e)}>
                +{n.toLocaleString("en-US")}
              </button>
            ))}
            <input className="dl-input h-9 w-[96px]" type="number" min={0} placeholder="Custom" aria-label="Custom steps" value={stepIn} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setStepIn(e.target.value)} />
            <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" disabled={num(stepIn) <= 0} onClick={(e) => { addSteps(num(stepIn), e); setStepIn(""); }}>
              Add
            </button>
            <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" disabled={stepIn === ""} onClick={() => { setSteps(num(stepIn)); setStepIn(""); }}>
              Set to
            </button>
          </div>
          <div className="mt-auto flex items-center gap-2 pt-5 text-[13px] text-[var(--dl-ink-2)]">
            <span>Goal</span>
            <input className="dl-input h-9 w-[100px]" type="number" min={500} step={500} aria-label="Steps goal" value={h.steps.goal} onChange={(e: React.ChangeEvent<HTMLInputElement>) => healthStore.update((s) => ({ ...s, steps: { ...s.steps, goal: Math.max(100, Math.round(num(e.target.value)) || 100) } }))} />
            <span>steps</span>
          </div>
        </Panel>

        {/* Sleep */}
        <Panel>
          <PanelHead icon={Moon} tone="violet" title="Sleep" sub={logged.length ? `Average ${(Math.round(sleepAvg * 10) / 10).toString()}h over ${logged.length} logged night${logged.length === 1 ? "" : "s"}` : "Log last night to start the week"} />
          <WeekBars values={h.sleep.nights} max={10} todayIdx={todayIdx} tone="violet" goal={8} unit="h" />
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">
              Bedtime
              <input className="dl-input mt-1 h-9 w-full" type="time" value={fmt(h.sleep.bed)} onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.value && healthStore.update((s) => ({ ...s, sleep: { ...s.sleep, bed: toMin(e.target.value) } }))} />
            </label>
            <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">
              Wake up
              <input className="dl-input mt-1 h-9 w-full" type="time" value={fmt(h.sleep.wake)} onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.value && healthStore.update((s) => ({ ...s, sleep: { ...s.sleep, wake: toMin(e.target.value) } }))} />
            </label>
            <div className="col-span-2 flex items-end justify-between gap-2 sm:col-span-1 sm:flex-col sm:items-stretch sm:justify-end">
              <p className="text-[13px] text-[var(--dl-ink-2)]">
                <span className="dl-display text-[24px] text-[var(--dl-ink)]">{hours}h</span> in bed
              </p>
              <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" onClick={logNight}>
                Log last night
              </button>
            </div>
          </div>
        </Panel>

        {/* Plate */}
        <Panel>
          <PanelHead icon={Target} tone="sun" title="Today's plate" sub="Tap + for every portion you eat" />
          <div className="space-y-3.5">
            {PLATE.map((p) => {
              const v = h.plate[p.id];
              const goal = PLATE_GOAL[p.id];
              return (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="w-[104px] shrink-0">
                    <p className="text-[14px] font-semibold">{p.label}</p>
                    <p className="text-[12px] text-[var(--dl-ink-3)]">{p.am}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <Meter pct={v / goal} tone={p.tone} height={8} />
                    <p className="mt-1 text-[11.5px] text-[var(--dl-ink-3)]">{v >= goal ? "Goal reached" : `${v} of ${goal} portions`}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button type="button" className="dl-btn dl-btn-ghost h-8 w-8 !p-0" onClick={() => bumpPlate(p.id, -1)} disabled={v === 0} aria-label={`Less ${p.label}`}>
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-5 text-center text-[14px] font-semibold tabular-nums">{v}</span>
                    <button type="button" className="dl-btn dl-btn-ghost h-8 w-8 !p-0" onClick={() => bumpPlate(p.id, 1)} aria-label={`More ${p.label}`}>
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      {/* Workout + muscle map */}
      <div className="grid gap-5 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <PanelHead icon={Flame} tone="coral" title="Workout" sub={sum.workoutTotal ? `${sum.workoutDone} of ${sum.workoutTotal} sets done` : "Build today's session"} />
          <input className="dl-input mb-4 h-10 w-full" aria-label="Workout name" placeholder="Name this workout" value={h.workout.name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => healthStore.update((s) => ({ ...s, workout: { ...s.workout, name: e.target.value } }))} />
          {h.workout.exercises.length === 0 ? (
            <EmptyState icon={Flame} title="No exercises yet" hint="Add the first one below. Sets reset every morning, your exercises stay." />
          ) : (
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {h.workout.exercises.map((ex) => (
                  <motion.li key={ex.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold">{ex.name}</p>
                        <p className="text-[12.5px] text-[var(--dl-ink-2)]">
                          {ex.sets} × {ex.reps}
                          {ex.muscles.length > 0 && <span className="text-[var(--dl-ink-3)]"> · {ex.muscles.map((m) => MUSCLES.find((x) => x.id === m)?.label).join(", ")}</span>}
                        </p>
                      </div>
                      <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" onClick={() => healthStore.update((s) => ({ ...s, workout: { ...s.workout, exercises: s.workout.exercises.filter((x) => x.id !== ex.id) } }))} aria-label={`Delete ${ex.name}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {Array.from({ length: ex.sets }, (_, i) => (
                        <button key={i} type="button" data-on={i < ex.done} className="dl-check h-8 w-8 rounded-full" onClick={(e) => setDone(ex.id, i, e)} aria-label={`Set ${i + 1} of ${ex.name}`}>
                          {i < ex.done ? <Check className="h-4 w-4" strokeWidth={3} /> : <span className="text-[12px] text-[var(--dl-ink-3)]">{i + 1}</span>}
                        </button>
                      ))}
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}

          <form onSubmit={addExercise} className="mt-5 space-y-3 border-t pt-4" style={{ borderColor: "var(--dl-line)" }}>
            <Eyebrow>Add an exercise</Eyebrow>
            <div className="flex flex-wrap gap-2">
              <input className="dl-input h-10 min-w-[160px] flex-1" placeholder="Push-ups, squats…" aria-label="Exercise name" value={exName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setExName(e.target.value)} />
              <input className="dl-input h-10 w-[72px]" type="number" min={1} max={12} aria-label="Sets" value={exSets} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setExSets(e.target.value)} />
              <input className="dl-input h-10 w-[84px]" aria-label="Reps" placeholder="Reps" value={exReps} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setExReps(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLES.map((m) => {
                const on = exMuscles.includes(m.id);
                return (
                  <button key={m.id} type="button" onClick={() => setExMuscles((cur) => (on ? cur.filter((x) => x !== m.id) : [...cur, m.id]))} className="dl-chip" style={on ? { background: TONE.coral.soft, color: TONE.coral.ink } : { background: "var(--dl-surface-2)", color: "var(--dl-ink-2)" }}>
                    {m.label}
                  </button>
                );
              })}
            </div>
            <button className="dl-btn dl-btn-primary" disabled={!exName.trim()}>
              <Plus className="h-4 w-4" /> Add exercise
            </button>
          </form>
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelHead icon={HeartPulse} tone="pink" title="Trained this week" sub="Which muscles you've worked, and on which days" />
          <div className="grid grid-cols-2 gap-2.5">
            {MUSCLES.map((m) => {
              const days = Array.from(trained[m.id]).map(Number).sort((a, b) => a - b);
              const on = days.length > 0;
              return (
                <div key={m.id} className="rounded-2xl p-3" style={{ background: on ? TONE.pink.soft : "var(--dl-surface-2)" }}>
                  <p className="text-[14px] font-semibold" style={{ color: on ? TONE.pink.ink : "var(--dl-ink)" }}>
                    {m.label}
                  </p>
                  <p className="text-[11.5px] text-[var(--dl-ink-3)]">{m.am}</p>
                  <p className="mt-1.5 min-h-[16px] text-[12px] text-[var(--dl-ink-2)]">{on ? days.map((d) => weekdayMonFirst(d, true)).join(" · ") : "Not yet"}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-auto pt-4 text-[12.5px] text-[var(--dl-ink-3)]">Days are added at midnight, today's counts as soon as you tick a set. A fresh week starts on Monday.</p>
        </Panel>
      </div>

      {/* Meals + shopping */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelHead icon={CalendarDays} tone="sun" title="Meal plan" sub="Plan the week, the shopping list builds itself" />
          <Eyebrow>Ethiopian dish ideas, tap to add on the chosen day</Eyebrow>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {DISH_IDEAS.map((d) => (
              <button key={d.name} type="button" onClick={() => addIdea(d)} className="dl-chip dl-chip-amber">
                <Plus className="h-3 w-3" /> {d.name}
              </button>
            ))}
          </div>

          <form onSubmit={addMeal} className="mb-5 grid gap-2 sm:grid-cols-[130px_1fr]">
            <Select aria-label="Day" value={mDay} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setMDay(Number(e.target.value))}>
              {Array.from({ length: 7 }, (_, i) => (
                <option key={i} value={i}>
                  {weekdayMonFirst(i)}
                </option>
              ))}
            </Select>
            <input className="dl-input h-9" placeholder="Meal name" aria-label="Meal name" value={mName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMName(e.target.value)} />
            <input className="dl-input h-9 sm:col-span-2" placeholder="Ingredients, separated by commas" aria-label="Ingredients" value={mItems} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMItems(e.target.value)} />
            <button className="dl-btn dl-btn-primary sm:col-span-2" disabled={!mName.trim()}>
              <Plus className="h-4 w-4" /> Add meal
            </button>
          </form>

          {h.meals.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No meals planned" hint="Tap a dish idea above, or add your own. Turn a meal off to keep it but leave it off the shopping list." />
          ) : (
            <div className="space-y-4">
              {Array.from({ length: 7 }, (_, d) => {
                const day = h.meals.filter((m) => m.day === d);
                if (!day.length) return null;
                const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + d);
                return (
                  <div key={d}>
                    <p className={`mb-1.5 text-[12px] font-semibold tracking-wide uppercase ${d === todayIdx ? "text-[var(--dl-primary)]" : "text-[var(--dl-ink-3)]"}`}>
                      {weekdayMonFirst(d)} · {ethShort(date)}
                      {d === todayIdx ? " · today" : ""}
                    </p>
                    <ul className="space-y-1.5">
                      {day.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-[var(--dl-surface-2)] px-3.5 py-2.5" style={{ opacity: m.on ? 1 : 0.55 }}>
                          <button type="button" data-on={m.on} className="dl-check h-6 w-6 shrink-0 rounded-lg" onClick={() => toggleMeal(m.id)} aria-label={m.on ? `Take ${m.name} off the list` : `Put ${m.name} on the list`}>
                            {m.on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14.5px] font-semibold">{m.name}</p>
                            {m.items.length > 0 && <p className="truncate text-[12px] text-[var(--dl-ink-3)]">{m.items.join(", ")}</p>}
                          </div>
                          <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" onClick={() => deleteMeal(m.id)} aria-label={`Delete ${m.name}`}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel>
          <PanelHead icon={CheckSquare} tone="green" title="Shopping list" sub={shopping.length ? `${left} left to buy` : "From the meals you turned on"} />
          {shopping.length === 0 ? (
            <EmptyState icon={CheckSquare} title="Nothing to buy" hint="Add a meal with ingredients and they show up here." />
          ) : (
            <ul className="space-y-1.5">
              {shopping.map((t) => {
                const done = h.bought.includes(t);
                return (
                  <li key={t}>
                    <button type="button" onClick={() => toggleBought(t)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-[var(--dl-surface-2)]">
                      <span data-on={done} className="dl-check h-5 w-5 shrink-0 rounded-md">
                        {done && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span className={`text-[14px] ${done ? "text-[var(--dl-ink-3)] line-through" : ""}`}>{t}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-auto pt-4 text-[12.5px] text-[var(--dl-ink-3)]">
            These also appear on the{" "}
            <button type="button" className="font-semibold text-[var(--dl-primary)] hover:underline" onClick={() => go("family")}>
              Family page
            </button>{" "}
            grocery list.
          </p>
        </Panel>
      </div>
    </div>
  );
}
