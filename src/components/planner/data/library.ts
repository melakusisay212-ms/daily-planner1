"use client";

import { registerStore } from "../kv";
import type { Tone } from "../store";
import { ethShort } from "../ethiopian";

/**
 * The Library: your shelf, the book you're reading, what's next, and a
 * language you're learning. Starts empty; every book is one you add.
 *
 * Real covers: drop /public/covers/<id>.webp and add the id to COVER_FILES.
 */
export const COVER_FILES: string[] = [];

export type BookStatus = "read" | "reading" | "want";
export type Motif = "lantern" | "wave" | "sun" | "leaf" | "moon" | "mountain" | "bird" | "bread";

export interface Book {
  id: string;
  title: string;
  author: string;
  pages: number;
  page: number;
  status: BookStatus;
  tone: Tone;
  motif: Motif;
  rating: number; // 0..5
  notes: string;
  h: number; // spine height, 0..1
  w: number; // spine width in px
  finished?: string; // Ethiopian date, e.g. "ታኅሣሥ 11"
}

export interface Card {
  q: string;
  a: string;
  hint: string;
}

export interface LibraryState {
  books: Book[];
  currentId: string | null;
  queue: string[]; // "want" books, in reading order
  goal: number;
  readBefore: number; // books finished this year that aren't on the shelf
  pace: number; // pages a day, your average
  pagesLog: number[]; // last 14 days, oldest first; the last is today
  heat: number[]; // last 84 days of pages, oldest first
  learn: { name: string; flag: string; lesson: number; streak: number; week: boolean[]; doneToday: boolean; xp: number; idx: number; cards: Card[] };
}

export const SEED: LibraryState = {
  books: [],
  currentId: null,
  queue: [],
  goal: 12,
  readBefore: 0,
  pace: 20,
  pagesLog: Array.from({ length: 14 }, () => 0),
  heat: Array.from({ length: 84 }, () => 0),
  learn: { name: "Language", flag: "", lesson: 0, streak: 0, week: [false, false, false, false, false, false, false], doneToday: false, xp: 0, idx: 0, cards: [] },
};

export const libraryStore = registerStore<LibraryState>("planner_library_v2", SEED);

export const bookById = (s: LibraryState, id: string | null) => s.books.find((x) => x.id === id) ?? null;
export const booksRead = (s: LibraryState) => s.readBefore + s.books.filter((x) => x.status === "read").length;
export const hasCover = (id: string) => COVER_FILES.includes(id);

/** A compact view for the Today page. */
export function librarySummary(s: LibraryState) {
  const c = bookById(s, s.currentId);
  return {
    current: c ? { id: c.id, title: c.title, author: c.author, page: c.page, pages: c.pages, tone: c.tone } : null,
    booksRead: booksRead(s),
    booksGoal: s.goal,
  };
}

/** Log pages read today: moves the bookmark and feeds the charts. */
export function readPages(n: number) {
  libraryStore.update((s) => {
    const c = bookById(s, s.currentId);
    if (!c) return s;
    const to = Math.max(0, Math.min(c.pages, c.page + n));
    const delta = to - c.page;
    const pagesLog = [...s.pagesLog];
    pagesLog[pagesLog.length - 1] = Math.max(0, pagesLog[pagesLog.length - 1] + delta);
    const heat = [...s.heat];
    heat[heat.length - 1] = Math.max(0, heat[heat.length - 1] + delta);
    return { ...s, pagesLog, heat, books: s.books.map((x) => (x.id === c.id ? { ...x, page: to } : x)) };
  });
}

export function setPage(page: number) {
  const s = libraryStore.get();
  const c = bookById(s, s.currentId);
  if (c) readPages(page - c.page);
}

const today = () => ethShort(new Date());

/** Finish the current book; the next in the pile becomes current. */
export function finishCurrent() {
  libraryStore.update((s) => {
    const c = bookById(s, s.currentId);
    if (!c) return s;
    const [next, ...rest] = s.queue;
    return {
      ...s,
      currentId: next ?? null,
      queue: rest,
      books: s.books.map((x) =>
        x.id === c.id ? { ...x, status: "read", page: x.pages, finished: today(), rating: x.rating || 4 } : x.id === next ? { ...x, status: "reading" } : x,
      ),
    };
  });
}

/** Start a book from the pile; the current one goes back to the pile's top. */
export function startReading(id: string) {
  libraryStore.update((s) => {
    const prev = s.currentId;
    const queue = s.queue.filter((q) => q !== id);
    return {
      ...s,
      currentId: id,
      queue: prev ? [prev, ...queue] : queue,
      books: s.books.map((x) => (x.id === id ? { ...x, status: "reading" } : x.id === prev ? { ...x, status: "want" } : x)),
    };
  });
}

export function setStatus(id: string, status: BookStatus) {
  if (status === "reading") return startReading(id);
  libraryStore.update((s) => {
    const wasCurrent = s.currentId === id;
    let queue = s.queue.filter((q) => q !== id);
    if (status === "want") queue = [...queue, id];
    let currentId = s.currentId;
    let books = s.books.map((x) =>
      x.id === id ? { ...x, status, page: status === "read" ? x.pages : x.page, finished: status === "read" ? x.finished ?? today() : undefined } : x,
    );
    if (wasCurrent) {
      currentId = queue[0] ?? null;
      if (currentId) {
        queue = queue.slice(1);
        books = books.map((x) => (x.id === currentId ? { ...x, status: "reading" } : x));
      }
    }
    return { ...s, books, queue, currentId };
  });
}

export function patchBook(id: string, patch: Partial<Book>) {
  libraryStore.update((s) => ({ ...s, books: s.books.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
}
