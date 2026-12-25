"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Cake, CalendarDays, Check, Clock, Plane, Plus, Receipt, Repeat, Sparkles, Target, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { View } from "../Planner";
import { KINDS, KIND_TONE, calendarStore, eventsOn, iso, type CalEvent, type Kind } from "../data/calendar";
import { familyStore } from "../data/family";
import { moneyStore, monthKey } from "../data/money";
import { plansStore } from "../data/plans";
import { settingsStore } from "../data/settings";
import {
  ethClock,
  ethFull,
  ethMonthDayKey,
  ethMonthDays,
  ethMonthYear,
  ethShort,
  ethToDate,
  fastingOn,
  holidaysOn,
  parseIso,
  toEth,
  upcomingHolidays,
  weekdayMonFirst,
  type Holiday,
} from "../ethiopian";
import { TONE, fmt, uid, type Tone } from "../store";
import { EmptyState, EthDatePicker, Eyebrow, Meter, PageHeader, Panel, PanelHead, Select } from "../ui";

/** One thing that happens on a day, wherever it came from. */
interface Item {
  id: string;
  title: string;
  tone: Tone;
  src: "own" | "holiday" | "trip" | "birthday" | "bill" | "goal";
  time?: string;
  ev?: CalEvent;
  go?: View;
  label?: string;
}

const G_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const G_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const G_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const gLong = (d: Date) => `${G_DAYS[d.getDay()]}, ${d.getDate()} ${G_LONG[d.getMonth()]} ${d.getFullYear()}`;

const KIND_CHIP: Record<Holiday["kind"], string> = { national: "dl-chip-indigo", orthodox: "dl-chip-amber", muslim: "dl-chip-mint" };
const KIND_WORD: Record<Holiday["kind"], string> = { national: "National", orthodox: "Orthodox", muslim: "Muslim" };
const SRC_WORD: Record<Item["src"], string> = { own: "", holiday: "Holiday", trip: "from Plans · Trip", birthday: "from Family · Birthday", bill: "from Money · Bill due", goal: "from Plans · Goal due" };

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : undefined;
};

