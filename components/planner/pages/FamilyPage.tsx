"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Cake, Check, Flower2, Phone, Plus, Repeat, Sparkles, Trash2, Users } from "lucide-react";
import type { View } from "../Planner";
import { EmptyState, Eyebrow, EthDatePicker, Metric, PageHeader, Panel, PanelHead, Select } from "../ui";
import { TONE, uid, type Tone } from "../store";
import { ethShort, ethMonthDayKey, parseIso, toEth, toIso } from "../ethiopian";
import { burst, cheer } from "../motion";
import { birthdayInfo, familyStore, type FamilyState, type Person, type Plant, type Rota } from "../data/family";

const TONES: Tone[] = ["blue", "violet", "coral", "green", "sun", "sky", "pink", "ink"];
const PLANT_KINDS: Plant["kind"][] = ["monstera", "cactus", "fern", "snake"];
const ICONS: { id: Rota["icon"]; label: string }[] = [
  { id: "car", label: "Driving" },
  { id: "pan", label: "Cooking" },
  { id: "dish", label: "Dishes" },
  { id: "bin", label: "Bins" },
];
const num = (s: string, fallback: number) => {
  const n = Math.round(Number(s));
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

function Avatar({ p, size = 36 }: { p: Person; size?: number }) {
  if (p.photo) return <img src={p.photo} alt={p.name} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white" style={{ width: size, height: size, background: TONE[p.tone].bg, fontSize: size * 0.4 }}>
      {p.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function ToneDots({ value, onChange }: { value: Tone; onChange: (t: Tone) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Colour">
      {TONES.map((t) => (
        <button key={t} type="button" role="radio" aria-checked={value === t} aria-label={t} onClick={() => onChange(t)} className="h-6 w-6 rounded-full" style={{ background: TONE[t].bg, outline: value === t ? `2px solid ${TONE[t].ink}` : "none", outlineOffset: 2 }} />
      ))}
    </div>
  );
}

const set = (fn: (s: FamilyState) => FamilyState) => familyStore.update(fn);

export default function FamilyPage({ now, go }: { now: Date; go: (v: View) => void }) {
  void go;
  const s = familyStore.use() ?? familyStore.get();
  const person = (id: string) => s.people.find((p) => p.id === id);
  const first = s.people[0]?.id ?? "me";

  // people
  const [pName, setPName] = useState("");
  const [pRole, setPRole] = useState("");
  const [pTone, setPTone] = useState<Tone>("violet");
  // birthdays
  const [bName, setBName] = useState("");
  const [bDate, setBDate] = useState(toIso(now));
  const [bYear, setBYear] = useState(false);
  const [bTone, setBTone] = useState<Tone>("pink");
  // rota
  const [rJob, setRJob] = useState("");
  const [rIcon, setRIcon] = useState<Rota["icon"]>("dish");
  const [rWho, setRWho] = useState<string[]>([]);
  // wheel
  const [spin, setSpin] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [wItem, setWItem] = useState("");
  const [assignTo, setAssignTo] = useState(first);
  // lists
  const [cText, setCText] = useState("");
  const [cWho, setCWho] = useState(first);
  const [gText, setGText] = useState("");
  const [fName, setFName] = useState("");
  const [fEvery, setFEvery] = useState("14");
  const [plName, setPlName] = useState("");
  const [plKind, setPlKind] = useState<Plant["kind"]>("monstera");
  const [plEvery, setPlEvery] = useState("7");

  const births = s.birthdays.map((b) => ({ b, ...birthdayInfo(b, now) })).sort((a, b) => a.days - b.days);
  const thirsty = s.plants.filter((p) => p.since >= p.every).length;
  const choresLeft = s.chores.filter((c) => !c.done).length;

  const doSpin = () => {
    if (spinning || s.wheel.length === 0) return;
    const i = Math.floor(Math.random() * s.wheel.length);
    const slice = 360 / s.wheel.length;
    setSpinning(true);
    setPicked(null);
    setSpin((r) => r + 360 * 4 + (360 - (i * slice + slice / 2)) - (r % 360));
    setTimeout(() => {
      setPicked(s.wheel[i]);
      setSpinning(false);
    }, 2200);
  };

  const toggleChore = (id: string) =>
    set((f) => {
      const c = f.chores.find((x) => x.id === id);
      if (!c) return f;
      const done = !c.done;
      const week = { ...f.week, [c.who]: Math.max(0, (f.week[c.who] ?? 0) + (done ? 1 : -1)) };
      return { ...f, chores: f.chores.map((x) => (x.id === id ? { ...x, done } : x)), week };
    });

  const wheelBg = s.wheel.length
    ? `conic-gradient(${s.wheel.map((_, i) => `${TONE[TONES[i % TONES.length]].ink} ${(i / s.wheel.length) * 100}% ${((i + 1) / s.wheel.length) * 100}%`).join(",")})`
    : "var(--dl-track)";

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title="Family" am="ቤተሰብ" sub="People, birthdays and the small jobs of home" />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="People" value={s.people.length} sub="at home" tone="blue" />
        <Metric label="Next birthday" value={births[0] ? (births[0].days === 0 ? "Today" : `${births[0].days}d`) : "—"} sub={births[0]?.b.name ?? "Add one below"} tone="pink" />
        <Metric label="Chores left" value={choresLeft} sub={`${s.chores.length} in total`} tone="sun" />
        <Metric label="Thirsty plants" value={thirsty} sub={`${s.plants.length} plants`} tone="green" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHead icon={Users} tone="blue" title="People" sub="Who shares the home" />
          <div className="space-y-2">
            {s.people.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-[var(--dl-surface-2)] p-3">
                <Avatar p={p} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{p.name}</p>
                  <p className="text-[12px] text-[var(--dl-ink-3)]">
                    {p.role || "Family"} · {s.week[p.id] ?? 0} chores this week
                  </p>
                </div>
                {p.id !== "me" && (
                  <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Remove ${p.name}`} onClick={() => set((f) => ({ ...f, people: f.people.filter((x) => x.id !== p.id), rota: f.rota.map((r) => ({ ...r, order: r.order.filter((o) => o !== p.id), turn: 0 })) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <form
            className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              const name = pName.trim();
              if (!name) return;
              set((f) => ({ ...f, people: [...f.people, { id: uid(), name, role: pRole.trim(), tone: pTone, look: { skin: "#8a5a3b", hair: "#15131c", hairStyle: "short", shirt: "#3451e8" } }] }));
              setPName("");
              setPRole("");
            }}
          >
            <input className="dl-input h-10" placeholder="Name" aria-label="Person name" value={pName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPName(e.target.value)} />
            <input className="dl-input h-10" placeholder="Role (sister, friend…)" aria-label="Person role" value={pRole} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPRole(e.target.value)} />
            <button className="dl-btn dl-btn-primary h-10" disabled={!pName.trim()}>
              <Plus className="h-4 w-4" /> Add
            </button>
            <div className="sm:col-span-3">
              <ToneDots value={pTone} onChange={setPTone} />
            </div>
          </form>
        </Panel>

        <Panel>
          <PanelHead icon={Cake} tone="pink" title="Birthdays" sub="Kept on the Ethiopian calendar" />
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const name = bName.trim();
              if (!name) return;
              const d = parseIso(bDate);
              set((f) => ({ ...f, birthdays: [...f.birthdays, { id: uid(), name, date: ethMonthDayKey(d), year: bYear ? toEth(d).y : undefined, tone: bTone }] }));
              setBName("");
            }}
          >
            <div className="flex gap-2">
              <input className="dl-input h-10 flex-1" placeholder="Whose birthday?" aria-label="Birthday name" value={bName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBName(e.target.value)} />
              <button className="dl-btn dl-btn-primary h-10" disabled={!bName.trim()}>
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>
            <EthDatePicker value={bDate} onChange={setBDate} yearsBack={70} yearsAhead={0} />
            <label className="flex items-center gap-2 text-[13px] text-[var(--dl-ink-2)]">
              <input type="checkbox" checked={bYear} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBYear(e.target.checked)} /> The year above is their birth year (shows their age)
            </label>
            <ToneDots value={bTone} onChange={setBTone} />
          </form>
          <div className="mt-4 space-y-2">
            {births.length === 0 && <EmptyState icon={Cake} title="No birthdays yet" hint="Add the people you never want to forget." />}
            {births.map(({ b, date, days, turns }) => (
              <div key={b.id} className="flex items-center gap-3 rounded-2xl p-3" style={{ background: days <= 14 ? TONE[b.tone].soft : "var(--dl-surface-2)" }}>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ background: TONE[b.tone].bg }}>
                  <Cake className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">
                    {b.name}
                    {turns ? ` · turns ${turns}` : ""}
                  </p>
                  <p className="text-[12px] text-[var(--dl-ink-2)]">
                    {ethShort(date)} · {days === 0 ? "today!" : days === 1 ? "tomorrow" : `in ${days} days`}
                  </p>
                </div>
                <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Delete ${b.name}`} onClick={() => set((f) => ({ ...f, birthdays: f.birthdays.filter((x) => x.id !== b.id) }))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHead icon={Sparkles} tone="violet" title="Chore wheel" sub="Can't decide? Spin it" />
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <div className="relative h-[190px] w-[190px] shrink-0">
              <span className="absolute -top-1 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[9px] border-t-[16px] border-x-transparent" style={{ borderTopColor: "var(--dl-ink)" }} />
              <div className="h-full w-full rounded-full" style={{ background: wheelBg, transform: `rotate(${spin}deg)`, transition: "transform 2.1s cubic-bezier(0.17,0.67,0.2,1)", boxShadow: "0 12px 30px -14px rgba(14,21,48,.5)" }} />
              <div className="absolute inset-[62px] flex items-center justify-center rounded-full bg-white text-[12px] font-semibold text-[var(--dl-ink-2)]">{spinning ? "…" : "Spin"}</div>
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <button type="button" className="dl-btn dl-btn-primary w-full" onClick={doSpin} disabled={spinning || s.wheel.length === 0}>
                Spin the wheel
              </button>
              {picked && (
                <div className="rounded-2xl bg-[var(--dl-soft-violet)] p-3">
                  <p className="text-[12px] font-semibold text-[var(--dl-ink-3)]">The wheel says</p>
                  <p className="dl-display text-[22px]">{picked}</p>
                  <div className="mt-2 flex gap-2">
                    <Select aria-label="Assign to" value={assignTo} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setAssignTo(e.target.value)} className="flex-1">
                      {s.people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                    <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" onClick={(e) => { set((f) => ({ ...f, chores: [{ id: uid(), text: picked, who: assignTo, done: false }, ...f.chores] })); setPicked(null); burst(e.clientX, e.clientY, { word: cheer() }); }}>
                      Assign
                    </button>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                {s.wheel.map((w, i) => (
                  <span key={`${w}-${i}`} className="dl-chip dl-chip-grey inline-flex items-center gap-1">
                    {w}
                    <button type="button" aria-label={`Remove ${w}`} onClick={() => set((f) => ({ ...f, wheel: f.wheel.filter((_, k) => k !== i) }))}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = wItem.trim(); if (t) { set((f) => ({ ...f, wheel: [...f.wheel, t] })); setWItem(""); } }}>
                <input className="dl-input h-9 flex-1" placeholder="Add to the wheel" aria-label="Wheel entry" value={wItem} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWItem(e.target.value)} />
                <button className="dl-btn dl-btn-ghost dl-btn-sm" disabled={!wItem.trim()}>
                  <Plus className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHead icon={Repeat} tone="sun" title="Whose turn" sub="Jobs that take turns" />
          {s.rota.length === 0 && <EmptyState icon={Repeat} title="No rota yet" hint="Pick a job and who takes turns doing it." />}
          <div className="space-y-2">
            {s.rota.map((r) => {
              const up = person(r.order[r.turn % Math.max(1, r.order.length)] ?? "");
              return (
                <div key={r.id} className="flex items-center gap-3 rounded-2xl bg-[var(--dl-surface-2)] p-3">
                  {up ? <Avatar p={up} size={34} /> : <span className="h-[34px] w-[34px] rounded-full bg-[var(--dl-track)]" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{r.job}</p>
                    <p className="text-[12px] text-[var(--dl-ink-3)]">{up ? `${up.name}'s turn` : "Add people to the order"}</p>
                  </div>
                  <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" disabled={r.order.length === 0} onClick={() => set((f) => ({ ...f, rota: f.rota.map((x) => (x.id === r.id ? { ...x, turn: (x.turn + 1) % Math.max(1, x.order.length) } : x)) }))}>
                    <Check className="h-3.5 w-3.5" /> Done, next
                  </button>
                  <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Delete ${r.job}`} onClick={() => set((f) => ({ ...f, rota: f.rota.filter((x) => x.id !== r.id) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
          <form
            className="mt-4 grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const job = rJob.trim();
              if (!job || rWho.length === 0) return;
              set((f) => ({ ...f, rota: [...f.rota, { id: uid(), job, icon: rIcon, order: rWho, turn: 0 }] }));
              setRJob("");
              setRWho([]);
            }}
          >
            <div className="flex gap-2">
              <input className="dl-input h-10 flex-1" placeholder="Job (dishes, trash…)" aria-label="Rota job" value={rJob} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRJob(e.target.value)} />
              <Select aria-label="Job type" value={rIcon} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setRIcon(e.target.value as Rota["icon"])} className="w-[120px]">
                {ICONS.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] text-[var(--dl-ink-3)]">Order (tap in turn):</span>
              {s.people.map((p) => (
                <button key={p.id} type="button" className={`dl-chip ${rWho.includes(p.id) ? "dl-chip-indigo" : "dl-chip-grey"} cursor-pointer`} onClick={() => setRWho((w) => (w.includes(p.id) ? w.filter((x) => x !== p.id) : [...w, p.id]))}>
                  {rWho.includes(p.id) ? `${rWho.indexOf(p.id) + 1}. ` : ""}
                  {p.name}
                </button>
              ))}
              <button className="dl-btn dl-btn-primary dl-btn-sm ml-auto" disabled={!rJob.trim() || rWho.length === 0}>
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>
          </form>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHead icon={Check} tone="green" title="Chores" sub={`${choresLeft} left`} />
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = cText.trim(); if (t) { set((f) => ({ ...f, chores: [{ id: uid(), text: t, who: cWho, done: false }, ...f.chores] })); setCText(""); } }}>
            <input className="dl-input h-10 min-w-0 flex-1" placeholder="New chore" aria-label="New chore" value={cText} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCText(e.target.value)} />
            <Select aria-label="Chore for" value={cWho} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setCWho(e.target.value)} className="w-[110px]">
              {s.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <button className="dl-btn dl-btn-primary h-10" disabled={!cText.trim()}>
              <Plus className="h-4 w-4" />
            </button>
          </form>
          <div className="mt-3 space-y-1.5">
            {s.chores.length === 0 && <EmptyState icon={Check} title="Nothing to do" hint="Add a chore, or spin the wheel and assign the result." />}
            <AnimatePresence initial={false}>
              {s.chores.map((c) => (
                <motion.div key={c.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-xl bg-[var(--dl-surface-2)] px-3 py-2">
                  <button type="button" className="dl-check" data-on={c.done} aria-label={`Mark ${c.text} ${c.done ? "not done" : "done"}`} onClick={() => toggleChore(c.id)}>
                    {c.done && <Check className="h-3 w-3" />}
                  </button>
                  <span className={`min-w-0 flex-1 truncate text-[14px] ${c.done ? "line-through opacity-50" : ""}`}>{c.text}</span>
                  <span className="text-[12px] text-[var(--dl-ink-3)]">{person(c.who)?.name ?? ""}</span>
                  <button type="button" className="rounded-lg p-1 text-[var(--dl-ink-3)]" aria-label={`Delete ${c.text}`} onClick={() => set((f) => ({ ...f, chores: f.chores.filter((x) => x.id !== c.id) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </Panel>

        <Panel>
          <PanelHead
            icon={Check}
            tone="sky"
            title="Groceries"
            sub="Shared shopping list"
            right={
              s.groceries.some((g) => g.done) ? (
                <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => set((f) => ({ ...f, groceries: f.groceries.filter((g) => !g.done) }))}>
                  Clear ticked
                </button>
              ) : undefined
            }
          />
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = gText.trim(); if (t) { set((f) => ({ ...f, groceries: [...f.groceries, { id: uid(), text: t, who: first, done: false }] })); setGText(""); } }}>
            <input className="dl-input h-10 min-w-0 flex-1" placeholder="Teff, berbere, eggs…" aria-label="New grocery" value={gText} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setGText(e.target.value)} />
            <button className="dl-btn dl-btn-primary h-10" disabled={!gText.trim()}>
              <Plus className="h-4 w-4" />
            </button>
          </form>
          <div className="mt-3 space-y-1.5">
            {s.groceries.length === 0 && <EmptyState icon={Check} title="List is empty" hint="Meals planned on the Health page add their ingredients here." />}
            {s.groceries.map((g) => (
              <div key={g.id} className="flex items-center gap-3 rounded-xl bg-[var(--dl-surface-2)] px-3 py-2">
                <button type="button" className="dl-check" data-on={g.done} aria-label={`Tick ${g.text}`} onClick={() => set((f) => ({ ...f, groceries: f.groceries.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)) }))}>
                  {g.done && <Check className="h-3 w-3" />}
                </button>
                <span className={`min-w-0 flex-1 truncate text-[14px] ${g.done ? "line-through opacity-50" : ""}`}>{g.text}</span>
                {g.from === "meals" && <span className="dl-chip dl-chip-mint">meal plan</span>}
                <button type="button" className="rounded-lg p-1 text-[var(--dl-ink-3)]" aria-label={`Delete ${g.text}`} onClick={() => set((f) => ({ ...f, groceries: f.groceries.filter((x) => x.id !== g.id) }))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {s.groceries.some((g) => g.from === "meals") && <p className="pt-1 text-[12px] text-[var(--dl-ink-3)]">Items marked “meal plan” come from the Health page and come back while a planned meal still uses them.</p>}
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHead icon={Phone} tone="coral" title="Keep in touch" sub="Friends and family to call" />
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const name = fName.trim(); if (name) { set((f) => ({ ...f, friends: [...f.friends, { id: uid(), name, last: 0, every: num(fEvery, 14), tone: TONES[f.friends.length % TONES.length] }] })); setFName(""); } }}>
            <input className="dl-input h-10 min-w-0 flex-1" placeholder="Who?" aria-label="Friend name" value={fName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFName(e.target.value)} />
            <input className="dl-input h-10 w-[70px]" type="number" min={1} aria-label="Call every N days" value={fEvery} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFEvery(e.target.value)} />
            <button className="dl-btn dl-btn-primary h-10" disabled={!fName.trim()}>
              <Plus className="h-4 w-4" />
            </button>
          </form>
          <p className="mt-1 text-[12px] text-[var(--dl-ink-3)]">Call every N days</p>
          <div className="mt-3 space-y-2">
            {s.friends.length === 0 && <EmptyState icon={Phone} title="No one here yet" hint="Add someone and get a nudge when it's been too long." />}
            {s.friends.map((f) => {
              const late = f.last >= f.every;
              return (
                <div key={f.id} className="flex items-center gap-3 rounded-2xl p-3" style={{ background: late ? TONE.coral.soft : "var(--dl-surface-2)" }}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full font-semibold text-white" style={{ background: TONE[f.tone].bg }}>
                    {f.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{f.name}</p>
                    <p className="text-[12px] text-[var(--dl-ink-2)]">
                      {f.last === 0 ? "Called today" : `${f.last} days since you spoke`} · every {f.every}
                    </p>
                  </div>
                  <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" onClick={() => set((x) => ({ ...x, friends: x.friends.map((y) => (y.id === f.id ? { ...y, last: 0 } : y)) }))}>
                    Called
                  </button>
                  <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Delete ${f.name}`} onClick={() => set((x) => ({ ...x, friends: x.friends.filter((y) => y.id !== f.id) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel>
          <PanelHead icon={Flower2} tone="green" title="Plants" sub="Water on time" />
          <form className="grid gap-2 sm:grid-cols-[1fr_120px_70px_auto]" onSubmit={(e) => { e.preventDefault(); const name = plName.trim(); if (name) { set((f) => ({ ...f, plants: [...f.plants, { id: uid(), name, kind: plKind, every: num(plEvery, 7), since: 0 }] })); setPlName(""); } }}>
            <input className="dl-input h-10" placeholder="Plant name" aria-label="Plant name" value={plName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPlName(e.target.value)} />
            <Select aria-label="Plant kind" value={plKind} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setPlKind(e.target.value as Plant["kind"])}>
              {PLANT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </Select>
            <input className="dl-input h-10" type="number" min={1} aria-label="Water every N days" value={plEvery} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPlEvery(e.target.value)} />
            <button className="dl-btn dl-btn-primary h-10" disabled={!plName.trim()}>
              <Plus className="h-4 w-4" />
            </button>
          </form>
          <p className="mt-1 text-[12px] text-[var(--dl-ink-3)]">Water every N days</p>
          <div className="mt-3 space-y-2">
            {s.plants.length === 0 && <EmptyState icon={Flower2} title="No plants yet" hint="Add one and it will tell you when it's thirsty." />}
            {s.plants.map((p) => {
              const dry = p.since >= p.every;
              return (
                <div key={p.id} className="flex items-center gap-3 rounded-2xl p-3" style={{ background: dry ? TONE.sky.soft : "var(--dl-surface-2)" }}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ background: TONE.green.bg }}>
                    <Flower2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{p.name}</p>
                    <p className="text-[12px] text-[var(--dl-ink-2)]">
                      {p.kind} · {dry ? "thirsty!" : `${Math.max(0, p.every - p.since)} days to go`} · last watered {p.since === 0 ? "today" : `${p.since}d ago`}
                    </p>
                  </div>
                  <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" onClick={() => set((f) => ({ ...f, plants: f.plants.map((x) => (x.id === p.id ? { ...x, since: 0 } : x)) }))}>
                    Watered
                  </button>
                  <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Delete ${p.name}`} onClick={() => set((f) => ({ ...f, plants: f.plants.filter((x) => x.id !== p.id) }))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}
