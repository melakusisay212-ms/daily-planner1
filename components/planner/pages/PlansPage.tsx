"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Check, Flame, Footprints, MapPin, Mountain, Plane, Plus, Sparkles, Sun, Target, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { View } from "../Planner";
import { EmptyState, EthDatePicker, Eyebrow, Meter, Metric, PageHeader, Panel, PanelHead, Select } from "../ui";
import { TONE, getDay, uid, useDay, type Tone } from "../store";
import { burst, cheer } from "../motion";
import { daysUntil, goalPct, plansStore, type Goal, type Milestone, type Trip, type WeekItem } from "../data/plans";
import { money, moneyStore, type Jar } from "../data/money";
import { jarPct } from "../links";
import { ethDay, ethFull, ethMonthName, ethShort, toEth, toIso, weekdayMonFirst } from "../ethiopian";

const TONES: Tone[] = ["blue", "violet", "coral", "green", "sky", "sun", "pink"];

const GOAL_IDEAS: { name: string; why: string }[] = [
  { name: "Learn something new", why: "Grow a little every week" },
  { name: "Save for a laptop", why: "A tool that helps my work" },
  { name: "Run a 10k", why: "Build stamina and discipline" },
  { name: "Read 12 books", why: "One good book a month" },
  { name: "Visit Lalibela", why: "See it with my own eyes" },
];

const SCENES: { id: Trip["scene"]; label: string; Icon: typeof Sun }[] = [
  { id: "beach", label: "Beach", Icon: Sun },
  { id: "city", label: "City", Icon: MapPin },
  { id: "race", label: "Race", Icon: Footprints },
];

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

const dueLabel = (due: string, now: Date) => {
  const n = daysUntil(due, now);
  return n < 0 ? `${plural(-n, "day")} overdue` : n === 0 ? "due today" : `in ${plural(n, "day")}`;
};

function ToneDots({ value, onChange }: { value: Tone; onChange: (t: Tone) => void }) {
  return (
    <div className="flex items-center gap-2" role="radiogroup" aria-label="Colour">
      {TONES.map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={value === t}
          aria-label={t}
          onClick={() => onChange(t)}
          className="h-[18px] w-[18px] rounded-full transition-transform"
          style={{ background: TONE[t].bg, boxShadow: value === t ? `0 0 0 2px var(--dl-surface), 0 0 0 4px ${TONE[t].ink}` : undefined, transform: value === t ? "scale(1.1)" : undefined }}
        />
      ))}
    </div>
  );
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// ── Goals ────────────────────────────────────────────────────────────────

