"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Flame, NotebookPen, PenLine, Search, Smile, Sparkles, Timer, Trash2 } from "lucide-react";
import { useState } from "react";
import type { View } from "../Planner";
import { MOOD_COLOR, MOOD_SOFT, MOOD_WORDS, iso, journalStore, type Entry } from "../data/journal";
import { ethDay, ethLong, ethMonthYear, ethShort, ethWeekday, parseIso, toEth } from "../ethiopian";
import { burst, cheer } from "../motion";
import { getDay, uid, update as updateDay, useDay } from "../store";
import { EmptyState, EthDatePicker, Eyebrow, Metric, PageHeader, Panel, PanelHead, Select } from "../ui";

const PROMPTS = [
  "What made you smile today?",
  "Who helped you this week, and how could you thank them?",
  "What is one small thing you did well today?",
  "What are you looking forward to tomorrow?",
  "What did you learn today that you did not know this morning?",
  "What is weighing on you, and what is one step you can take?",
  "Describe a moment today you want to remember.",
  "What gave you energy today? What drained it?",
  "What are you proud of this week?",
  "What would make tomorrow a good day?",
];

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

export default function JournalPage({ now, go }: { now: Date; go: (v: View) => void }) {
  const j = journalStore.use() ?? journalStore.get();
  const day = useDay() ?? getDay();

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const key = iso(today);
  const todayIdx = (today.getDay() + 6) % 7;
  const prompt = PROMPTS[Math.floor(today.getTime() / 86_400_000) % PROMPTS.length];

  const [fTitle, setFTitle] = useState("");
  const [fText, setFText] = useState("");
  const [fMood, setFMood] = useState(0);
  const [fDate, setFDate] = useState(key);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<"" | "ok" | "no">("");

  // today's mood is kept by the day store; gratitude lines live in the journal
  const mood = day.mood ?? 0;
  const log = j.days[key];
  const grat = [...(log?.grat ?? []), "", "", ""].slice(0, 3);

  const setGrat = (i: number, value: string) =>
    journalStore.update((s) => {
      const cur = s.days[key];
      const lines = [...(cur?.grat ?? []), "", "", ""].slice(0, 3);
      lines[i] = value;
      return { ...s, days: { ...s.days, [key]: { mood: cur?.mood ?? day.mood ?? 0, grat: lines } } };
    });
  const setMood = (n: number, x: number, y: number) => {
    if (n >= 4) burst(x, y, { count: n === 5 ? 18 : 10 });
    updateDay((s) => ({ ...s, mood: n }));
  };

  const addEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const text = fText.trim();
    if (!text && !fTitle.trim()) return;
    const entry: Entry = { id: uid(), date: fDate, title: fTitle.trim(), text, mood: fMood, tags: [] };
    journalStore.update((s) => ({ ...s, entries: [entry, ...s.entries] }));
    setFTitle("");
    setFText("");
    setFMood(0);
    setFDate(key);
    setOpen(entry.id);
    cheer();
  };
  const removeEntry = (id: string) => {
    if (typeof window !== "undefined" && !window.confirm("Delete this entry?")) return;
    journalStore.update((s) => ({ ...s, entries: s.entries.filter((x) => x.id !== id) }));
  };

  // entries newest first, grouped by Ethiopian month
  const needle = q.trim().toLowerCase();
  const shown = j.entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !needle || e.title.toLowerCase().includes(needle) || e.text.toLowerCase().includes(needle))
    .sort((a, b) => (a.e.date < b.e.date ? 1 : a.e.date > b.e.date ? -1 : a.i - b.i))
    .map(({ e }) => e);
  const groups: { label: string; items: Entry[] }[] = [];
  for (const e of shown) {
    const t = toEth(parseIso(e.date));
    const label = ethMonthYear(t.y, t.m);
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.items.push(e);
    else groups.push({ label, items: [e] });
  }

  // insights
  const active = (k: string) => (j.days[k]?.grat ?? []).some((l) => l.trim()) || j.entries.some((e) => e.date === k);
  let streak = 0;
  {
    const d = new Date(today);
    if (!active(key)) d.setDate(d.getDate() - 1);
    while (active(iso(d))) {
      streak++;
      d.setDate(d.getDate() - 1);
    }
  }
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - 13 + i);
    const k = iso(d);
    return { d, k, m: i === 13 ? mood : j.days[k]?.mood ?? 0 };
  });
  const moods = last14.filter((x) => x.m > 0).map((x) => x.m);
  const avg = moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : 0;
  const totalWords = j.entries.reduce((n, e) => n + words(e.text), 0);
  const sessions = j.focusWeek.slice(0, todayIdx).reduce((a, b) => a + b, 0) + day.focus.done;
  const focusHours = Math.round(((sessions * day.focus.length) / 60) * 10) / 10;

  const exportAll = async () => {
    const text = [...j.entries]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .map((e) => `${ethLong(parseIso(e.date))}, ${toEth(parseIso(e.date)).y}${e.mood ? ` · ${MOOD_WORDS[e.mood - 1]}` : ""}\n${e.title ? `${e.title}\n` : ""}${e.text}`)
      .join("\n\n---\n\n");
    try {
      await navigator.clipboard.writeText(text || "No entries yet.");
      setCopied("ok");
    } catch {
      setCopied("no");
    }
    setTimeout(() => setCopied(""), 2400);
  };

  return (
    <div className="space-y-5 pb-6">
      <PageHeader
        title="Journal"
        am="ማስታወሻ"
        sub={streak > 0 ? `${streak}-day writing streak · ${j.entries.length} entries` : `${j.entries.length} entries · write a line today to start a streak`}
        right={
          <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={exportAll} disabled={j.entries.length === 0}>
            {copied === "ok" ? "Copied to clipboard" : copied === "no" ? "Copy not available here" : "Copy all entries"}
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ── today ────────────────────────────────────────────────── */}
        <Panel>
          <PanelHead icon={Smile} tone="pink" title="Today" sub={ethLong(today)} />
          <div className="grid grid-cols-5 gap-1 rounded-2xl bg-[var(--dl-surface-2)] p-1" role="radiogroup" aria-label="How are you today?">
            {MOOD_WORDS.map((w, i) => {
              const on = mood === i + 1;
              return (
                <motion.button
                  key={w}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  whileTap={{ scale: 0.94 }}
                  onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setMood(i + 1, r.left + r.width / 2, r.top);
                  }}
                  className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11.5px] font-medium"
                  style={{ background: on ? MOOD_SOFT[i] : "transparent", color: on ? "var(--dl-ink)" : "var(--dl-ink-3)", boxShadow: on ? `inset 0 0 0 1.5px ${MOOD_COLOR[i]}` : "none" }}
                >
                  <span className="flex items-end gap-[2px]" aria-hidden>
                    {[0, 1, 2, 3, 4].map((k) => (
                      <span key={k} className="w-[3px] rounded-full" style={{ height: 3 + k * 2, background: k <= i ? MOOD_COLOR[i] : "var(--dl-line-2)" }} />
                    ))}
                  </span>
                  {w}
                </motion.button>
              );
            })}
          </div>

          <Eyebrow className="mt-5">Three good things</Eyebrow>
          <div className="space-y-2">
            {grat.map((line, i) => (
              <input key={i} className="dl-input" placeholder={["Something that went well…", "Someone you are thankful for…", "A small joy…"][i]} value={line} maxLength={140} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setGrat(i, e.target.value)} aria-label={`Good thing ${i + 1}`} />
            ))}
          </div>
          <p className="mt-2 text-[12px] text-[var(--dl-ink-3)]">Saved as you type. Any line ticks your Journal habit on Today.</p>

          <div className="mt-5 rounded-2xl p-4" style={{ background: "var(--dl-soft-violet)" }}>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-[var(--dl-tone-violet)] uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Today&apos;s prompt
            </p>
            <p className="dl-display mt-1.5 text-[21px] leading-snug text-[var(--dl-ink)]">{prompt}</p>
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-sm mt-3"
              onClick={() => {
                setFTitle((t) => t || prompt);
                document.getElementById("journal-body")?.focus();
              }}
            >
              <PenLine className="h-3.5 w-3.5" /> Write about this
            </button>
          </div>
        </Panel>

        {/* ── new entry ────────────────────────────────────────────── */}
        <Panel>
          <PanelHead icon={NotebookPen} tone="violet" title="New entry" sub="Private, saved on this device" />
          <form onSubmit={addEntry} className="flex flex-1 flex-col gap-3">
            <input className="dl-input" placeholder="Title (optional)" value={fTitle} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFTitle(e.target.value)} aria-label="Entry title" />
            <textarea id="journal-body" className="dl-input min-h-[170px] flex-1" placeholder="Write freely…" value={fText} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFText(e.target.value)} aria-label="Entry text" />
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
              <div>
                <Eyebrow>Date</Eyebrow>
                <EthDatePicker value={fDate} onChange={setFDate} yearsBack={2} yearsAhead={0} />
              </div>
              <div>
                <Eyebrow>Mood</Eyebrow>
                <Select aria-label="Mood tag" value={fMood} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFMood(Number(e.target.value))}>
                  <option value={0}>No mood</option>
                  {MOOD_WORDS.map((w, i) => (
                    <option key={w} value={i + 1}>
                      {w}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-[var(--dl-ink-3)]">{words(fText)} words</span>
              <button type="submit" className="dl-btn dl-btn-primary" disabled={!fText.trim() && !fTitle.trim()}>
                Save entry
              </button>
            </div>
          </form>
        </Panel>
      </div>

      {/* ── insights ───────────────────────────────────────────────── */}
      <Panel>
        <PanelHead icon={Flame} tone="coral" title="Insights" sub={moods.length ? `Average mood ${MOOD_WORDS[Math.min(4, Math.max(0, Math.round(avg) - 1))].toLowerCase()} over the last 14 days` : "Pick a mood each day to see the pattern"} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Writing streak" value={`${streak}d`} sub="entry or good things" tone="coral" />
          <Metric label="Entries" value={j.entries.length} sub={`${totalWords.toLocaleString("en-US")} words`} tone="violet" />
          <Metric label="Focus this week" value={`${focusHours}h`} sub={`${sessions} session${sessions === 1 ? "" : "s"}`} tone="blue" />
          <Metric label="Mood days" value={`${moods.length}/14`} sub="logged in two weeks" tone="green" />
        </div>
        <Eyebrow className="mt-6">Mood, last 14 days</Eyebrow>
        <div className="grid grid-cols-14 gap-1 sm:gap-2" style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}>
          {last14.map(({ d, k, m }, i) => (
            <div key={k} className="flex flex-col items-center gap-1.5" title={`${ethLong(d)}${m ? ` · ${MOOD_WORDS[m - 1]}` : ""}`}>
              <div className="relative flex h-[92px] w-full items-end overflow-hidden rounded-lg bg-[var(--dl-surface-2)]">
                <motion.span className="w-full rounded-lg" style={{ background: m ? MOOD_COLOR[m - 1] : "transparent" }} initial={{ height: 0 }} animate={{ height: `${m ? (m / 5) * 100 : 0}%` }} transition={{ duration: 0.6, delay: i * 0.03 }} />
              </div>
              <span className={`text-[10.5px] font-semibold tabular-nums ${i === 13 ? "text-[var(--dl-primary)]" : "text-[var(--dl-ink-3)]"}`}>{ethDay(d)}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] text-[var(--dl-ink-3)]">Numbers are Ethiopian days of the month; hover a bar for the full date.</p>
      </Panel>

      {/* ── entries ────────────────────────────────────────────────── */}
      <Panel>
        <PanelHead
          icon={Timer}
          tone="sky"
          title="Entries"
          sub={needle ? `${shown.length} match${shown.length === 1 ? "" : "es"}` : "Newest first"}
          right={
            <label className="relative hidden sm:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--dl-ink-3)]" />
              <input className="dl-input w-[220px] pl-9" placeholder="Search entries" value={q} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)} aria-label="Search entries" />
            </label>
          }
        />
        <label className="relative mb-4 block sm:hidden">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--dl-ink-3)]" />
          <input className="dl-input pl-9" placeholder="Search entries" value={q} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)} aria-label="Search entries (mobile)" />
        </label>
        {groups.length === 0 ? (
          <EmptyState icon={NotebookPen} title={needle ? "No entries match" : "No entries yet"} hint={needle ? "Try another word." : "Write your first entry above. It will be filed under its Ethiopian month."} />
        ) : (
          <div className="space-y-6">
            {groups.map((g) => (
              <div key={g.label}>
                <Eyebrow>{g.label}</Eyebrow>
                <ul className="space-y-2">
                  <AnimatePresence initial={false}>
                    {g.items.map((e) => {
                      const d = parseIso(e.date);
                      const isOpen = open === e.id;
                      return (
                        <motion.li key={e.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl bg-[var(--dl-surface-2)]">
                          <div className="flex items-start gap-2 p-3.5">
                            <button type="button" className="flex min-w-0 flex-1 items-start gap-3 text-left" onClick={() => setOpen(isOpen ? null : e.id)} aria-expanded={isOpen}>
                              <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-[10px] leading-none font-semibold text-[var(--dl-ink-3)]" style={{ boxShadow: "inset 0 0 0 1px var(--dl-line)" }}>
                                <span className="dl-display text-[18px] text-[var(--dl-ink)]">{ethDay(d)}</span>
                                {ethWeekday(d, true)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-2">
                                  <span className="truncate text-[14.5px] font-semibold text-[var(--dl-ink)]">{e.title || ethLong(d)}</span>
                                  {e.mood > 0 && (
                                    <span className="dl-chip" style={{ background: MOOD_SOFT[e.mood - 1], color: MOOD_COLOR[e.mood - 1] }}>
                                      {MOOD_WORDS[e.mood - 1]}
                                    </span>
                                  )}
                                </span>
                                <span className="text-[12px] text-[var(--dl-ink-3)]">
                                  {ethShort(d)} · {words(e.text)} words
                                </span>
                                {!isOpen && e.text && <span className="mt-1 line-clamp-2 block text-[13.5px] text-[var(--dl-ink-2)]">{e.text}</span>}
                              </span>
                              <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[var(--dl-ink-3)] transition-transform" style={{ transform: isOpen ? "rotate(180deg)" : "none" }} />
                            </button>
                            <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => removeEntry(e.id)} aria-label={`Delete entry ${e.title || ethLong(d)}`}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {isOpen && e.text && <p className="px-4 pb-4 text-[14px] leading-relaxed whitespace-pre-wrap text-[var(--dl-ink)]">{e.text}</p>}
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <div className="text-center">
        <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => go("today")}>
          Back to Today
        </button>
      </div>
    </div>
  );
}