export default function CalendarPage({ now, go }: { now: Date; go: (v: View) => void }) {
  const cal = calendarStore.use() ?? calendarStore.get();
  const plans = plansStore.use() ?? plansStore.get();
  const family = familyStore.use() ?? familyStore.get();
  const money = moneyStore.use() ?? moneyStore.get();
  const settings = settingsStore.use() ?? settingsStore.get();

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayIso = iso(today);
  const todayEth = toEth(today);

  const [month, setMonth] = useState({ y: todayEth.y, m: todayEth.m });
  const [sel, setSel] = useState(todayIso);
  const [conv, setConv] = useState(todayIso);

  // add-event form
  const [title, setTitle] = useState("");
  const [fDate, setFDate] = useState(todayIso);
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [kind, setKind] = useState<Kind>("me");
  const [where, setWhere] = useState("");
  const [weekly, setWeekly] = useState(false);
  const [task, setTask] = useState(false);

  /** Everything on one day: your events, holidays, and what other pages know. */
  const itemsOn = (date: Date): Item[] => {
    const key = iso(date);
    const e = toEth(date);
    const out: Item[] = [];
    holidaysOn(date).forEach((h, i) => out.push({ id: `h${i}${h.en}`, title: h.name, tone: "sun", src: "holiday", label: KIND_WORD[h.kind] }));
    eventsOn(cal, date).forEach((ev) => out.push({ id: ev.id, title: ev.title, tone: KIND_TONE[ev.kind], src: "own", ev, time: ev.start != null ? fmt(ev.start) + (ev.end != null ? `–${fmt(ev.end)}` : "") : undefined }));
    plans.trips.filter((t) => t.date === key).forEach((t) => out.push({ id: `t${t.id}`, title: `${t.name} · ${t.place}`, tone: t.tone, src: "trip", go: "plans" }));
    plans.goals.filter((g) => g.due === key).forEach((g) => out.push({ id: `g${g.id}`, title: g.name, tone: g.tone, src: "goal", go: "plans" }));
    family.birthdays.filter((b) => b.date === ethMonthDayKey(date)).forEach((b) => out.push({ id: `b${b.id}`, title: `${b.name}'s birthday`, tone: b.tone, src: "birthday", go: "family" }));
    money.bills
      .filter((b) => Math.min(b.day, ethMonthDays(e.y, e.m)) === e.d && b.paidMonth !== monthKey(date))
      .forEach((b) => out.push({ id: `m${b.id}`, title: b.name, tone: b.tone, src: "bill", go: "money" }));
    return out;
  };

  // month grid, Monday first
  const first = ethToDate(month.y, month.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const count = ethMonthDays(month.y, month.m);
  const cells: (Date | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, i) => ethToDate(month.y, month.m, i + 1))];
  while (cells.length % 7) cells.push(null);
  const last = ethToDate(month.y, month.m, count);
  const span = first.getMonth() === last.getMonth() ? `${G_SHORT[first.getMonth()]} ${first.getFullYear()}` : `${G_SHORT[first.getMonth()]} ${first.getFullYear()} – ${G_SHORT[last.getMonth()]} ${last.getFullYear()}`;

  const shift = (n: number) => {
    let m = month.m + n;
    let y = month.y;
    while (m > 13) {
      m -= 13;
      y++;
    }
    while (m < 1) {
      m += 13;
      y--;
    }
    setMonth({ y, m });
  };
  const select = (d: Date) => {
    setSel(iso(d));
    setFDate(iso(d));
  };
  const goToday = () => {
    setMonth({ y: todayEth.y, m: todayEth.m });
    select(today);
  };

  const selDate = parseIso(sel);
  const selItems = itemsOn(selDate);
  const selHolidays = holidaysOn(selDate);
  const selFast = settings.fasting ? fastingOn(selDate) : null;

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    const s = allDay ? undefined : toMin(start);
    let en = allDay ? undefined : toMin(end);
    if (s != null && en != null && en <= s) en = undefined;
    const ev: CalEvent = { id: uid(), title: t, date: fDate, kind, ...(s != null ? { start: s } : {}), ...(en != null ? { end: en } : {}), ...(where.trim() ? { where: where.trim() } : {}), ...(weekly ? { weekly: true } : {}), ...(task ? { task: true, done: false } : {}) };
    calendarStore.update((c) => ({ ...c, events: [...c.events, ev] }));
    setTitle("");
    setWhere("");
    setWeekly(false);
    setTask(false);
    const d = parseIso(fDate);
    const ed = toEth(d);
    setMonth({ y: ed.y, m: ed.m });
    setSel(fDate);
  };
  const toggleDone = (id: string) => calendarStore.update((c) => ({ ...c, events: c.events.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));
  const remove = (id: string) => calendarStore.update((c) => ({ ...c, events: c.events.filter((x) => x.id !== id) }));

  // coming up
  const holidays = upcomingHolidays(today, 90).slice(0, 8);
  const soon: { date: Date; ev: CalEvent; days: number }[] = [];
  for (let i = 0; i <= 14; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    eventsOn(cal, d).forEach((ev) => soon.push({ date: d, ev, days: i }));
  }
  const inDays = (n: number) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);

  const convDate = parseIso(conv);

  return (
    <div className="space-y-5 pb-6">
      <PageHeader
        title="Calendar"
        am="ቀን መቁጠሪያ"
        sub={`${ethFull(today)} · ${cal.events.length} of your own events`}
        right={
          <button type="button" role="switch" aria-checked={settings.fasting} onClick={() => settingsStore.update((s) => ({ ...s, fasting: !s.fasting }))} className="dl-btn dl-btn-ghost dl-btn-sm gap-2" title="Marks the Ethiopian Orthodox fasting days (Wednesdays, Fridays and the fasting seasons) on the calendar and Today">
            <span className="relative h-4 w-7 rounded-full transition-colors" style={{ background: settings.fasting ? "var(--dl-primary)" : "var(--dl-line-2)" }}>
              <span className="absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all" style={{ left: settings.fasting ? 14 : 2 }} />
            </span>
            Mark fasting days (ጾም)
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
        {/* ── month grid ───────────────────────────────────────────── */}
        <Panel>
          <PanelHead
            icon={CalendarDays}
            tone="blue"
            title={ethMonthYear(month.y, month.m)}
            sub={span}
            right={
              <>
                <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={goToday}>
                  Today
                </button>
                <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => shift(-1)} aria-label="Previous month">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => shift(1)} aria-label="Next month">
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            }
          />
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {Array.from({ length: 7 }, (_, i) => (
              <p key={i} className="pb-1 text-center text-[11px] font-semibold tracking-wide text-[var(--dl-ink-3)]">
                {weekdayMonFirst(i, true)}
              </p>
            ))}
            {cells.map((d, i) => {
              if (!d) return <span key={`x${i}`} />;
              const key = iso(d);
              const items = itemsOn(d);
              const isToday = key === todayIso;
              const isSel = key === sel;
              const fast = settings.fasting ? fastingOn(d) : null;
              const e = toEth(d);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => select(d)}
                  aria-label={ethFull(d)}
                  aria-pressed={isSel}
                  className="relative flex min-h-[58px] flex-col rounded-xl p-1 text-left transition-colors sm:min-h-[88px] sm:p-1.5"
                  style={{
                    background: isSel ? "var(--dl-primary-soft)" : fast?.season ? "var(--dl-soft-sun)" : "var(--dl-surface-2)",
                    boxShadow: isToday ? "inset 0 0 0 2px var(--dl-primary)" : isSel ? "inset 0 0 0 1px var(--dl-primary)" : "none",
                  }}
                >
                  <span className="flex items-start justify-between">
                    <span className={`dl-display text-[18px] leading-none tabular-nums sm:text-[22px] ${isToday ? "text-[var(--dl-primary)]" : "text-[var(--dl-ink)]"}`}>{e.d}</span>
                    <span className="text-[9.5px] text-[var(--dl-ink-3)] tabular-nums">{d.getDate()}</span>
                  </span>
                  {fast && <span className="mt-0.5 text-[9px] font-semibold text-[var(--dl-amber)]">ጾም</span>}
                  <span className="mt-auto flex flex-wrap gap-[3px] pt-1 sm:hidden">
                    {items.slice(0, 4).map((it) => (
                      <span key={it.id} className="h-1.5 w-1.5 rounded-full" style={{ background: TONE[it.tone].ink }} />
                    ))}
                  </span>
                  <span className="mt-1 hidden min-w-0 flex-col gap-[2px] sm:flex">
                    {items.slice(0, 2).map((it) => (
                      <span key={it.id} className="flex items-center gap-1 truncate rounded-md px-1 text-[10.5px] leading-[16px] font-medium" style={{ background: TONE[it.tone].soft, color: TONE[it.tone].ink }}>
                        <span className="truncate">{it.title}</span>
                      </span>
                    ))}
                    {items.length > 2 && <span className="px-1 text-[10px] font-semibold text-[var(--dl-ink-3)]">+{items.length - 2} more</span>}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-[var(--dl-ink-2)]">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: TONE.sun.ink }} /> Holiday
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: TONE.violet.ink }} /> Your events
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: TONE.pink.ink }} /> Birthdays, trips, bills, goals
            </span>
            <span className="flex items-center gap-1.5">
              <span className="rounded px-1 text-[9.5px] font-semibold" style={{ background: "var(--dl-soft-sun)", color: "var(--dl-amber)" }}>
                ጾም
              </span>{" "}
              Fasting {settings.fasting ? "(season shaded)" : "(turn on above)"}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="rounded-md px-1 text-[10px] ring-2 ring-[var(--dl-primary)]">{todayEth.d}</span> Today
            </span>
          </div>
        </Panel>

        {/* ── selected day + add ───────────────────────────────────── */}
        <div className="flex min-w-0 flex-col gap-5">
          <Panel>
            <PanelHead icon={Clock} tone="violet" title={ethFull(selDate)} sub={gLong(selDate)} />
            {(selHolidays.length > 0 || selFast) && (
              <div className="mb-4 flex flex-wrap gap-1.5">
                {selHolidays.map((h) => (
                  <span key={h.en} className={`dl-chip ${KIND_CHIP[h.kind]}`} title={h.en}>
                    <Sparkles className="h-3 w-3" /> {h.name} · {KIND_WORD[h.kind]}
                  </span>
                ))}
                {selFast && <span className="dl-chip dl-chip-amber">ጾም · {selFast.name}</span>}
              </div>
            )}
            {selItems.filter((i) => i.src !== "holiday").length === 0 ? (
              <EmptyState icon={CalendarDays} title="A free day" hint="Nothing planned. Add an event below and it shows up here and on the month grid." />
            ) : (
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {selItems
                    .filter((i) => i.src !== "holiday")
                    .map((it) => (
                      <motion.li key={it.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-start gap-3 rounded-2xl bg-[var(--dl-surface-2)] p-3">
                        {it.ev?.task ? (
                          <button type="button" className="dl-check mt-0.5" data-on={!!it.ev.done} onClick={() => toggleDone(it.id)} aria-label={it.ev.done ? "Mark not done" : "Mark done"}>
                            {it.ev.done && <Check className="h-3 w-3" strokeWidth={3} />}
                          </button>
                        ) : (
                          <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TONE[it.tone].ink }} />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className={`text-[14px] font-semibold ${it.ev?.done ? "text-[var(--dl-ink-3)] line-through" : "text-[var(--dl-ink)]"}`}>{it.title}</p>
                          <p className="flex flex-wrap items-center gap-x-2 text-[12px] text-[var(--dl-ink-2)]">
                            {it.time && (
                              <span>
                                {it.time}
                                {it.ev?.start != null && <span className="text-[var(--dl-ink-3)]"> · {ethClock(it.ev.start)}</span>}
                              </span>
                            )}
                            {it.ev && !it.time && <span>All day</span>}
                            {it.ev?.where && <span>· {it.ev.where}</span>}
                            {it.ev?.weekly && (
                              <span className="inline-flex items-center gap-1">
                                <Repeat className="h-3 w-3" /> every week
                              </span>
                            )}
                            {it.src !== "own" && SRC_WORD[it.src] && <span className="text-[var(--dl-ink-3)]">{SRC_WORD[it.src]}</span>}
                          </p>
                        </div>
                        {it.go && (
                          <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => go(it.go as View)}>
                            Open
                          </button>
                        )}
                        {it.ev && (
                          <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => remove(it.id)} aria-label={`Delete ${it.title}`}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {it.src === "trip" && <Plane className="h-4 w-4 text-[var(--dl-ink-3)]" />}
                        {it.src === "birthday" && <Cake className="h-4 w-4 text-[var(--dl-ink-3)]" />}
                        {it.src === "bill" && <Receipt className="h-4 w-4 text-[var(--dl-ink-3)]" />}
                        {it.src === "goal" && <Target className="h-4 w-4 text-[var(--dl-ink-3)]" />}
                      </motion.li>
                    ))}
                </AnimatePresence>
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHead icon={Plus} tone="green" title="Add an event" sub="Appears on the grid and in Tomorrow on Today" />
            <form onSubmit={addEvent} className="space-y-3">
              <input className="dl-input" placeholder="What is happening?" value={title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)} aria-label="Event title" />
              <div>
                <Eyebrow>Date</Eyebrow>
                <EthDatePicker value={fDate} onChange={setFDate} />
              </div>
              <label className="flex items-center gap-2 text-[13px] text-[var(--dl-ink-2)]">
                <input type="checkbox" checked={allDay} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAllDay(e.target.checked)} /> All day
              </label>
              {!allDay && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[12px] text-[var(--dl-ink-3)]">
                    Starts
                    <input type="time" className="dl-input mt-1" value={start} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setStart(e.target.value)} />
                  </label>
                  <label className="text-[12px] text-[var(--dl-ink-3)]">
                    Ends
                    <input type="time" className="dl-input mt-1" value={end} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEnd(e.target.value)} />
                  </label>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Select aria-label="Kind" value={kind} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setKind(e.target.value as Kind)}>
                  {KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </Select>
                <input className="dl-input" placeholder="Where (optional)" value={where} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWhere(e.target.value)} aria-label="Where" />
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-[var(--dl-ink-2)]">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={weekly} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWeekly(e.target.checked)} /> Repeats every week
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={task} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTask(e.target.checked)} /> To-do (with a tick)
                </label>
              </div>
              <button type="submit" className="dl-btn dl-btn-primary w-full" disabled={!title.trim()}>
                Add to {ethShort(parseIso(fDate))}
              </button>
            </form>
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel>
          <PanelHead icon={Sparkles} tone="sun" title="Coming up" sub="Holidays in the next 90 days and your next two weeks" />
          <Eyebrow>Holidays</Eyebrow>
          {holidays.length === 0 ? (
            <p className="text-[13px] text-[var(--dl-ink-2)]">No holidays in the next 90 days.</p>
          ) : (
            <ul className="space-y-2">
              {holidays.map((h, i) => (
                <li key={`${h.holiday.en}${i}`} className="flex items-center gap-3 text-[13.5px]">
                  <span className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl bg-[var(--dl-surface-2)] text-[10px] leading-none font-semibold text-[var(--dl-ink-3)]">
                    <span className="dl-display text-[16px] text-[var(--dl-ink)]">{toEth(h.date).d}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-[var(--dl-ink)]">{h.holiday.name}</span>
                    <span className="block truncate text-[12px] text-[var(--dl-ink-2)]">
                      {ethShort(h.date)} · {inDays(h.days)}
                    </span>
                  </span>
                  <span className={`dl-chip ${KIND_CHIP[h.holiday.kind]}`}>{KIND_WORD[h.holiday.kind]}</span>
                </li>
              ))}
            </ul>
          )}
          <Eyebrow className="mt-5">Your events</Eyebrow>
          {soon.length === 0 ? (
            <p className="text-[13px] text-[var(--dl-ink-2)]">Nothing of yours in the next two weeks.</p>
          ) : (
            <ul className="space-y-2">
              {soon.slice(0, 6).map(({ date, ev, days }) => (
                <li key={`${ev.id}${days}`} className="flex items-center gap-3 text-[13.5px]">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TONE[KIND_TONE[ev.kind]].ink }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-[var(--dl-ink)]">{ev.title}</span>
                    <span className="block truncate text-[12px] text-[var(--dl-ink-2)]">
                      {ethShort(date)} · {inDays(days)}
                      {ev.start != null ? ` · ${fmt(ev.start)}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHead icon={Repeat} tone="sky" title="Date converter" sub="Ethiopian date to Gregorian" />
          <EthDatePicker value={conv} onChange={setConv} yearsBack={30} yearsAhead={30} />
          <div className="mt-4 rounded-2xl bg-[var(--dl-surface-2)] p-4">
            <p className="text-[12px] text-[var(--dl-ink-3)]">{ethFull(convDate)}</p>
            <p className="dl-display mt-1 text-[24px] leading-tight text-[var(--dl-ink)]">{gLong(convDate)}</p>
          </div>
          <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm mt-3 self-start" onClick={() => setConv(todayIso)}>
            Reset to today
          </button>
        </Panel>

        <Panel>
          <PanelHead icon={Target} tone="green" title="This month" sub={ethMonthYear(month.y, month.m)} />
          {(() => {
            let events = 0;
            let holidayDays = 0;
            let fastDays = 0;
            cells.forEach((d) => {
              if (!d) return;
              events += eventsOn(cal, d).length;
              if (holidaysOn(d).length) holidayDays++;
              if (settings.fasting && fastingOn(d)) fastDays++;
            });
            return (
              <div className="space-y-3 text-[13.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--dl-ink-2)]">Your events</span>
                  <b className="tabular-nums">{events}</b>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--dl-ink-2)]">Holiday days</span>
                  <b className="tabular-nums">{holidayDays}</b>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--dl-ink-2)]">Fasting days {settings.fasting ? "" : "(off)"}</span>
                  <b className="tabular-nums">{settings.fasting ? fastDays : "–"}</b>
                </div>
                <div>
                  <p className="mb-1.5 text-[12px] text-[var(--dl-ink-3)]">
                    Day {month.y === todayEth.y && month.m === todayEth.m ? todayEth.d : month.y < todayEth.y || (month.y === todayEth.y && month.m < todayEth.m) ? count : 0} of {count}
                  </p>
                  <Meter pct={month.y === todayEth.y && month.m === todayEth.m ? todayEth.d / count : month.y < todayEth.y || (month.y === todayEth.y && month.m < todayEth.m) ? 1 : 0} tone="green" />
                </div>
                {month.m === 13 && <p className="text-[12px] text-[var(--dl-ink-2)]">ጳጉሜን is the short 13th month: {count} days this year.</p>}
              </div>
            );
          })()}
        </Panel>
      </div>
    </div>
  );
}
