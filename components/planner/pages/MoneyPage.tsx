"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus, Receipt, RotateCcw, Target, Trash2, Wallet } from "lucide-react";
import type { View } from "../Planner";
import { EmptyState, Eyebrow, EthDatePicker, Meter, Metric, PageHeader, Panel, PanelHead, Select } from "../ui";
import { TONE, fmt, uid, type Tone } from "../store";
import { ethFull, ethShort, parseIso, toIso } from "../ethiopian";
import { burst, cheer } from "../motion";
import {
  BILL_IDEAS,
  CATS,
  JAR_IDEAS,
  daysUntil,
  isPaid,
  lastMonths,
  money,
  moneyStore,
  monthByCat,
  monthKey,
  monthSpends,
  monthSpent,
  moneySummary,
  nextDue,
  spentToday,
  type Bill,
  type Cat,
} from "../data/money";

const TONES: Tone[] = ["blue", "violet", "coral", "green", "sun", "sky", "pink", "ink"];
const num = (s: string) => {
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const cats = Object.keys(CATS) as Cat[];

function ToneDots({ value, onChange }: { value: Tone; onChange: (t: Tone) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Colour">
      {TONES.map((t) => (
        <button key={t} type="button" role="radio" aria-checked={value === t} aria-label={t} onClick={() => onChange(t)} className="h-6 w-6 rounded-full transition" style={{ background: TONE[t].bg, outline: value === t ? `2px solid ${TONE[t].ink}` : "none", outlineOffset: 2 }} />
      ))}
    </div>
  );
}

export default function MoneyPage({ now, go }: { now: Date; go: (v: View) => void }) {
  const s = moneyStore.use() ?? moneyStore.get();
  const sum = moneySummary(s, now);
  const today = spentToday(s, now);
  const month = monthSpent(s, now);
  const saved = s.jars.reduce((n, j) => n + j.saved, 0);
  const byCat = monthByCat(s, now);
  const catMax = Math.max(1, ...Object.values(byCat));
  const months = lastMonths(s, now);
  const monthMax = Math.max(1, ...months.map((m) => m.spent));

  // add spend
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [cat, setCat] = useState<Cat>("food");
  const [date, setDate] = useState(toIso(now));
  const addSpend = (e: React.FormEvent) => {
    e.preventDefault();
    const a = num(amount);
    if (!a) return;
    const d = new Date();
    moneyStore.update((m) => ({ ...m, spends: [{ id: uid(), label: label.trim() || CATS[cat].label, amount: a, cat, at: fmt(d.getHours() * 60 + d.getMinutes()), date }, ...m.spends] }));
    setLabel("");
    setAmount("");
  };
  const delSpend = (id: string) => moneyStore.update((m) => ({ ...m, spends: m.spends.filter((x) => x.id !== id) }));

  // add bill
  const [bName, setBName] = useState("");
  const [bAmount, setBAmount] = useState("");
  const [bDay, setBDay] = useState(1);
  const [bKind, setBKind] = useState<Bill["kind"]>("bill");
  const [bTone, setBTone] = useState<Tone>("blue");
  const addBill = (e: React.FormEvent) => {
    e.preventDefault();
    const name = bName.trim();
    if (!name) return;
    moneyStore.update((m) => ({ ...m, bills: [...m.bills, { id: uid(), name, amount: num(bAmount), day: bDay, tone: bTone, kind: bKind, paidMonth: null }] }));
    setBName("");
    setBAmount("");
  };
  const togglePaid = (b: Bill, ev: React.MouseEvent) => {
    const key = monthKey(nextDue(b.day, now));
    const paid = isPaid(b, now);
    moneyStore.update((m) => ({ ...m, bills: m.bills.map((x) => (x.id === b.id ? { ...x, paidMonth: paid ? null : key } : x)) }));
    if (!paid) {
      burst(ev.clientX, ev.clientY, { word: cheer() });
    }
  };
  const bills = [...s.bills].sort((a, b) => Number(isPaid(a, now)) - Number(isPaid(b, now)) || daysUntil(a.day, now) - daysUntil(b.day, now));
  const unpaid = s.bills.filter((b) => !isPaid(b, now)).reduce((n, b) => n + b.amount, 0);

  // jars
  const [jName, setJName] = useState("");
  const [jGoal, setJGoal] = useState("");
  const [jMonthly, setJMonthly] = useState("");
  const [jEmoji, setJEmoji] = useState("🎯");
  const [jTone, setJTone] = useState<Tone>("green");
  const [moves, setMoves] = useState<Record<string, string>>({});
  const addJar = (e: React.FormEvent) => {
    e.preventDefault();
    const name = jName.trim();
    if (!name || !num(jGoal)) return;
    moneyStore.update((m) => ({ ...m, jars: [...m.jars, { id: uid(), name, goal: num(jGoal), saved: 0, monthly: num(jMonthly), tone: jTone, emoji: jEmoji }] }));
    setJName("");
    setJGoal("");
    setJMonthly("");
  };
  const moveJar = (id: string, sign: 1 | -1, ev: React.MouseEvent) => {
    const a = num(moves[id] ?? "");
    if (!a) return;
    const jar = s.jars.find((j) => j.id === id);
    const was = jar ? jar.saved >= jar.goal : false;
    moneyStore.update((m) => ({ ...m, jars: m.jars.map((j) => (j.id === id ? { ...j, saved: Math.max(0, j.saved + sign * a) } : j)) }));
    setMoves((p) => ({ ...p, [id]: "" }));
    if (jar && !was && jar.saved + sign * a >= jar.goal) burst(ev.clientX, ev.clientY, { word: "Goal!" });
  };

  const todays = s.spends.filter((x) => x.date === toIso(now));
  const monthList = monthSpends(s, now).filter((x) => x.date !== toIso(now));
  const groups = [...new Set(monthList.map((x) => x.date))].sort().reverse();

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title="Money" am="ገንዘብ" sub={`${ethFull(now)} · everything in Birr, by the Ethiopian month`} />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Left today" value={money(sum.leftToday)} sub={`${money(today)} spent of ${money(s.dailyBudget)}`} tone={sum.leftToday < 0 ? "coral" : "green"} pct={s.dailyBudget ? today / s.dailyBudget : 0} />
        <Metric label="This month" value={money(month)} sub={`of ${money(s.monthBudget)}`} tone={month > s.monthBudget ? "coral" : "blue"} pct={s.monthBudget ? month / s.monthBudget : 0} />
        <Metric label="Saved" value={money(saved)} sub={`${s.jars.length} jar${s.jars.length === 1 ? "" : "s"}`} tone="violet" />
        <Metric label="Bills to pay" value={money(unpaid)} sub={sum.nextBill ? `${sum.nextBill.name} · ${sum.nextBill.days <= 0 ? "today" : `in ${sum.nextBill.days}d`}` : "Nothing due"} tone="sun" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <Panel>
          <PanelHead icon={Wallet} tone="blue" title="Spending" sub="Add what you spend, the day it happened" />
          <form onSubmit={addSpend} className="grid gap-2 sm:grid-cols-[1fr_110px]">
            <input className="dl-input h-10" placeholder="What was it? (buna, taxi, injera…)" aria-label="Spend label" value={label} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLabel(e.target.value)} />
            <input className="dl-input h-10" inputMode="decimal" placeholder="Br 0" aria-label="Spend amount" value={amount} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAmount(e.target.value)} />
            <Select aria-label="Category" value={cat} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setCat(e.target.value as Cat)}>
              {cats.map((c) => (
                <option key={c} value={c}>
                  {CATS[c].am} · {CATS[c].label}
                </option>
              ))}
            </Select>
            <button className="dl-btn dl-btn-primary h-10" disabled={!num(amount)}>
              <Plus className="h-4 w-4" /> Add
            </button>
            <div className="sm:col-span-2">
              <EthDatePicker value={date} onChange={setDate} yearsAhead={0} />
            </div>
          </form>

          <div className="mt-5 space-y-4">
            <div>
              <Eyebrow right={<span className="text-[12px] text-[var(--dl-ink-3)]">{money(today)}</span>}>Today</Eyebrow>
              {todays.length === 0 ? (
                <p className="text-[13px] text-[var(--dl-ink-3)]">Nothing spent yet today.</p>
              ) : (
                <ul className="space-y-1.5">
                  <AnimatePresence initial={false}>
                    {todays.map((x) => (
                      <SpendRow key={x.id} x={x} onDelete={() => delSpend(x.id)} />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>
            {groups.map((g) => (
              <div key={g}>
                <Eyebrow right={<span className="text-[12px] text-[var(--dl-ink-3)]">{money(monthList.filter((x) => x.date === g).reduce((n, x) => n + x.amount, 0))}</span>}>{ethShort(parseIso(g))}</Eyebrow>
                <ul className="space-y-1.5">
                  {monthList
                    .filter((x) => x.date === g)
                    .map((x) => (
                      <SpendRow key={x.id} x={x} onDelete={() => delSpend(x.id)} />
                    ))}
                </ul>
              </div>
            ))}
            {s.spends.length === 0 && <EmptyState icon={Wallet} title="No spending logged yet" hint="Add your first one above, or type “Buna 45 birr” in Quick add on the Today page." />}
          </div>
        </Panel>

        <div className="grid gap-5">
          <Panel>
            <PanelHead icon={Target} tone="violet" title="Budgets" sub="Tap a number to change it" />
            <div className="grid grid-cols-2 gap-3">
              <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">
                Per day
                <input className="dl-input mt-1 h-10 w-full" type="number" min={0} value={s.dailyBudget} onChange={(e: React.ChangeEvent<HTMLInputElement>) => moneyStore.update((m) => ({ ...m, dailyBudget: Math.max(0, Number(e.target.value) || 0) }))} />
              </label>
              <label className="text-[12px] font-semibold text-[var(--dl-ink-3)]">
                Per Ethiopian month
                <input className="dl-input mt-1 h-10 w-full" type="number" min={0} value={s.monthBudget} onChange={(e: React.ChangeEvent<HTMLInputElement>) => moneyStore.update((m) => ({ ...m, monthBudget: Math.max(0, Number(e.target.value) || 0) }))} />
              </label>
            </div>
            <div className="mt-5 space-y-2.5">
              <Eyebrow>This month by category</Eyebrow>
              {cats.map((c) => (
                <div key={c} className="flex items-center gap-3 text-[13px]">
                  <span className="w-[92px] shrink-0 truncate text-[var(--dl-ink-2)]">{CATS[c].am}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--dl-track)]">
                    <motion.div className="h-full rounded-full" style={{ background: CATS[c].color }} initial={{ width: 0 }} animate={{ width: `${(byCat[c] / catMax) * 100}%` }} transition={{ duration: 0.6 }} />
                  </div>
                  <span className="w-[84px] shrink-0 text-right tabular-nums">{money(byCat[c])}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHead icon={Receipt} tone="sky" title="Last six months" sub="Total spent in each Ethiopian month" />
            <div className="flex h-[130px] items-end gap-2">
              {months.map((m, i) => (
                <div key={m.key} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[10.5px] tabular-nums text-[var(--dl-ink-3)]">{m.spent ? Math.round(m.spent / 100) / 10 + "k" : ""}</span>
                  <div className="flex w-full flex-1 items-end">
                    <motion.div className="w-full rounded-t-lg" style={{ background: i === months.length - 1 ? TONE.blue.ink : TONE.blue.soft }} initial={{ height: 0 }} animate={{ height: `${Math.max(m.spent ? 6 : 2, (m.spent / monthMax) * 100)}%` }} transition={{ duration: 0.6 }} />
                  </div>
                  <span className="text-[11px] text-[var(--dl-ink-2)]">{m.label}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHead icon={Receipt} tone="sun" title="Bills and subscriptions" sub="Due on a day of the Ethiopian month" />
          <Eyebrow>Quick add</Eyebrow>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {BILL_IDEAS.map((b) => (
              <button key={b.name} type="button" className="dl-chip dl-chip-grey cursor-pointer" onClick={() => { setBName(`${b.am} · ${b.name}`); setBKind(b.kind); setBTone(b.tone); }}>
                {b.am} · {b.name}
              </button>
            ))}
          </div>
          <form onSubmit={addBill} className="grid gap-2 sm:grid-cols-[1fr_110px]">
            <input className="dl-input h-10" placeholder="Name" aria-label="Bill name" value={bName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBName(e.target.value)} />
            <input className="dl-input h-10" inputMode="decimal" placeholder="Br 0" aria-label="Bill amount" value={bAmount} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBAmount(e.target.value)} />
            <Select aria-label="Due day" value={bDay} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setBDay(Number(e.target.value))}>
              {Array.from({ length: 30 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  Due on the {i + 1}
                </option>
              ))}
            </Select>
            <Select aria-label="Kind" value={bKind} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setBKind(e.target.value as Bill["kind"])}>
              <option value="bill">Bill</option>
              <option value="sub">Subscription</option>
            </Select>
            <div className="sm:col-span-2 flex items-center justify-between gap-3">
              <ToneDots value={bTone} onChange={setBTone} />
              <button className="dl-btn dl-btn-primary h-10" disabled={!bName.trim()}>
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>
          </form>
          <div className="mt-4 space-y-2">
            {bills.length === 0 && <EmptyState icon={Receipt} title="No bills yet" hint="Rent, Equb, Idir, electricity… add them and you'll see what is due next." />}
            {bills.map((b) => {
              const paid = isPaid(b, now);
              const d = daysUntil(b.day, now);
              return (
                <div key={b.id} className="flex items-center gap-3 rounded-2xl bg-[var(--dl-surface-2)] p-3">
                  <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: TONE[b.tone].ink }} />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[14px] font-semibold ${paid ? "line-through opacity-50" : ""}`}>{b.name}</p>
                    <p className="text-[12px] text-[var(--dl-ink-3)]">
                      {money(b.amount)} · {ethShort(nextDue(b.day, now))} · {paid ? "paid" : d <= 0 ? "due today" : d === 1 ? "tomorrow" : `in ${d} days`}
                    </p>
                  </div>
                  <button type="button" className={`dl-btn dl-btn-sm ${paid ? "dl-btn-ghost" : "dl-btn-primary"}`} onClick={(e) => togglePaid(b, e)}>
                    {paid ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />} {paid ? "Undo" : "Paid"}
                  </button>
                  <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Delete ${b.name}`} onClick={() => moneyStore.update((m) => ({ ...m, bills: m.bills.filter((x) => x.id !== b.id) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel>
          <PanelHead icon={Target} tone="green" title="Savings jars" sub="Plans goals can follow a jar" />
          <Eyebrow>Ideas</Eyebrow>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {JAR_IDEAS.map((j) => (
              <button key={j.name} type="button" className="dl-chip dl-chip-grey cursor-pointer" onClick={() => { setJName(j.name); setJEmoji(j.emoji); setJTone(j.tone); }}>
                {j.emoji} {j.name}
              </button>
            ))}
          </div>
          <form onSubmit={addJar} className="grid gap-2 sm:grid-cols-3">
            <input className="dl-input h-10 sm:col-span-3" placeholder="Jar name" aria-label="Jar name" value={jName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setJName(e.target.value)} />
            <input className="dl-input h-10" inputMode="decimal" placeholder="Goal Br" aria-label="Jar goal" value={jGoal} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setJGoal(e.target.value)} />
            <input className="dl-input h-10" inputMode="decimal" placeholder="Per month" aria-label="Monthly saving" value={jMonthly} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setJMonthly(e.target.value)} />
            <button className="dl-btn dl-btn-primary h-10" disabled={!jName.trim() || !num(jGoal)}>
              <Plus className="h-4 w-4" /> Add jar
            </button>
            <div className="sm:col-span-3">
              <ToneDots value={jTone} onChange={setJTone} />
            </div>
          </form>
          <div className="mt-4 space-y-3">
            {s.jars.length === 0 && <EmptyState icon={Target} title="No jars yet" hint="A jar is something you are saving toward. Add one with a goal amount." />}
            {s.jars.map((j) => {
              const pct = Math.min(1, j.saved / Math.max(1, j.goal));
              return (
                <div key={j.id} className="rounded-2xl bg-[var(--dl-surface-2)] p-3.5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[20px]" style={{ background: TONE[j.tone].soft }}>
                      {j.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold">{j.name}</p>
                      <p className="text-[12px] text-[var(--dl-ink-3)]">
                        {money(j.saved)} of {money(j.goal)}
                        {j.monthly ? ` · ${money(j.monthly)}/month` : ""}
                        {pct >= 1 ? " · reached 🎉" : ""}
                      </p>
                    </div>
                    <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Delete ${j.name}`} onClick={() => moneyStore.update((m) => ({ ...m, jars: m.jars.filter((x) => x.id !== j.id) }))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <Meter pct={pct} tone={j.tone} className="mt-3" />
                  <div className="mt-3 flex items-center gap-2">
                    <input className="dl-input h-9 min-w-0 flex-1" inputMode="decimal" placeholder="Amount" aria-label={`Amount for ${j.name}`} value={moves[j.id] ?? ""} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMoves((p) => ({ ...p, [j.id]: e.target.value }))} />
                    <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" onClick={(e) => moveJar(j.id, 1, e)} disabled={!num(moves[j.id] ?? "")}>
                      Save
                    </button>
                    <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={(e) => moveJar(j.id, -1, e)} disabled={!num(moves[j.id] ?? "")}>
                      Take out
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {s.jars.length > 0 && (
            <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm mt-3 self-start" onClick={() => go("plans")}>
              See goals
            </button>
          )}
        </Panel>
      </div>
    </div>
  );
}

function SpendRow({ x, onDelete }: { x: { id: string; label: string; amount: number; cat: Cat; at: string }; onDelete: () => void }) {
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-xl bg-[var(--dl-surface-2)] px-3 py-2">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CATS[x.cat].color }} />
      <span className="min-w-0 flex-1 truncate text-[14px]">{x.label}</span>
      <span className="text-[12px] text-[var(--dl-ink-3)]">{x.at}</span>
      <span className="w-[86px] text-right text-[14px] font-semibold tabular-nums">{money(x.amount)}</span>
      <button type="button" className="rounded-lg p-1 text-[var(--dl-ink-3)] hover:text-[var(--dl-coral)]" aria-label={`Delete ${x.label}`} onClick={onDelete}>
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </motion.li>
  );
}
