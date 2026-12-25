"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUp, BookOpen, Check, Flame, Minus, Plus, RotateCcw, Sparkles, Star, Target, Trash2, X } from "lucide-react";
import type { View } from "../Planner";
import { burst, cheer, CountUp } from "../motion";
import { TONE, uid, type Tone } from "../store";
import { EmptyState, Eyebrow, Meter, Metric, PageHeader, Panel, PanelHead } from "../ui";
import { ethFull, ethShort, toEth, weekdayMonFirst } from "../ethiopian";
import {
  bookById,
  booksRead,
  finishCurrent,
  hasCover,
  libraryStore,
  patchBook,
  readPages,
  setPage,
  startReading,
  type Book,
  type Motif,
} from "../data/library";

const TONES = Object.keys(TONE) as Tone[];
const MOTIFS: Motif[] = ["lantern", "wave", "sun", "leaf", "moon", "mountain", "bird", "bread"];
const LANGS = ["Amharic", "Afaan Oromo", "Tigrinya", "English"];

const monIdx = (d: Date) => (d.getDay() + 6) % 7;
const daysAgo = (from: Date, n: number) => new Date(from.getFullYear(), from.getMonth(), from.getDate() - n);
const num = (v: string) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** A book spine: tone gradient, title running up the side. */
function Spine({ b, scale = 1 }: { b: Book; scale?: number }) {
  const height = (68 + b.h * 52) * scale;
  const width = Math.max(24, Math.min(44, b.w)) * scale;
  return (
    <div
      title={`${b.title}${b.author ? ` · ${b.author}` : ""}`}
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-[5px] text-white"
      style={{ height, width, background: TONE[b.tone].bg, boxShadow: "inset -2px 0 0 rgba(0,0,0,0.12)" }}
    >
      <span className="truncate px-1 text-[10px] font-semibold tracking-wide" style={{ writingMode: "vertical-rl", maxHeight: height - 8 }}>
        {b.title}
      </span>
    </div>
  );
}

function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="group" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(value === n ? 0 : n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} className="p-0.5">
          <Star className="h-4 w-4" style={{ color: n <= value ? "#f5a700" : "var(--dl-ink-3)", fill: n <= value ? "#f5a700" : "none" }} />
        </button>
      ))}
    </span>
  );
}

function ToneDots({ value, onChange }: { value: Tone; onChange: (t: Tone) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Colour">
      {TONES.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          aria-label={t}
          aria-pressed={value === t}
          className="h-6 w-6 rounded-full transition-transform"
          style={{ background: TONE[t].bg, outline: value === t ? "2px solid var(--dl-ink)" : "none", outlineOffset: 2, transform: value === t ? "scale(1.08)" : "none" }}
        />
      ))}
    </div>
  );
}

