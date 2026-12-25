"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Droplet, Flower2, Receipt, Sparkles, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { healthStore } from "./data/health";
import { familyStore } from "./data/family";
import { isPaid, daysUntil, moneyStore, CURRENCY } from "./data/money";
import { settingsStore } from "./data/settings";
import { fastingOn, holidaysOn } from "./ethiopian";

/**
 * Small pop-ups for things that are actually true right now: a glass of water
 * is due, a plant is thirsty, a bill is close, it's a holiday or a fasting day.
 * Nothing is invented: with nothing to say, nothing shows.
 */
type Ev = { Icon: LucideIcon; tone: string; title: string; body: string };

function build(): Ev[] {
  const out: Ev[] = [];
  const now = new Date();
  const min = now.getHours() * 60 + now.getMinutes();

  for (const h of holidaysOn(now)) out.push({ Icon: Sparkles, tone: "#7c5cff", title: h.name, body: h.en });
  if (settingsStore.get().fasting) {
    const f = fastingOn(now);
    if (f) out.push({ Icon: Sparkles, tone: "#d48a00", title: f.name, body: "Fasting day" });
  }

  const water = healthStore.get().water;
  if (water.glasses < water.goal && min >= 8 * 60 && min <= 20 * 60) {
    const since = water.last ? min - water.last : null;
    out.push({
      Icon: Droplet,
      tone: "#1d8fe1",
      title: "Time for a glass",
      body: since != null && since > 0 ? `Last one was ${since >= 60 ? `${Math.floor(since / 60)}h ${since % 60}m` : `${since}m`} ago` : `${water.glasses} of ${water.goal} glasses so far`,
    });
  }

  const thirsty = familyStore.get().plants.find((p) => p.since >= p.every);
  if (thirsty) out.push({ Icon: Flower2, tone: "#0e9f6e", title: `${thirsty.name} is thirsty`, body: "Water it today" });

  const bill = moneyStore
    .get()
    .bills.filter((b) => !isPaid(b, now))
    .map((b) => ({ b, d: daysUntil(b.day, now) }))
    .filter((x) => x.d <= 2)
    .sort((a, b) => a.d - b.d)[0];
  if (bill) out.push({ Icon: Receipt, tone: "#f5a700", title: `${bill.b.name} · ${CURRENCY}${bill.b.amount}`, body: bill.d <= 0 ? "Due today" : bill.d === 1 ? "Due tomorrow" : `Due in ${bill.d} days` });

  return out;
}

export default function LiveFeed() {
  const [e, setE] = useState<Ev | null>(null);
  useEffect(() => {
    let n = 0;
    let hide: ReturnType<typeof setTimeout>;
    const show = () => {
      const list = build();
      if (!list.length) return;
      setE(list[n % list.length]);
      n++;
      hide = setTimeout(() => setE(null), 5200);
    };
    const first = setTimeout(show, 4000);
    const loop = setInterval(show, 45_000);
    return () => {
      clearTimeout(first);
      clearTimeout(hide);
      clearInterval(loop);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-[148px] left-4 z-30 md:bottom-6 md:left-28" aria-live="polite">
      <AnimatePresence>
        {e && (
          <motion.div
            key={e.title}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="pointer-events-auto flex w-[290px] items-center gap-3 rounded-2xl bg-white/95 p-3 backdrop-blur-xl"
            style={{ boxShadow: "0 20px 50px -20px rgba(14,21,48,0.45)" }}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: e.tone }}>
              <e.Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold">
                {e.title} <span className="dl-live ml-auto" />
              </p>
              <p className="truncate text-[12px] text-[var(--dl-ink-2)]">{e.body}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