function GoalForm({ now, jars, habits, onDone }: { now: Date; jars: Jar[]; habits: { id: string; name: string }[]; onDone: () => void }) {
  const [name, setName] = useState("");
  const [why, setWhy] = useState("");
  const [tone, setTone] = useState<Tone>("violet");
  const [hasDue, setHasDue] = useState(false);
  const [due, setDue] = useState(toIso(addDays(now, 60)));
  const [jar, setJar] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = name.trim();
    if (!title) return;
    const milestones: Milestone[] = jar ? [25, 50, 75, 100].map((n) => ({ id: uid(), title: `Reach ${n}%`, done: jarPct(jar) >= n })) : [];
    const goal: Goal = { id: uid(), name: title, short: title.slice(0, 14), tone, why: why.trim(), milestones, habits: picked, ...(hasDue ? { due } : {}), ...(jar ? { jar } : {}) };
    plansStore.update((s) => ({ ...s, goals: [...s.goals, goal] }));
    setName("");
    setWhy("");
    setJar("");
    setPicked([]);
    setHasDue(false);
    onDone();
  };

  return (
    <form onSubmit={submit} className="mb-5 space-y-3 rounded-2xl bg-[var(--dl-surface-2)] p-4">
      <div className="flex flex-wrap gap-1.5" aria-label="Goal ideas">
        {GOAL_IDEAS.map((g) => (
          <button
            key={g.name}
            type="button"
            className="dl-chip dl-chip-grey cursor-pointer hover:brightness-95"
            onClick={() => {
              setName(g.name);
              setWhy(g.why);
            }}
          >
            <Sparkles className="h-3 w-3" /> {g.name}
          </button>
        ))}
      </div>
      <input className="dl-input" placeholder="What do you want to achieve?" value={name} onChange={(e) => setName(e.target.value)} aria-label="Goal name" />
      <input className="dl-input" placeholder="Why does it matter? (optional)" value={why} onChange={(e) => setWhy(e.target.value)} aria-label="Why" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2 text-[13px] text-[var(--dl-ink-2)]">
          <input type="checkbox" checked={hasDue} onChange={(e) => setHasDue(e.target.checked)} /> Set a due date
        </label>
        {hasDue && <EthDatePicker value={due} onChange={setDue} />}
      </div>
      {jars.length > 0 && (
        <Select aria-label="Follow a savings jar" value={jar} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setJar(e.target.value)} className="w-full">
          <option value="">Not a savings goal</option>
          {jars.map((j) => (
            <option key={j.id} value={j.id}>
              Follow jar: {j.name}
            </option>
          ))}
        </Select>
      )}
      {habits.length > 0 && (
        <div>
          <p className="mb-1.5 text-[12px] text-[var(--dl-ink-3)]">Habits that feed this goal</p>
          <div className="flex flex-wrap gap-1.5">
            {habits.map((h) => {
              const on = picked.includes(h.id);
              return (
                <button key={h.id} type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== h.id) : [...picked, h.id])} className={`dl-chip cursor-pointer ${on ? "dl-chip-indigo" : "dl-chip-grey"}`}>
                  {on && <Check className="h-3 w-3" />} {h.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToneDots value={tone} onChange={setTone} />
        <div className="flex gap-2">
          <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={onDone}>
            Cancel
          </button>
          <button type="submit" className="dl-btn dl-btn-primary dl-btn-sm" disabled={!name.trim()}>
            <Plus className="h-3.5 w-3.5" /> Add goal
          </button>
        </div>
      </div>
    </form>
  );
}

function GoalCard({ g, now, jars, habits }: { g: Goal; now: Date; jars: Jar[]; habits: { id: string; name: string; streak: number }[] }) {
  const [text, setText] = useState("");
  const pct = goalPct(g);
  const t = TONE[g.tone];
  const jar = g.jar ? jars.find((j) => j.id === g.jar) : undefined;
  const done = g.milestones.filter((m) => m.done).length;
  const hasJarSteps = g.milestones.some((m) => /Reach \d+%/.test(m.title));

  const patch = (fn: (x: Goal) => Goal) => plansStore.update((s) => ({ ...s, goals: s.goals.map((x) => (x.id === g.id ? fn(x) : x)) }));

  const toggle = (m: Milestone, ev: React.MouseEvent<HTMLButtonElement>) => {
    const nowDone = !m.done;
    const idx = toEth(now).m - 1;
    plansStore.update((s) => {
      const monthly = Array.from({ length: 13 }, (_, i) => s.monthly[i] ?? 0);
      monthly[idx] = Math.max(0, monthly[idx] + (nowDone ? 1 : -1));
      return { ...s, monthly, goals: s.goals.map((x) => (x.id === g.id ? { ...x, milestones: x.milestones.map((y) => (y.id === m.id ? { ...y, done: nowDone } : y)) } : x)) };
    });
    if (nowDone) burst(ev.clientX, ev.clientY, { word: cheer() });
  };

  const addMs = (e: React.FormEvent) => {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    patch((x) => ({ ...x, milestones: [...x.milestones, { id: uid(), title, done: false }] }));
    setText("");
  };

  return (
    <motion.div layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="rounded-2xl border p-4" style={{ borderColor: "var(--dl-line)" }}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: t.bg }}>
          <Target className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-[var(--dl-ink)]">{g.name}</p>
          {g.why && <p className="text-[13px] text-[var(--dl-ink-2)]">{g.why}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {g.due && (
              <span className={`dl-chip ${daysUntil(g.due, now) < 0 ? "dl-chip-coral" : "dl-chip-grey"}`}>
                <CalendarDays className="h-3 w-3" /> {ethShort(new Date(`${g.due}T12:00:00`))} · {dueLabel(g.due, now)}
              </span>
            )}
            {jar && (
              <span className="dl-chip dl-chip-mint">
                {jar.emoji} {money(jar.saved)} of {money(jar.goal)}
              </span>
            )}
          </div>
        </div>
        <div className="text-right">
          <p className="dl-display text-[26px] leading-none tabular-nums" style={{ color: t.ink }}>
            {Math.round(pct * 100)}%
          </p>
          <button type="button" aria-label={`Delete goal ${g.name}`} className="mt-1 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--dl-ink-3)] hover:bg-[var(--dl-surface-2)] hover:text-[var(--dl-coral)]" onClick={() => plansStore.update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }))}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <Meter pct={pct} tone={g.tone} className="mt-3" />

      <div className="mt-4">
        <Eyebrow right={<span className="text-[11.5px] text-[var(--dl-ink-3)]">{done} of {g.milestones.length}</span>}>Milestones</Eyebrow>
        {g.milestones.length === 0 && <p className="py-1 text-[13px] text-[var(--dl-ink-3)]">Break it into small steps you can tick off.</p>}
        <div className="divide-y divide-[var(--dl-line)]">
          {g.milestones.map((m) => {
            const auto = !!g.jar && /Reach \d+%/.test(m.title);
            return (
              <div key={m.id} className="flex items-center gap-3 py-1.5">
                <button type="button" className="dl-check" data-on={m.done} aria-label={`${m.title}: ${m.done ? "done" : "not done"}`} aria-pressed={m.done} disabled={auto} onClick={(e) => toggle(m, e)}>
                  {m.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </button>
                <span className={`min-w-0 flex-1 truncate text-[14px] ${m.done ? "text-[var(--dl-ink-3)] line-through" : ""}`}>{m.title}</span>
                {auto && <span className="dl-chip dl-chip-grey">from jar</span>}
                {!auto && (
                  <button type="button" aria-label={`Delete ${m.title}`} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => patch((x) => ({ ...x, milestones: x.milestones.filter((y) => y.id !== m.id) }))}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <form onSubmit={addMs} className="mt-2 flex gap-2">
          <input className="dl-input h-9 min-w-0 flex-1" placeholder="Add a milestone…" value={text} onChange={(e) => setText(e.target.value)} aria-label="New milestone" />
          <button type="submit" className="dl-btn dl-btn-ghost dl-btn-sm h-9" disabled={!text.trim()}>
            Add
          </button>
        </form>
      </div>

      {(jars.length > 0 || habits.length > 0) && (
        <div className="mt-4 space-y-3 border-t pt-3" style={{ borderColor: "var(--dl-line)" }}>
          {jars.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Select aria-label="Savings jar" value={g.jar ?? ""} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => patch((x) => ({ ...x, jar: e.target.value || undefined }))} className="min-w-0 flex-1">
                <option value="">Not following a savings jar</option>
                {jars.map((j) => (
                  <option key={j.id} value={j.id}>
                    Follows jar: {j.name}
                  </option>
                ))}
              </Select>
              {g.jar && !hasJarSteps && (
                <button
                  type="button"
                  className="dl-btn dl-btn-ghost dl-btn-sm"
                  onClick={() => patch((x) => ({ ...x, milestones: [...x.milestones, ...[25, 50, 75, 100].map((n) => ({ id: uid(), title: `Reach ${n}%`, done: x.jar ? jarPct(x.jar) >= n : false }))] }))}
                >
                  Add 25/50/75/100% steps
                </button>
              )}
            </div>
          )}
          {habits.length > 0 && (
            <div>
              <p className="mb-1.5 text-[12px] text-[var(--dl-ink-3)]">Habits that feed this goal</p>
              <div className="flex flex-wrap gap-1.5">
                {habits.map((h) => {
                  const on = !!g.habits?.includes(h.id);
                  return (
                    <button key={h.id} type="button" aria-pressed={on} className={`dl-chip cursor-pointer ${on ? "dl-chip-indigo" : "dl-chip-grey"}`} onClick={() => patch((x) => ({ ...x, habits: on ? (x.habits ?? []).filter((id) => id !== h.id) : [...(x.habits ?? []), h.id] }))}>
                      {h.name}
                      {on && (
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="h-3 w-3" />
                          {h.streak}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

// ── Trips ────────────────────────────────────────────────────────────────

function TripForm({ now, onDone }: { now: Date; onDone: () => void }) {
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [date, setDate] = useState(toIso(addDays(now, 30)));
  const [scene, setScene] = useState<Trip["scene"]>("city");
  const [tone, setTone] = useState<Tone>("sky");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    plansStore.update((s) => ({ ...s, trips: [...s.trips, { id: uid(), name: name.trim(), place: place.trim(), date, scene, tone, list: [] }] }));
    setName("");
    setPlace("");
    onDone();
  };
  return (
    <form onSubmit={submit} className="mb-5 space-y-3 rounded-2xl bg-[var(--dl-surface-2)] p-4">
      <input className="dl-input" placeholder="Trip or event name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Trip name" />
      <input className="dl-input" placeholder="Where? (optional)" value={place} onChange={(e) => setPlace(e.target.value)} aria-label="Place" />
      <EthDatePicker value={date} onChange={setDate} />
      <Select aria-label="Kind of trip" value={scene} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setScene(e.target.value as Trip["scene"])} className="w-full">
        {SCENES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </Select>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToneDots value={tone} onChange={setTone} />
        <div className="flex gap-2">
          <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={onDone}>
            Cancel
          </button>
          <button type="submit" className="dl-btn dl-btn-primary dl-btn-sm" disabled={!name.trim()}>
            <Plus className="h-3.5 w-3.5" /> Add trip
          </button>
        </div>
      </div>
    </form>
  );
}

function TripCard({ t, now }: { t: Trip; now: Date }) {
  const [text, setText] = useState("");
  const n = daysUntil(t.date, now);
  const tone = TONE[t.tone];
  const Icon = SCENES.find((s) => s.id === t.scene)?.Icon ?? Plane;
  const packed = t.list.filter((x) => x.done).length;
  const patch = (fn: (x: Trip) => Trip) => plansStore.update((s) => ({ ...s, trips: s.trips.map((x) => (x.id === t.id ? fn(x) : x)) }));
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    patch((x) => ({ ...x, list: [...x.list, { id: uid(), text: v, done: false }] }));
    setText("");
  };
  return (
    <motion.div layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="rounded-2xl border p-4" style={{ borderColor: "var(--dl-line)", opacity: n < 0 ? 0.7 : 1 }}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: tone.bg }}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{t.name}</p>
          <p className="text-[12.5px] text-[var(--dl-ink-2)]">
            {t.place ? `${t.place} · ` : ""}
            {ethFull(new Date(`${t.date}T12:00:00`))}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`dl-chip ${n < 0 ? "dl-chip-grey" : n <= 7 ? "dl-chip-amber" : "dl-chip-sky"}`}>{n < 0 ? `${plural(-n, "day")} ago` : n === 0 ? "Today" : `in ${plural(n, "day")}`}</span>
          <button type="button" aria-label={`Delete ${t.name}`} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => plansStore.update((s) => ({ ...s, trips: s.trips.filter((x) => x.id !== t.id) }))}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="mt-3">
        <Eyebrow right={<span className="text-[11.5px] text-[var(--dl-ink-3)]">{packed} of {t.list.length} packed</span>}>Packing list</Eyebrow>
        {t.list.length > 0 && <Meter pct={packed / Math.max(1, t.list.length)} tone={t.tone} className="mb-1.5" />}
        <div className="divide-y divide-[var(--dl-line)]">
          {t.list.map((it) => (
            <div key={it.id} className="flex items-center gap-3 py-1.5">
              <button type="button" className="dl-check" data-on={it.done} aria-pressed={it.done} aria-label={`${it.text}: ${it.done ? "packed" : "not packed"}`} onClick={() => patch((x) => ({ ...x, list: x.list.map((y) => (y.id === it.id ? { ...y, done: !y.done } : y)) }))}>
                {it.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </button>
              <span className={`min-w-0 flex-1 truncate text-[14px] ${it.done ? "text-[var(--dl-ink-3)] line-through" : ""}`}>{it.text}</span>
              <button type="button" aria-label={`Delete ${it.text}`} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" onClick={() => patch((x) => ({ ...x, list: x.list.filter((y) => y.id !== it.id) }))}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={add} className="mt-2 flex gap-2">
          <input className="dl-input h-9 min-w-0 flex-1" placeholder="Add something to pack…" value={text} onChange={(e) => setText(e.target.value)} aria-label="New packing item" />
          <button type="submit" className="dl-btn dl-btn-ghost dl-btn-sm h-9" disabled={!text.trim()}>
            Add
          </button>
        </form>
      </div>
    </motion.div>
  );
}

// ── This week ────────────────────────────────────────────────────────────

function WeekBoard({ now, items }: { now: Date; items: WeekItem[] }) {
  const todayIdx = (now.getDay() + 6) % 7;
  const monday = addDays(now, -todayIdx);
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(todayIdx);
  const [tone, setTone] = useState<Tone>("blue");
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = title.trim();
    if (!v) return;
    plansStore.update((s) => ({ ...s, week: [...s.week, { id: uid(), title: v, day, tone }] }));
    setTitle("");
  };
  return (
    <Panel>
      <PanelHead icon={CalendarDays} tone="blue" title="This week" sub={`${ethShort(monday)} to ${ethShort(addDays(monday, 6))}. Clears itself every Monday.`} right={<span className="dl-chip dl-chip-grey">{items.length} planned</span>} />
      <form onSubmit={add} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input className="dl-input" placeholder="What's on this week?" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Week item" />
        <Select aria-label="Day" value={day} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setDay(Number(e.target.value))}>
          {Array.from({ length: 7 }, (_, i) => (
            <option key={i} value={i}>
              {weekdayMonFirst(i)} {ethDay(addDays(monday, i))}
            </option>
          ))}
        </Select>
        <div className="flex items-center justify-between gap-3">
          <ToneDots value={tone} onChange={setTone} />
          <button type="submit" className="dl-btn dl-btn-primary dl-btn-sm h-10" disabled={!title.trim()}>
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </form>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 min-[1200px]:grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(monday, i);
          const list = items.filter((x) => x.day === i);
          const today = i === todayIdx;
          return (
            <div key={i} className="min-h-[92px] rounded-2xl p-2.5" style={{ background: today ? "var(--dl-primary-soft)" : "var(--dl-surface-2)", boxShadow: today ? "inset 0 0 0 1.5px var(--dl-primary)" : undefined }}>
              <p className="mb-1.5 flex items-baseline justify-between text-[12px] font-semibold" style={{ color: today ? "var(--dl-primary-2)" : "var(--dl-ink-2)" }}>
                <span>{weekdayMonFirst(i)}</span>
                <span className="dl-display text-[18px] tabular-nums">{ethDay(d)}</span>
              </p>
              <div className="space-y-1">
                <AnimatePresence initial={false}>
                  {list.map((it) => (
                    <motion.div key={it.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-medium" style={{ background: TONE[it.tone].soft, color: TONE[it.tone].ink }}>
                      <span className="min-w-0 flex-1 break-words">{it.title}</span>
                      <button type="button" aria-label={`Delete ${it.title}`} className="shrink-0 opacity-70 hover:opacity-100" onClick={() => plansStore.update((s) => ({ ...s, week: s.week.filter((x) => x.id !== it.id) }))}>
                        <X className="h-3 w-3" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────

export default function PlansPage({ now, go }: { now: Date; go: (v: View) => void }) {
  const s = plansStore.use() ?? plansStore.get();
  const m = moneyStore.use() ?? moneyStore.get();
  const day = useDay() ?? getDay();
  const [addingGoal, setAddingGoal] = useState(false);
  const [addingTrip, setAddingTrip] = useState(false);

  const allMs = s.goals.flatMap((g) => g.milestones);
  const msDone = allMs.filter((x) => x.done).length;
  const avg = s.goals.length ? Math.round((s.goals.reduce((n, g) => n + goalPct(g), 0) / s.goals.length) * 100) : 0;
  const trips = [...s.trips].sort((a, b) => a.date.localeCompare(b.date));
  const next = trips.find((t) => daysUntil(t.date, now) >= 0);
  const nextDays = next ? daysUntil(next.date, now) : 0;
  const monthly = Array.from({ length: 13 }, (_, i) => s.monthly[i] ?? 0);
  const maxMonthly = Math.max(1, ...monthly);
  const curMonth = toEth(now).m;
  const habits = day.habits.map((h) => ({ id: h.id, name: h.name, streak: h.streak }));

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title="Plans" am="ዕቅዶች" sub={`Goals, trips and your week · ${toEth(now).y} ዓ.ም`} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Metric label="Goals" value={s.goals.length} sub={s.goals.length ? `${avg}% there on average` : "None yet"} tone="violet" />
        <Metric label="Milestones" value={`${msDone}/${allMs.length}`} sub="ticked off" tone="green" pct={allMs.length ? msDone / allMs.length : 0} />
        <Metric className="col-span-2 sm:col-span-1" label="Next trip" value={next ? (nextDays === 0 ? "Today" : `${nextDays}d`) : "–"} sub={next ? next.name : "Nothing booked"} tone="sky" />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Panel>
            <PanelHead
              icon={Mountain}
              tone="violet"
              title="Goals"
              sub={s.goals.length ? `${s.goals.length} ${s.goals.length === 1 ? "goal" : "goals"} this year` : "What are you climbing towards?"}
              right={
                !addingGoal && (
                  <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" onClick={() => setAddingGoal(true)}>
                    <Plus className="h-3.5 w-3.5" /> New goal
                  </button>
                )
              }
            />
            {addingGoal && <GoalForm now={now} jars={m.jars} habits={habits} onDone={() => setAddingGoal(false)} />}
            {s.goals.length === 0 && !addingGoal ? (
              <EmptyState
                icon={Mountain}
                title="No goals yet"
                hint="Pick one thing that matters this year, then break it into small milestones."
                action={
                  <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" onClick={() => setAddingGoal(true)}>
                    <Plus className="h-3.5 w-3.5" /> Add your first goal
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                <AnimatePresence initial={false}>
                  {s.goals.map((g) => (
                    <GoalCard key={g.id} g={g} now={now} jars={m.jars} habits={habits} />
                  ))}
                </AnimatePresence>
              </div>
            )}
            {m.jars.length === 0 && (
              <p className="mt-4 text-[12.5px] text-[var(--dl-ink-3)]">
                Saving for something? Make a jar on the{" "}
                <button type="button" className="font-semibold text-[var(--dl-primary)] underline-offset-2 hover:underline" onClick={() => go("money")}>
                  Money page
                </button>{" "}
                and a goal can follow it.
              </p>
            )}
          </Panel>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Panel>
            <PanelHead
              icon={Plane}
              tone="sky"
              title="Trips and events"
              sub={trips.length ? (next ? `${next.name} ${nextDays === 0 ? "is today" : `in ${plural(nextDays, "day")}`}` : "Nothing coming up") : "Plan something to look forward to"}
              right={
                !addingTrip && (
                  <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => setAddingTrip(true)}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                )
              }
            />
            {addingTrip && <TripForm now={now} onDone={() => setAddingTrip(false)} />}
            {trips.length === 0 && !addingTrip ? (
              <EmptyState icon={Plane} title="No trips yet" hint="Add a trip, a race or an event and keep its packing list here." />
            ) : (
              <div className="space-y-3">
                <AnimatePresence initial={false}>
                  {trips.map((t) => (
                    <TripCard key={t.id} t={t} now={now} />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </Panel>

          <Panel>
            <PanelHead icon={Sparkles} tone="green" title="Milestones by month" sub={`Ticked off in ${toEth(now).y}, by Ethiopian month`} />
            <div className="space-y-1.5">
              {monthly.map((v, i) => {
                const cur = i + 1 === curMonth;
                return (
                  <div key={i} className="flex items-center gap-2.5 text-[12.5px]">
                    <span className="w-[62px] shrink-0 truncate" style={{ color: cur ? "var(--dl-primary-2)" : "var(--dl-ink-2)", fontWeight: cur ? 700 : 500 }}>
                      {ethMonthName(i + 1)}
                    </span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--dl-track)]">
                      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(v / maxMonthly) * 100}%`, background: cur ? "var(--dl-primary)" : TONE.green.ink }} />
                    </div>
                    <span className="w-5 text-right tabular-nums text-[var(--dl-ink-2)]">{v}</span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      </div>

      <WeekBoard now={now} items={s.week} />
    </div>
  );
}