export default function LibraryPage({ now, go }: { now: Date; go: (v: View) => void }) {
  void go;
  const s = libraryStore.use() ?? libraryStore.get();
  const current = bookById(s, s.currentId);
  const queued = s.queue.map((id) => bookById(s, id)).filter((b): b is Book => !!b);
  const finished = s.books.filter((b) => b.status === "read");

  // ── numbers ──
  const read = booksRead(s);
  const pagesToday = s.pagesLog[s.pagesLog.length - 1] ?? 0;
  const pace = Math.round(s.pagesLog.reduce((a, b) => a + b, 0) / Math.max(1, s.pagesLog.length));
  let streak = 0;
  for (let i = s.heat.length - 1; i >= 0; i--) {
    if ((s.heat[i] ?? 0) > 0) streak++;
    else if (i === s.heat.length - 1) continue; // today may still be to come
    else break;
  }
  const ethYear = toEth(now).y;

  // ── add-book form ──
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [pages, setPages] = useState("");
  const [tone, setTone] = useState<Tone>("violet");
  // ── reading controls ──
  const [custom, setCustom] = useState("");
  const [atPage, setAtPage] = useState("");
  // ── language ──
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [hint, setHint] = useState("");
  const [flipped, setFlipped] = useState(false);

  const addBook = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    const total = num(pages);
    if (!t || !total) return;
    const id = uid();
    const book: Book = {
      id,
      title: t,
      author: author.trim(),
      pages: total,
      page: 0,
      status: "want",
      tone,
      motif: MOTIFS[Math.floor(Math.random() * MOTIFS.length)],
      rating: 0,
      notes: "",
      h: 0.35 + Math.random() * 0.65,
      w: 24 + Math.round(Math.random() * 16),
    };
    libraryStore.update((x) =>
      x.currentId ? { ...x, books: [...x.books, book], queue: [...x.queue, id] } : { ...x, books: [...x.books, { ...book, status: "reading" }], currentId: id },
    );
    setTitle("");
    setAuthor("");
    setPages("");
  };

  const removeBook = (id: string) =>
    libraryStore.update((x) => {
      const books = x.books.filter((b) => b.id !== id);
      let queue = x.queue.filter((q) => q !== id);
      let currentId = x.currentId;
      if (currentId === id) {
        currentId = queue[0] ?? null;
        queue = queue.slice(1);
      }
      return { ...x, books: books.map((b) => (b.id === currentId ? { ...b, status: "reading" } : b)), queue, currentId };
    });

  const move = (id: string, dir: -1 | 1) =>
    libraryStore.update((x) => {
      const i = x.queue.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= x.queue.length) return x;
      const queue = [...x.queue];
      [queue[i], queue[j]] = [queue[j], queue[i]];
      return { ...x, queue };
    });

  const log = (n: number, e?: React.MouseEvent) => {
    if (n <= 0) return;
    readPages(n);
    if (e) burst(e.clientX, e.clientY, { count: 8 });
  };

  const finish = (e: React.MouseEvent) => {
    burst(e.clientX, e.clientY, { count: 22, word: cheer() });
    finishCurrent();
  };

  // ── charts ──
  const maxPages = Math.max(1, ...s.pagesLog);
  const first = daysAgo(now, s.heat.length - 1);
  const pad = monIdx(first);
  const maxHeat = Math.max(1, ...s.heat);
  const cells: (number | null)[] = [...Array.from({ length: pad }, () => null), ...s.heat];
  const heatTone = (v: number) => (v <= 0 ? "var(--dl-track)" : `color-mix(in srgb, #7c5cff ${Math.round(28 + (v / maxHeat) * 72)}%, transparent)`);

  // ── learning ──
  const L = s.learn;
  const todayIdx = monIdx(now);
  const card = L.cards.length ? L.cards[((L.idx % L.cards.length) + L.cards.length) % L.cards.length] : null;
  const setLearn = (patch: Partial<typeof L>) => libraryStore.update((x) => ({ ...x, learn: { ...x.learn, ...patch } }));
  const practise = (on: boolean) =>
    libraryStore.update((x) => {
      const week = [...x.learn.week];
      week[todayIdx] = on;
      if (on === x.learn.doneToday) return x;
      return { ...x, learn: { ...x.learn, doneToday: on, week, streak: Math.max(0, x.learn.streak + (on ? 1 : -1)) } };
    });
  const rate = (gotIt: boolean) => {
    if (!card) return;
    libraryStore.update((x) => {
      const week = [...x.learn.week];
      week[todayIdx] = true;
      return {
        ...x,
        learn: {
          ...x.learn,
          xp: x.learn.xp + (gotIt ? 10 : 2),
          lesson: x.learn.lesson + (gotIt ? 1 : 0),
          idx: (x.learn.idx + 1) % Math.max(1, x.learn.cards.length),
          week,
          streak: x.learn.doneToday ? x.learn.streak : x.learn.streak + 1,
          doneToday: true,
        },
      };
    });
    setFlipped(false);
  };
  const addCard = (e: React.FormEvent) => {
    e.preventDefault();
    const q = front.trim();
    const a = back.trim();
    if (!q || !a) return;
    libraryStore.update((x) => ({ ...x, learn: { ...x.learn, cards: [...x.learn.cards, { q, a, hint: hint.trim() }] } }));
    setFront("");
    setBack("");
    setHint("");
  };
  const delCard = (i: number) =>
    libraryStore.update((x) => {
      const cards = x.learn.cards.filter((_, k) => k !== i);
      return { ...x, learn: { ...x.learn, cards, idx: cards.length ? Math.min(x.learn.idx, cards.length - 1) : 0 } };
    });

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title="Library" am="ንባብ" sub={`${read} of ${s.goal} books · Ethiopian year ${ethYear}`} />

      {/* ── numbers ── */}
      <Panel>
        <PanelHead
          icon={Target}
          tone="violet"
          title="Your reading year"
          sub="A little every day adds up."
          right={
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--dl-surface-2)] p-1 text-[13px]">
              <button type="button" aria-label="Fewer books" className="dl-btn dl-btn-ghost dl-btn-sm !h-7 !w-7 !p-0" onClick={() => libraryStore.update((x) => ({ ...x, goal: Math.max(1, x.goal - 1) }))}>
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[4.5rem] text-center font-semibold tabular-nums">{s.goal} books</span>
              <button type="button" aria-label="More books" className="dl-btn dl-btn-ghost dl-btn-sm !h-7 !w-7 !p-0" onClick={() => libraryStore.update((x) => ({ ...x, goal: Math.min(365, x.goal + 1) }))}>
                <Plus className="h-3.5 w-3.5" />
              </button>
            </span>
          }
        />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric label="Books read" value={<CountUp value={read} />} sub={`goal ${s.goal}`} tone="violet" pct={read / Math.max(1, s.goal)} />
          <Metric label="Pages today" value={<CountUp value={pagesToday} />} sub={current ? current.title : "No book yet"} tone="green" />
          <Metric label="Pages a day" value={<CountUp value={pace} />} sub="14-day average" tone="sky" />
          <Metric label="Reading streak" value={<CountUp value={streak} />} sub={streak === 1 ? "day" : "days"} tone="sun" />
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ── currently reading ── */}
        <Panel>
          <PanelHead icon={BookOpen} tone="violet" title="Reading now" sub={current ? current.author || "Keep the page turning" : "Nothing open yet"} />
          {current ? (
            <div className="flex flex-1 flex-col gap-4">
              <div className="flex gap-4">
                {hasCover(current.id) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/covers/${current.id}.webp`} alt="" className="h-[132px] w-[92px] shrink-0 rounded-xl object-cover" draggable={false} />
                ) : (
                  <div
                    className="flex h-[132px] w-[92px] shrink-0 flex-col items-center justify-between rounded-xl p-2.5 text-white"
                    style={{ background: TONE[current.tone].bg, boxShadow: "0 14px 28px -16px rgba(14,21,48,0.55)" }}
                  >
                    <BookOpen className="h-5 w-5 opacity-80" />
                    <p className="dl-display line-clamp-4 text-center text-[15px] leading-tight">{current.title}</p>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="dl-display text-[24px] leading-tight text-[var(--dl-ink)]">{current.title}</h4>
                  {current.author && <p className="text-[13px] text-[var(--dl-ink-2)]">{current.author}</p>}
                  <p className="mt-3 text-[13px] tabular-nums text-[var(--dl-ink-2)]">
                    Page <b className="text-[var(--dl-ink)]">{current.page}</b> of {current.pages} · {Math.round((current.page / Math.max(1, current.pages)) * 100)}%
                  </p>
                  <Meter pct={current.page / Math.max(1, current.pages)} tone={current.tone} className="mt-1.5" height={8} />
                  <div className="mt-2">
                    <Stars value={current.rating} onChange={(n) => patchBook(current.id, { rating: n })} />
                  </div>
                </div>
              </div>

              <div>
                <Eyebrow>Log pages</Eyebrow>
                <div className="flex flex-wrap items-center gap-2">
                  {[10, 20, 50].map((n) => (
                    <button key={n} type="button" className="dl-btn dl-btn-sm" onClick={(e) => log(n, e)}>
                      +{n}
                    </button>
                  ))}
                  <form
                    className="flex items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      log(num(custom));
                      setCustom("");
                    }}
                  >
                    <input className="dl-input h-9 w-20" inputMode="numeric" placeholder="pages" aria-label="Pages to log" value={custom} onChange={(e) => setCustom(e.target.value)} />
                    <button className="dl-btn dl-btn-sm" disabled={!num(custom)}>
                      Log
                    </button>
                  </form>
                  <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" aria-label="Undo 10 pages" onClick={() => readPages(-10)}>
                    <RotateCcw className="h-3.5 w-3.5" /> −10
                  </button>
                </div>
              </div>

              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = Math.round(Number(atPage));
                  if (atPage.trim() !== "" && Number.isFinite(n) && n >= 0) setPage(Math.min(current.pages, n));
                  setAtPage("");
                }}
              >
                <label className="text-[13px] text-[var(--dl-ink-2)]" htmlFor="lib-at">
                  I'm on page
                </label>
                <input id="lib-at" className="dl-input h-9 w-24" inputMode="numeric" placeholder={String(current.page)} value={atPage} onChange={(e) => setAtPage(e.target.value)} />
                <button className="dl-btn dl-btn-sm" disabled={atPage.trim() === ""}>
                  Set
                </button>
                <span className="flex-1" />
                <button type="button" className="dl-btn dl-btn-primary dl-btn-sm" onClick={finish}>
                  <Check className="h-3.5 w-3.5" /> Finished
                </button>
              </form>

              <textarea
                className="dl-input min-h-[64px] w-full resize-y py-2"
                placeholder="Notes or a line you loved…"
                aria-label="Notes"
                value={current.notes}
                onChange={(e) => patchBook(current.id, { notes: e.target.value })}
              />
            </div>
          ) : (
            <EmptyState icon={BookOpen} title="Pick your next book" hint="Add a book on the right. The first one you add becomes the one you're reading." />
          )}
        </Panel>

        {/* ── add + queue ── */}
        <div className="grid gap-5">
          <Panel>
            <PanelHead icon={Plus} tone="blue" title="Add a book" sub="It joins the pile, or opens if you're between books." />
            <form onSubmit={addBook} className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_1fr_6rem]">
                <input className="dl-input h-10" placeholder="Title" aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
                <input className="dl-input h-10" placeholder="Author" aria-label="Author" value={author} onChange={(e) => setAuthor(e.target.value)} />
                <input className="dl-input h-10" inputMode="numeric" placeholder="Pages" aria-label="Total pages" value={pages} onChange={(e) => setPages(e.target.value)} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ToneDots value={tone} onChange={setTone} />
                <button className="dl-btn dl-btn-primary" disabled={!title.trim() || !num(pages)}>
                  <Plus className="h-4 w-4" /> Add book
                </button>
              </div>
            </form>
          </Panel>

          <Panel>
            <PanelHead icon={ArrowRight} tone="sky" title="Up next" sub={queued.length ? `${queued.length} in the pile` : "The pile is empty"} />
            {queued.length === 0 ? (
              <EmptyState icon={BookOpen} title="No books waiting" hint="Books you add while reading another one wait here." />
            ) : (
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {queued.map((b, i) => (
                    <motion.li key={b.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="flex items-center gap-3 rounded-2xl bg-[var(--dl-surface-2)] p-2.5">
                      <Spine b={b} scale={0.6} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold">{b.title}</p>
                        <p className="truncate text-[12px] text-[var(--dl-ink-3)]">
                          {b.author ? `${b.author} · ` : ""}
                          {b.pages} pages
                        </p>
                      </div>
                      <button type="button" className="dl-btn dl-btn-sm" onClick={() => startReading(b.id)}>
                        Start
                      </button>
                      <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label="Move up" disabled={i === 0} onClick={() => move(b.id, -1)}>
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Remove ${b.title}`} onClick={() => removeBook(b.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </Panel>
        </div>
      </div>

      {/* ── charts ── */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHead icon={Sparkles} tone="green" title="Pages, last 14 days" sub={`${s.pagesLog.reduce((a, b) => a + b, 0)} pages in two weeks`} />
          <div className="mt-auto flex h-[150px] items-end gap-1.5" role="img" aria-label="Pages read each day for the last 14 days">
            {s.pagesLog.map((v, i) => {
              const d = daysAgo(now, s.pagesLog.length - 1 - i);
              const isToday = i === s.pagesLog.length - 1;
              return (
                <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${ethFull(d)} · ${v} pages`}>
                  <span className="text-[10px] tabular-nums text-[var(--dl-ink-3)]">{v > 0 ? v : ""}</span>
                  <div className="w-full rounded-t-md" style={{ height: `${Math.max(v > 0 ? 6 : 3, (v / maxPages) * 100)}%`, maxHeight: "78%", background: isToday ? TONE.violet.ink : v > 0 ? TONE.green.ink : "var(--dl-track)", opacity: isToday || v > 0 ? 1 : 0.7 }} />
                  <span className={`text-[10.5px] ${isToday ? "font-bold text-[var(--dl-ink)]" : "text-[var(--dl-ink-3)]"}`}>{weekdayMonFirst(monIdx(d), true).charAt(0)}</span>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel>
          <PanelHead icon={Flame} tone="sun" title="Twelve weeks" sub="Each square is a day; darker means more pages" />
          <div className="mt-auto flex items-start gap-2">
            <div className="grid shrink-0 grid-rows-7 gap-[3px] pt-px text-[9.5px] leading-none text-[var(--dl-ink-3)]">
              {Array.from({ length: 7 }, (_, r) => (
                <span key={r} className="flex h-[14px] items-center sm:h-4">
                  {weekdayMonFirst(r, true).charAt(0)}
                </span>
              ))}
            </div>
            <div className="grid min-w-0 flex-1 grid-flow-col grid-rows-7 gap-[3px]" role="img" aria-label="Pages read each day for the last twelve weeks">
              {cells.map((v, i) => {
                if (v === null) return <span key={i} className="aspect-square" />;
                const d = daysAgo(now, s.heat.length - 1 - (i - pad));
                return <span key={i} className="aspect-square rounded-[4px]" title={`${ethShort(d)} · ${v} pages`} style={{ background: heatTone(v), outline: i === cells.length - 1 ? "1.5px solid var(--dl-ink)" : "none", outlineOffset: 1 }} />;
              })}
            </div>
          </div>
        </Panel>
      </div>

      {/* ── finished shelf ── */}
      <Panel>
        <PanelHead icon={Check} tone="green" title="Finished" sub={finished.length ? `${finished.length} on the shelf` : "Your shelf fills as you finish books"} />
        {finished.length === 0 ? (
          <EmptyState icon={BookOpen} title="Nothing finished yet" hint="Tap “Finished” on the book you're reading and it lands here." />
        ) : (
          <>
            <div className="mb-4 flex items-end gap-1.5 overflow-x-auto rounded-2xl bg-[var(--dl-surface-2)] px-4 pt-4 pb-0">
              {finished.map((b) => (
                <Spine key={b.id} b={b} />
              ))}
              <div className="mt-0 h-1.5 w-full min-w-4 self-end" />
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {finished.map((b) => (
                <li key={b.id} className="flex items-center gap-3 rounded-2xl bg-[var(--dl-surface-2)] p-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{b.title}</p>
                    <p className="truncate text-[12px] text-[var(--dl-ink-3)]">
                      {b.author ? `${b.author} · ` : ""}
                      {b.finished ? `finished ${b.finished}` : "finished"}
                    </p>
                    <Stars value={b.rating} onChange={(n) => patchBook(b.id, { rating: n })} />
                  </div>
                  <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm !px-2" aria-label={`Delete ${b.title}`} onClick={() => removeBook(b.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      {/* ── language ── */}
      <Panel>
        <PanelHead
          icon={Sparkles}
          tone="pink"
          title={L.name || "Language"}
          sub={`${L.cards.length} card${L.cards.length === 1 ? "" : "s"} · ${L.xp} xp · streak ${L.streak}`}
          right={
            <button type="button" className={`dl-btn dl-btn-sm ${L.doneToday ? "dl-btn-primary" : ""}`} aria-pressed={L.doneToday} onClick={() => practise(!L.doneToday)}>
              <Check className="h-3.5 w-3.5" /> {L.doneToday ? "Practised today" : "Mark practised"}
            </button>
          }
        />
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <Eyebrow>Language you're learning</Eyebrow>
              <input className="dl-input h-10 w-full" aria-label="Language name" value={L.name} onChange={(e) => setLearn({ name: e.target.value })} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {LANGS.map((n) => (
                  <button key={n} type="button" className={`dl-chip ${L.name === n ? "dl-chip-indigo" : "dl-chip-grey"}`} onClick={() => setLearn({ name: n })}>
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Eyebrow>This week</Eyebrow>
              <div className="flex gap-2">
                {L.week.map((on, i) => (
                  <span key={i} className="flex flex-col items-center gap-1 text-[11px] text-[var(--dl-ink-3)]">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full text-white" style={{ background: on ? TONE.pink.ink : "var(--dl-track)", outline: i === todayIdx ? "2px solid var(--dl-ink)" : "none", outlineOffset: 2 }}>
                      {on && <Check className="h-4 w-4" strokeWidth={3} />}
                    </span>
                    {weekdayMonFirst(i, true).charAt(0)}
                  </span>
                ))}
              </div>
            </div>

            <form onSubmit={addCard} className="space-y-2">
              <Eyebrow>Add a flashcard</Eyebrow>
              <div className="grid gap-2 sm:grid-cols-2">
                <input className="dl-input h-10" placeholder="Front (word or question)" aria-label="Front of card" value={front} onChange={(e) => setFront(e.target.value)} />
                <input className="dl-input h-10" placeholder="Back (answer)" aria-label="Back of card" value={back} onChange={(e) => setBack(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <input className="dl-input h-10 min-w-0 flex-1" placeholder="Hint (optional)" aria-label="Hint" value={hint} onChange={(e) => setHint(e.target.value)} />
                <button className="dl-btn dl-btn-primary" disabled={!front.trim() || !back.trim()}>
                  <Plus className="h-4 w-4" /> Add
                </button>
              </div>
            </form>
          </div>

          <div className="space-y-3">
            {card ? (
              <>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  aria-label={flipped ? "Show the front" : "Show the answer"}
                  className="flex min-h-[170px] w-full flex-col items-center justify-center gap-2 rounded-3xl p-5 text-center text-white transition-transform active:scale-[0.99]"
                  style={{ background: flipped ? TONE.green.bg : TONE.pink.bg }}
                >
                  <span className="text-[11px] font-semibold tracking-[0.14em] uppercase opacity-80">{flipped ? "Answer" : "Tap to flip"}</span>
                  <span className="dl-display text-[30px] leading-tight break-words">{flipped ? card.a : card.q}</span>
                  {!flipped && card.hint && <span className="text-[13px] opacity-85">Hint: {card.hint}</span>}
                </button>
                <div className="flex gap-2">
                  <button type="button" className="dl-btn flex-1" onClick={() => rate(false)}>
                    <X className="h-4 w-4" /> Again
                  </button>
                  <button type="button" className="dl-btn dl-btn-primary flex-1" onClick={() => rate(true)}>
                    <Check className="h-4 w-4" /> Got it
                  </button>
                </div>
                <p className="text-center text-[12px] text-[var(--dl-ink-3)]">
                  Card {(L.idx % L.cards.length) + 1} of {L.cards.length}
                </p>
              </>
            ) : (
              <EmptyState icon={Sparkles} title="Make your first flashcard" hint={`Add a word or phrase in ${L.name || "your language"} on the left. Flip, review, and it counts toward your streak.`} />
            )}

            {L.cards.length > 0 && (
              <ul className="max-h-[170px] space-y-1.5 overflow-y-auto pr-1">
                {L.cards.map((c, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-xl bg-[var(--dl-surface-2)] px-3 py-1.5 text-[13px]">
                    <span className="min-w-0 flex-1 truncate">
                      <b>{c.q}</b> <span className="text-[var(--dl-ink-3)]">→ {c.a}</span>
                    </span>
                    <button type="button" className="p-1 text-[var(--dl-ink-3)]" aria-label={`Delete card ${c.q}`} onClick={() => delCard(i)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
