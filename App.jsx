import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Check, X, Calendar as CalendarIcon, ChevronLeft, ChevronRight, ChevronDown, Loader2, Flame, Info, BookOpen } from "lucide-react";

// ---------- Checklist definition (mirrors PPE Trading Checklist Scoresheet) ----------
const SECTIONS = [
  {
    key: "physical", idx: "01", title: "Physical Well-being", max: 30,
    questions: [
      { id: "sleep", text: "Did I get 7–8 hours of sleep?", points: 5 },
      { id: "breakfast", text: "Did I eat a nutritious breakfast?", points: 5 },
      { id: "hydrated", text: "Am I hydrated (drunk enough water)?", points: 5 },
      { id: "exercise", text: "Did I exercise or stretch today?", points: 5 },
      { id: "energized", text: "Am I feeling energized and alert?", points: 10 },
    ],
  },
  {
    key: "mental", idx: "02", title: "Mental Clarity", max: 25,
    questions: [
      { id: "calm", text: "Am I feeling calm and focused?", points: 10 },
      { id: "meditate", text: "Did I meditate or practice mindfulness?", points: 5 },
      { id: "distractions", text: "Am I free from distractions (family, social media)?", points: 5 },
      { id: "plan", text: "Did I review my trading plan and goals?", points: 5 },
    ],
  },
  {
    key: "emotional", idx: "03", title: "Emotional State", max: 20,
    questions: [
      { id: "patient", text: "Am I feeling patient and disciplined?", points: 5 },
      { id: "emotions", text: "Am I managing my emotions (greed, fear)?", points: 5 },
      { id: "reflect", text: "Did I reflect on my previous trades?", points: 5 },
      { id: "confident", text: "Am I feeling confident in my trading abilities?", points: 5 },
    ],
  },
  {
    key: "readiness", idx: "04", title: "Trading Readiness", max: 25,
    questions: [
      { id: "analyze", text: "Did I analyze the markets and identify potential trades?", points: 10 },
      { id: "strategy", text: "Do I have a clear trading strategy for the day?", points: 5 },
      { id: "tools", text: "Are my trading platforms and tools functioning properly?", points: 5 },
      { id: "funds", text: "Do I have sufficient funds in my trading account?", points: 5 },
    ],
  },
];

const ALL_QUESTIONS = SECTIONS.flatMap((s) => s.questions.map((q) => ({ ...q, section: s.key })));

const REMINDERS = [
  "Risk no more than 1–2% of your account on any single trade.",
  "Set a daily loss limit — once it's hit, you're done for the day.",
  "Define your stop-loss before you enter, never after.",
  "Aim for a risk/reward of at least 1:2 so winners outweigh losers.",
  "Avoid revenge trading — one loss shouldn't dictate the next trade.",
  "Check the economic calendar for high-impact news before the open.",
];

const LIVERMORE = [
  { title: "Markets are never wrong; opinions often are", body: "Don't predict what the market will do — wait for market action to confirm your judgment." },
  { title: "Nothing new ever occurs", body: "Market cycles repeat themselves because they're rooted in permanent human nature." },
  { title: "Avoid hot tips", body: "Rely on your own homework rather than rumors or inside information." },
  { title: "Big movements take time", body: "The big money is made in the sitting, not the trading. Don't rush to take profits when the trend is in your favor." },
];

function band(score) {
  if (score >= 90) return { label: "Ready to trade", sub: "Physically, mentally, and emotionally prepared.", color: "#1FA971" };
  if (score >= 80) return { label: "Close — fine-tune first", sub: "Review your checklist and improve where you can.", color: "#6FAE4F" };
  if (score >= 70) return { label: "Caution", sub: "Consider sitting today out. Focus on well-being.", color: "#C2924A" };
  return { label: "Do not trade", sub: "Take a break and re-evaluate when prepared.", color: "#D1504F" };
}

function dateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function fromKey(k) {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function startOfWeek(d) {
  const r = new Date(d);
  const dow = r.getDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  r.setDate(r.getDate() + diff);
  r.setHours(0, 0, 0, 0);
  return r;
}
const DOW_SHORT = ["M", "T", "W", "T", "F", "S", "S"];
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function computeScore(answers) {
  let total = 0, answered = 0;
  const bySection = {};
  for (const s of SECTIONS) bySection[s.key] = 0;
  for (const q of ALL_QUESTIONS) {
    const v = answers?.[q.id];
    if (v === "yes") { total += q.points; bySection[q.section] += q.points; answered++; }
    else if (v === "no") { answered++; }
  }
  return { total, bySection, answered, complete: answered === ALL_QUESTIONS.length };
}

function currentStreak(entries) {
  let streak = 0;
  const d = new Date();
  while (true) {
    const k = dateKey(d);
    const ans = entries[k]?.answers;
    const s = ans ? computeScore(ans) : null;
    if (s && s.total >= 90) { streak++; d.setDate(d.getDate() - 1); } else break;
  }
  return streak;
}

const MONO = "'IBM Plex Mono', monospace";
const DISPLAY = "'Space Grotesk', system-ui, sans-serif";
const INK = "#2B2620";       // primary text
const INK_SOFT = "#766C5E";  // secondary / labels
const INK_FAINT = "#A89E8C"; // tertiary
const INK_GHOST = "#CFC7B6"; // index numbers, dividers-ish
const INACTIVE = "#DCD5C5";  // candle with no entry

// ---------- Candle: signature element — each day rendered as a trading candle ----------
function Candle({ score, complete, hasEntry, height = 56, width = 16, onClick, selected, faint, label }) {
  const h = hasEntry ? Math.max(4, (Math.max(0, Math.min(100, score)) / 100) * height) : 2;
  const c = hasEntry ? band(score).color : INACTIVE;
  const gid = `cg-${label || "x"}-${Math.round(h)}`;
  return (
    <button
      onClick={onClick}
      aria-label={label ? `${label}, score ${hasEntry ? score : "not logged"}` : undefined}
      className="group rounded-md p-0.5 outline-none transition-transform duration-150 hover:scale-[1.12] focus-visible:ring-2 focus-visible:ring-[#1FA971]/50"
      style={{ opacity: faint ? 0.35 : 1, cursor: onClick ? "pointer" : "default" }}
    >
      <svg width={width} height={height + 4} viewBox={`0 0 ${width} ${height + 4}`}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c} stopOpacity="1" />
            <stop offset="100%" stopColor={c} stopOpacity="0.7" />
          </linearGradient>
        </defs>
        <line x1={width / 2} y1={height - h + 2} x2={width / 2} y2={2} stroke={c} strokeWidth="1" opacity={hasEntry ? 0.5 : 0.5} strokeLinecap="round" />
        <rect x={width / 2 - 4} y={height - h + 2} width="8" height={Math.max(2.5, h)} rx="2"
          fill={complete && hasEntry ? `url(#${gid})` : "none"} stroke={c} strokeWidth={hasEntry ? 1.5 : 1.25}
          strokeDasharray={hasEntry && !complete ? "2 2" : "0"} />
        {selected && <rect x={width / 2 - 7} y={height + 1.5} width="14" height="2" rx="1" fill={INK} />}
      </svg>
    </button>
  );
}

function YesNo({ value, onChange }) {
  return (
    <div className="flex shrink-0 gap-1.5">
      <button onClick={() => onChange("yes")} aria-pressed={value === "yes"}
        className={`flex h-7 w-7 items-center justify-center rounded-md border transition-all duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1FA971]/40 ${
          value === "yes" ? "border-[#1FA971]/60 bg-[#1FA971]/12 text-[#1FA971] shadow-[0_0_0_3px_rgba(31,169,113,0.10)]" : "border-black/[0.10] text-[#B5AC9C] hover:border-[#1FA971]/40 hover:text-[#1FA971]/70"
        }`}>
        <Check size={14} strokeWidth={2.5} />
      </button>
      <button onClick={() => onChange("no")} aria-pressed={value === "no"}
        className={`flex h-7 w-7 items-center justify-center rounded-md border transition-all duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D1504F]/40 ${
          value === "no" ? "border-[#D1504F]/60 bg-[#D1504F]/12 text-[#D1504F] shadow-[0_0_0_3px_rgba(209,80,79,0.10)]" : "border-black/[0.10] text-[#B5AC9C] hover:border-[#D1504F]/40 hover:text-[#D1504F]/70"
        }`}>
        <X size={14} strokeWidth={2.5} />
      </button>
    </div>
  );
}

const OUTCOMES = [
  { id: "win", label: "Win", color: "#1FA971" },
  { id: "loss", label: "Loss", color: "#D1504F" },
  { id: "breakeven", label: "Breakeven", color: "#C2924A" },
  { id: "none", label: "No trade", color: "#9A9081" },
];

function OutcomePicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {OUTCOMES.map((o) => {
        const active = value === o.id;
        return (
          <button key={o.id} onClick={() => onChange(active ? undefined : o.id)} aria-pressed={active}
            className="rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all duration-150 active:scale-95"
            style={{
              fontFamily: MONO,
              borderColor: active ? `${o.color}99` : "rgba(0,0,0,0.10)",
              background: active ? `${o.color}1A` : "transparent",
              color: active ? o.color : INK_SOFT,
              boxShadow: active ? `0 0 0 3px ${o.color}12` : "none",
            }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export default function App() {
  const [entries, setEntries] = useState({});
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [weekAnchor, setWeekAnchor] = useState(() => startOfWeek(new Date()));
  const [monthAnchor, setMonthAnchor] = useState(() => new Date());
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(true);
  const [livermoreOpen, setLivermoreOpen] = useState(true);
  const [noteDraft, setNoteDraft] = useState("");
  const noteTimer = useRef(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ppe-entries");
      if (raw) setEntries(JSON.parse(raw));
    } catch (e) { /* no data yet */ } finally { setLoaded(true); }
  }, []);

  const persist = useCallback((next) => {
    setSaving(true);
    try { localStorage.setItem("ppe-entries", JSON.stringify(next)); }
    catch (e) { console.error("save failed", e); }
    finally { setTimeout(() => setSaving(false), 150); }
  }, []);

  useEffect(() => {
    setNoteDraft(entries[selected]?.notes || "");
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const setAnswer = (qid, val) => {
    setEntries((prev) => {
      const day = prev[selected] || { answers: {} };
      const next = { ...prev, [selected]: { ...day, answers: { ...day.answers, [qid]: val } } };
      persist(next);
      return next;
    });
  };
  const setOutcome = (val) => {
    setEntries((prev) => {
      const day = prev[selected] || { answers: {} };
      const next = { ...prev, [selected]: { ...day, outcome: val } };
      persist(next);
      return next;
    });
  };
  const setPnl = (val) => {
    setEntries((prev) => {
      const day = prev[selected] || { answers: {} };
      const next = { ...prev, [selected]: { ...day, pnl: val } };
      persist(next);
      return next;
    });
  };
  const handleNoteChange = (val) => {
    setNoteDraft(val);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => {
      setEntries((prev) => {
        const day = prev[selected] || { answers: {} };
        const next = { ...prev, [selected]: { ...day, notes: val } };
        persist(next);
        return next;
      });
    }, 500);
  };

  const jumpTo = (key) => {
    setSelected(key);
    const d = fromKey(key);
    setWeekAnchor(startOfWeek(d));
    setMonthAnchor(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  const currentEntry = entries[selected] || {};
  const currentAnswers = currentEntry.answers || {};
  const scoreData = useMemo(() => computeScore(currentAnswers), [currentAnswers]);
  const b = band(scoreData.total);
  const streak = useMemo(() => currentStreak(entries), [entries]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekAnchor); d.setDate(d.getDate() + i);
      const k = dateKey(d);
      const ans = entries[k]?.answers;
      const s = ans ? computeScore(ans) : null;
      return { key: k, date: d, label: DOW_SHORT[i], score: s ? s.total : null, complete: s ? s.complete : false, hasEntry: !!s };
    });
  }, [weekAnchor, entries]);
  const weekScored = weekDays.filter((d) => d.score !== null);
  const weekAvg = weekScored.length ? Math.round(weekScored.reduce((a, d) => a + d.score, 0) / weekScored.length) : null;

  const monthEntries = useMemo(() => {
    const y = monthAnchor.getFullYear(), m = monthAnchor.getMonth();
    return Object.entries(entries)
      .map(([k, v]) => ({ key: k, date: fromKey(k), score: computeScore(v.answers), outcome: v.outcome, pnl: v.pnl }))
      .filter((e) => e.date.getFullYear() === y && e.date.getMonth() === m)
      .sort((a, c) => a.date - c.date);
  }, [entries, monthAnchor]);
  const monthAvg = monthEntries.length ? Math.round(monthEntries.reduce((a, e) => a + e.score.total, 0) / monthEntries.length) : null;
  const monthHitRate = monthEntries.length ? Math.round((monthEntries.filter((e) => e.score.total >= 90).length / monthEntries.length) * 100) : null;

  const wins = monthEntries.filter((e) => e.outcome === "win");
  const losses = monthEntries.filter((e) => e.outcome === "loss");
  const outcomeDays = wins.length + losses.length;
  const winRate = outcomeDays ? Math.round((wins.length / outcomeDays) * 100) : null;
  const avgScoreWin = wins.length ? Math.round(wins.reduce((a, e) => a + e.score.total, 0) / wins.length) : null;
  const avgScoreLoss = losses.length ? Math.round(losses.reduce((a, e) => a + e.score.total, 0) / losses.length) : null;
  const pnlDays = monthEntries.filter((e) => e.pnl !== undefined && e.pnl !== "" && !isNaN(parseFloat(e.pnl)));
  const avgPnl = pnlDays.length ? pnlDays.reduce((a, e) => a + parseFloat(e.pnl), 0) / pnlDays.length : null;

  let insight = "Log a few wins and losses to see how your readiness score lines up with results.";
  if (avgScoreWin !== null && avgScoreLoss !== null) {
    const diff = avgScoreWin - avgScoreLoss;
    if (diff > 2) insight = `Your readiness score runs ~${diff} pts higher on winning days — the checklist is tracking with results.`;
    else if (diff < -2) insight = `Your readiness score is actually ${Math.abs(diff)} pts lower on winning days. Worth a closer look before trusting it as a signal.`;
    else insight = "No clear difference yet between your readiness score on winning vs. losing days.";
  }

  const monthGrid = useMemo(() => {
    const y = monthAnchor.getFullYear(), m = monthAnchor.getMonth();
    const gridStart = startOfWeek(new Date(y, m, 1));
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart); d.setDate(d.getDate() + i);
      const k = dateKey(d);
      const ans = entries[k]?.answers;
      const s = ans ? computeScore(ans) : null;
      cells.push({ key: k, date: d, inMonth: d.getMonth() === m, score: s ? s.total : null, complete: s ? s.complete : false, hasEntry: !!s });
    }
    while (cells.length > 35 && cells.slice(-7).every((c) => !c.inMonth)) cells.splice(-7, 7);
    return cells;
  }, [entries, monthAnchor]);

  const isToday = selected === dateKey(new Date());

  if (!loaded) {
    return (
      <div className="flex h-full min-h-[600px] items-center justify-center bg-[#F8F6F1]">
        <Loader2 className="animate-spin text-[#A89E8C]" size={28} />
      </div>
    );
  }

  const tickerText = `TODAY ${scoreData.answered ? scoreData.total : "—"}  ·  WEEK AVG ${weekAvg ?? "—"}  ·  ${MONTH_NAMES[monthAnchor.getMonth()].toUpperCase()} AVG ${monthAvg ?? "—"}  ·  WIN RATE ${winRate ?? "—"}%  ·  ${saving ? "SAVING…" : "SYNCED"}   ◆   `;

  return (
    <div className="min-h-screen w-full selection:bg-[#1FA971]/20"
      style={{ fontFamily: DISPLAY, color: INK, background: "radial-gradient(ellipse 1200px 600px at 50% -10%, #FFFFFF 0%, #F8F6F1 55%), #F8F6F1" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        @keyframes ppe-ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @keyframes ppe-fade-up { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        .ppe-ticker-track { display: inline-flex; animation: ppe-ticker 26s linear infinite; white-space: nowrap; }
        .ppe-fade-in { animation: ppe-fade-up 0.45s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) { .ppe-ticker-track { animation: none; } .ppe-fade-in { animation: none; } }
        input[type="number"]::-webkit-inner-spin-button { opacity: 0.5; }
        ::selection { background: rgba(31,169,113,0.18); }
        textarea::placeholder, input::placeholder { color: #C2BAAA; }
      `}</style>

      {/* Ticker marquee */}
      <div className="overflow-hidden border-b border-black/[0.06] bg-white/70 py-2 backdrop-blur"
        style={{ WebkitMaskImage: "linear-gradient(90deg, transparent, black 6%, black 94%, transparent)", maskImage: "linear-gradient(90deg, transparent, black 6%, black 94%, transparent)" }}>
        <div className="ppe-ticker-track text-[11px] tracking-wide" style={{ fontFamily: MONO, color: INK_FAINT }}>
          <span>{tickerText.repeat(4)}</span>
          <span>{tickerText.repeat(4)}</span>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 lg:flex lg:gap-10 lg:px-10">
        {/* ---------- Left rail ---------- */}
        <div className="ppe-fade-in lg:sticky lg:top-8 lg:h-fit lg:w-[290px] lg:shrink-0">
          <div className="mb-7 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-b from-[#3A332B] to-[#1C1814] text-[10px] font-bold tracking-tighter text-[#F8F6F1] shadow-[0_3px_10px_rgba(60,50,35,0.25)]">PPE</div>
            <div>
              <div className="text-[15px] font-semibold leading-none tracking-tight">Trading Readiness</div>
              <div className="mt-1.5 text-[10px] leading-none" style={{ fontFamily: MONO, letterSpacing: "0.08em", color: INK_FAINT }}>PIPPISTOL ENTERPRISES</div>
            </div>
          </div>

          {/* Big score block */}
          <div className="relative overflow-hidden rounded-2xl border border-black/[0.06] bg-gradient-to-b from-white to-[#F4F0E6] p-5 shadow-[0_10px_28px_rgba(120,100,70,0.10)]">
            <div className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full opacity-[0.16] blur-3xl transition-colors duration-500"
              style={{ background: scoreData.answered ? b.color : "#D8D2C5" }} />
            <div className="relative flex items-center justify-between gap-2">
              <div className="text-[10px] uppercase tracking-[0.15em]" style={{ fontFamily: MONO, color: INK_FAINT }}>
                {fromKey(selected).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
              </div>
              <div className="flex shrink-0 gap-1.5">
                {streak > 0 && (
                  <span className="flex items-center gap-1 rounded-full border border-[#C2924A]/30 bg-[#C2924A]/12 px-2 py-0.5 text-[9px] font-medium tracking-wide text-[#A67A38]" style={{ fontFamily: MONO }}>
                    <Flame size={10} /> {streak}
                  </span>
                )}
                {isToday && (
                  <span className="rounded-full border border-[#1FA971]/30 bg-[#1FA971]/12 px-2 py-0.5 text-[9px] font-medium tracking-wide text-[#1FA971]" style={{ fontFamily: MONO }}>TODAY</span>
                )}
              </div>
            </div>

            <div className="relative mt-3 flex items-baseline gap-2">
              <span className="text-7xl font-bold leading-none tracking-tight transition-colors duration-500" style={{ color: scoreData.answered ? b.color : "#D2CBBC" }}>
                {scoreData.answered ? scoreData.total : "—"}
              </span>
              <span className="text-sm" style={{ fontFamily: MONO, color: INK_FAINT }}>/100</span>
            </div>
            <div className="relative mt-2 text-[13px] font-medium transition-colors duration-500" style={{ color: scoreData.answered ? b.color : INK_SOFT }}>
              {scoreData.answered === 0 ? "Not started" : b.label}
            </div>
            <div className="relative mt-1 text-[12px] leading-snug" style={{ color: INK_SOFT }}>
              {scoreData.answered === 0 ? "Answer the checklist to score this day." : scoreData.complete ? b.sub : `${scoreData.answered}/${ALL_QUESTIONS.length} answered — updates live.`}
            </div>

            <div className="relative mt-5 space-y-2.5">
              {SECTIONS.map((s) => (
                <div key={s.key} className="flex items-center gap-2.5">
                  <span className="w-5 text-[10px]" style={{ fontFamily: MONO, color: INK_GHOST }}>{s.idx}</span>
                  <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-black/[0.06]">
                    <div className="h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${(scoreData.bySection[s.key] / s.max) * 100}%`, background: `linear-gradient(90deg, ${b.color}99, ${b.color})` }} />
                  </div>
                  <span className="w-10 text-right text-[10px]" style={{ fontFamily: MONO, color: INK_FAINT }}>{scoreData.bySection[s.key]}/{s.max}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Date control */}
          <div className="mt-4 flex items-center gap-2">
            <CalendarIcon size={14} className="shrink-0" style={{ color: INK_FAINT }} />
            <input type="date" value={selected} max={dateKey(new Date())} onChange={(e) => jumpTo(e.target.value)}
              className="flex-1 rounded-lg border border-black/[0.10] bg-white px-3 py-1.5 text-sm outline-none transition-colors focus-visible:border-[#1FA971]/50"
              style={{ fontFamily: MONO, color: INK }} />
            {!isToday && (
              <button onClick={() => jumpTo(dateKey(new Date()))} className="shrink-0 rounded-md px-1.5 py-1 text-[10px] underline decoration-dotted underline-offset-2 transition-colors hover:text-[#1FA971]" style={{ color: INK_FAINT }}>today</button>
            )}
          </div>

          {/* Week candle strip */}
          <div className="mt-5 rounded-2xl border border-black/[0.06] bg-gradient-to-b from-white to-[#F4F0E6] p-4 shadow-[0_8px_22px_rgba(120,100,70,0.08)]">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.15em]" style={{ fontFamily: MONO, color: INK_FAINT }}>This week</span>
              <span className="text-[10px]" style={{ fontFamily: MONO, color: INK_SOFT }}>avg {weekAvg ?? "—"}</span>
            </div>
            <div className="flex items-end justify-between">
              {weekDays.map((d) => (
                <div key={d.key} className="flex flex-col items-center gap-1.5">
                  <Candle score={d.score} complete={d.complete} hasEntry={d.hasEntry} selected={d.key === selected} onClick={() => jumpTo(d.key)} height={48} width={18} label={d.label} />
                  <span className="text-[10px]" style={{ fontFamily: MONO, color: INK_GHOST }}>{d.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ---------- Right: checklist ledger ---------- */}
        <div className="ppe-fade-in mt-10 min-w-0 flex-1 lg:mt-0" style={{ animationDelay: "0.06s" }}>
          {SECTIONS.map((s) => (
            <div key={s.key} className="mb-7">
              <div className="mb-1 flex items-baseline justify-between border-b border-black/[0.08] pb-2.5">
                <h3 className="flex items-baseline gap-2.5 text-[13px] font-semibold uppercase tracking-wide">
                  <span style={{ fontFamily: MONO, color: INK_GHOST }}>§{s.idx}</span>
                  <span style={{ color: INK }}>{s.title}</span>
                </h3>
                <span className="text-[12px] font-medium tabular-nums transition-colors duration-300" style={{ fontFamily: MONO, color: scoreData.bySection[s.key] === s.max ? "#1FA971" : INK_FAINT }}>
                  {scoreData.bySection[s.key]} / {s.max}
                </span>
              </div>
              <div className="rounded-xl">
                {s.questions.map((q, i) => (
                  <div key={q.id} className="flex items-center gap-3 rounded-lg border-b border-black/[0.05] px-2 py-3.5 transition-colors duration-150 last:border-b-0 hover:bg-black/[0.02]">
                    <span className="w-5 shrink-0 text-[11px]" style={{ fontFamily: MONO, color: INK_GHOST }}>{String(i + 1).padStart(2, "0")}</span>
                    <span className="flex-1 text-sm leading-snug" style={{ color: "#43392E" }}>{q.text}</span>
                    <span className="hidden shrink-0 text-[10px] sm:inline" style={{ fontFamily: MONO, color: INK_GHOST }}>{q.points}pt</span>
                    <YesNo value={currentAnswers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* ---------- Trade Outcome & Journal ---------- */}
          <div className="mb-10">
            <div className="mb-3 flex items-baseline justify-between border-b border-black/[0.08] pb-2.5">
              <h3 className="flex items-baseline gap-2.5 text-[13px] font-semibold uppercase tracking-wide">
                <span style={{ fontFamily: MONO, color: INK_GHOST }}>§05</span>
                <span style={{ color: INK }}>Trade Outcome & Journal</span>
              </h3>
              <span className="text-[10px]" style={{ fontFamily: MONO, color: INK_GHOST }}>optional</span>
            </div>
            <div className="rounded-2xl border border-black/[0.06] bg-gradient-to-b from-white to-[#F4F0E6] p-5 shadow-[0_8px_22px_rgba(120,100,70,0.08)]">
              <div className="text-[11px] uppercase tracking-wide" style={{ fontFamily: MONO, color: INK_SOFT }}>How did today go?</div>
              <div className="mt-2.5"><OutcomePicker value={currentEntry.outcome} onChange={setOutcome} /></div>

              <div className="mt-5 flex items-center gap-3">
                <label className="text-[11px] uppercase tracking-wide shrink-0" style={{ fontFamily: MONO, color: INK_SOFT }}>P&amp;L</label>
                <input
                  type="number" inputMode="decimal" placeholder="e.g. -120 or 350" value={currentEntry.pnl ?? ""}
                  onChange={(e) => setPnl(e.target.value)}
                  className="w-44 rounded-lg border border-black/[0.10] bg-white px-3 py-1.5 text-sm outline-none transition-colors focus-visible:border-[#1FA971]/50"
                  style={{ fontFamily: MONO, color: INK }}
                />
              </div>

              <div className="mt-5">
                <label className="text-[11px] uppercase tracking-wide" style={{ fontFamily: MONO, color: INK_SOFT }}>Notes / lessons learned</label>
                <textarea
                  value={noteDraft} onChange={(e) => handleNoteChange(e.target.value)} rows={3}
                  placeholder="What worked, what to repeat or avoid next time…"
                  className="mt-2 w-full resize-none rounded-lg border border-black/[0.10] bg-white px-3 py-2.5 text-sm leading-relaxed outline-none transition-colors focus-visible:border-[#1FA971]/50"
                  style={{ color: "#43392E" }}
                />
              </div>
            </div>
          </div>

          {/* ---------- Month chart (calendar of candles) ---------- */}
          <div className="mb-10">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold uppercase tracking-wide" style={{ color: "#5C5448" }}>Monthly chart</h3>
              <div className="flex items-center gap-1">
                <button onClick={() => setMonthAnchor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))} className="rounded-md p-1.5 transition-colors hover:bg-black/[0.05]" style={{ color: INK_FAINT }}><ChevronLeft size={14} /></button>
                <span className="w-32 text-center text-[11px]" style={{ fontFamily: MONO, color: INK_SOFT }}>{MONTH_NAMES[monthAnchor.getMonth()]} {monthAnchor.getFullYear()}</span>
                <button onClick={() => setMonthAnchor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))} className="rounded-md p-1.5 transition-colors hover:bg-black/[0.05]" style={{ color: INK_FAINT }}><ChevronRight size={14} /></button>
              </div>
            </div>

            <div className="rounded-2xl border border-black/[0.06] bg-gradient-to-b from-white to-[#F4F0E6] p-5 shadow-[0_8px_22px_rgba(120,100,70,0.08)]">
              <div className="mb-3 grid grid-cols-7 gap-1 text-center">
                {["MON","TUE","WED","THU","FRI","SAT","SUN"].map((d) => (<span key={d} className="text-[9px] tracking-widest" style={{ fontFamily: MONO, color: INK_GHOST }}>{d}</span>))}
              </div>
              <div className="grid grid-cols-7 gap-y-3">
                {monthGrid.map((c) => (
                  <div key={c.key} className="flex flex-col items-center gap-1">
                    <Candle score={c.score} complete={c.complete} hasEntry={c.hasEntry} selected={c.key === selected} onClick={() => jumpTo(c.key)} height={38} width={15} faint={!c.inMonth} label={String(c.date.getDate())} />
                    <span className="text-[9px]" style={{ fontFamily: MONO, color: c.inMonth ? INK_FAINT : "#E2DCCD" }}>{c.date.getDate()}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.07] pt-4 text-[11px]" style={{ fontFamily: MONO }}>
                <span style={{ color: INK_FAINT }}>{monthEntries.length} days logged</span>
                <span className="flex gap-5">
                  <span style={{ color: INK_SOFT }}>avg <b className="font-semibold" style={{ color: INK }}>{monthAvg ?? "—"}</b></span>
                  <span style={{ color: INK_SOFT }}>readiness ≥90 <b className="font-semibold" style={{ color: "#1FA971" }}>{monthHitRate !== null ? `${monthHitRate}%` : "—"}</b></span>
                </span>
              </div>
            </div>
          </div>

          {/* ---------- Performance Insight ---------- */}
          <div className="mb-10">
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wide" style={{ color: "#5C5448" }}>Performance insight</h3>
            <div className="rounded-2xl border border-black/[0.06] bg-gradient-to-b from-white to-[#F4F0E6] p-5 shadow-[0_8px_22px_rgba(120,100,70,0.08)]">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <div className="text-[10px] uppercase tracking-wide" style={{ fontFamily: MONO, color: INK_FAINT }}>Win rate</div>
                  <div className="mt-1 text-xl font-semibold" style={{ fontFamily: MONO, color: winRate !== null ? "#1FA971" : "#D2CBBC" }}>{winRate !== null ? `${winRate}%` : "—"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide" style={{ fontFamily: MONO, color: INK_FAINT }}>Wins / Losses</div>
                  <div className="mt-1 text-xl font-semibold" style={{ fontFamily: MONO, color: INK }}>{wins.length}/{losses.length}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide" style={{ fontFamily: MONO, color: INK_FAINT }}>Avg P&amp;L</div>
                  <div className="mt-1 text-xl font-semibold" style={{ fontFamily: MONO, color: avgPnl === null ? "#D2CBBC" : avgPnl >= 0 ? "#1FA971" : "#D1504F" }}>
                    {avgPnl === null ? "—" : `${avgPnl >= 0 ? "+" : ""}${avgPnl.toFixed(0)}`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide" style={{ fontFamily: MONO, color: INK_FAINT }}>Streak</div>
                  <div className="mt-1 flex items-center gap-1 text-xl font-semibold" style={{ fontFamily: MONO, color: "#A67A38" }}><Flame size={16} />{streak}</div>
                </div>
              </div>
              <div className="mt-4 rounded-lg border border-black/[0.05] bg-black/[0.02] px-3.5 py-3 text-[12px] leading-relaxed" style={{ color: "#5C5448" }}>{insight}</div>
            </div>
          </div>

          {/* ---------- Trader's Reminders ---------- */}
          <div className="mb-8">
            <button onClick={() => setRemindersOpen((v) => !v)} className="mb-3 flex w-full items-center justify-between text-left">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide" style={{ color: "#5C5448" }}>
                <Info size={13} style={{ color: INK_FAINT }} /> Trader's reminders
              </h3>
              <ChevronDown size={15} className={`transition-transform duration-200 ${remindersOpen ? "rotate-180" : ""}`} style={{ color: INK_FAINT }} />
            </button>
            {remindersOpen && (
              <div className="rounded-2xl border border-black/[0.06] bg-gradient-to-b from-white to-[#F4F0E6] p-5 shadow-[0_8px_22px_rgba(120,100,70,0.08)]">
                <div className="text-[11px] leading-relaxed" style={{ fontFamily: MONO, color: INK_FAINT }}>
                  General risk-management habits — not part of your score, just good practice.
                </div>
                <div className="mt-3">
                  {REMINDERS.map((r, i) => (
                    <div key={i} className="flex items-start gap-3 border-b border-black/[0.05] py-2.5 last:border-b-0">
                      <span className="w-5 shrink-0 pt-px text-[11px]" style={{ fontFamily: MONO, color: INK_GHOST }}>{String(i + 1).padStart(2, "0")}</span>
                      <span className="flex-1 text-sm leading-snug" style={{ color: "#43392E" }}>{r}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ---------- Core Market Philosophies — Jesse Livermore ---------- */}
          <div className="mb-8">
            <button onClick={() => setLivermoreOpen((v) => !v)} className="mb-3 flex w-full items-center justify-between text-left">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide" style={{ color: "#5C5448" }}>
                <BookOpen size={13} style={{ color: INK_FAINT }} /> Core market philosophies
              </h3>
              <ChevronDown size={15} className={`transition-transform duration-200 ${livermoreOpen ? "rotate-180" : ""}`} style={{ color: INK_FAINT }} />
            </button>
            {livermoreOpen && (
              <div className="rounded-2xl border border-black/[0.06] bg-gradient-to-b from-white to-[#F4F0E6] p-5 shadow-[0_8px_22px_rgba(120,100,70,0.08)]">
                <div className="text-[11px] leading-relaxed" style={{ fontFamily: MONO, color: INK_FAINT }}>
                  After Jesse Livermore — timeless principles, not part of your score.
                </div>
                <div className="mt-3">
                  {LIVERMORE.map((p, i) => (
                    <div key={i} className="flex items-start gap-3 border-b border-black/[0.05] py-3 last:border-b-0">
                      <span className="w-5 shrink-0 pt-px text-[11px]" style={{ fontFamily: MONO, color: INK_GHOST }}>{String(i + 1).padStart(2, "0")}</span>
                      <div className="flex-1">
                        <div className="text-sm font-medium leading-snug" style={{ color: INK }}>{p.title}</div>
                        <div className="mt-0.5 text-[13px] leading-snug" style={{ color: "#5C5448" }}>{p.body}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pb-2 text-center text-[10px]" style={{ fontFamily: MONO, color: INK_GHOST }}>Based on the PPE Trading Checklist Scoresheet</div>
        </div>
      </div>
    </div>
  );
}
