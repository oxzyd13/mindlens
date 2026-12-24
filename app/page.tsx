"use client";

import { useEffect, useRef, useState } from "react";
import { phrasePattern } from "@/lib/analysis";
import BodyMap from "./BodyMap";
import { applyFixes, type Fixes } from "@/lib/insights";
import { Summary, Triggers, VoiceButton } from "./Extras";

type Evidence = { phrase: string; category: string; why?: string };

type Result = {
  dominant: string;
  reasons: string[];
  evidence: Evidence[];
  riskLevel: "none" | "watch" | "urgent";
  riskEvidence: string[];
  suggestions: string[];
  disclaimer: string;
  hotline: string | null;
  engine: "ai" | "local";
};

type Entry = { date: string; text: string; dominant: string; ts?: number; felt?: string };

const LABEL: Record<string, string> = {
  stres: "Stressed",
  burnout: "Burned out",
  cemas: "Anxious",
  sedih: "Sad",
  kesepian: "Lonely",
  netral: "Calm / neutral",
  berat: "Heavy day",
};

const FEELINGS = ["netral", "stres", "cemas", "burnout", "sedih", "kesepian"];

const STARTERS = ["Today I feel", "I keep thinking about", "I'm tired because", "One thing that helped was"];

type Tab = "today" | "body" | "breathe" | "patterns";

const ICONS: Record<Tab, string> = {
  today: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm4 5h6M9 13h4",
  body: "M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM6 21v-4a6 6 0 0 1 12 0v4",
  breathe: "M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h6",
  patterns: "M5 20v-7M12 20V5M19 20v-10",
};

function Buddy({ mood = "netral", size = 56 }: { mood?: string; size?: number }) {
  const mouth: Record<string, string> = {
    netral: "M38 60 Q50 70 62 60",
    stres: "M38 64 Q44 59 50 64 T62 64",
    cemas: "M42 65 Q50 60 58 65",
    burnout: "M40 63 L60 63",
    sedih: "M38 67 Q50 56 62 67",
    kesepian: "M42 65 Q50 59 58 65",
    berat: "M40 63 L60 63",
  };
  const sleepy = mood === "burnout";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="buddy">
      <path
        d="M50 6 C78 6 95 28 93 55 C91 82 74 94 50 94 C24 94 7 81 7 55 C7 27 23 6 50 6Z"
        style={{ fill: `var(--${mood})` }}
      />
      {sleepy ? (
        <path d="M30 45 h12 M58 45 h12" stroke="#203a4c" strokeWidth="4" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="36" cy="44" r="5" fill="#203a4c" />
          <circle cx="64" cy="44" r="5" fill="#203a4c" />
        </>
      )}
      <path d={mouth[mood] ?? mouth.netral} fill="none" stroke="#203a4c" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function highlight(text: string, evidence: Evidence[]) {
  const marks: (string | null)[] = new Array(text.length).fill(null);
  for (const e of [...evidence].sort((a, b) => b.phrase.length - a.phrase.length)) {
    const normalized = text.replace(/’/g, "'");
    for (const m of Array.from(normalized.matchAll(phrasePattern(e.phrase)))) {
      const start = m.index ?? 0;
      for (let i = start; i < start + m[0].length; i++) marks[i] ??= e.category;
    }
  }
  const parts: { text: string; category: string | null }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1];
    if (last && last.category === marks[i]) last.text += text[i];
    else parts.push({ text: text[i], category: marks[i] });
  }
  return parts;
}

function lastSevenDays(history: Entry[]) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const entry = history.find((h) => h.ts && new Date(h.ts).toDateString() === d.toDateString());
    return { day: d.toLocaleDateString("en-US", { weekday: "short" }), mood: entry?.dominant };
  });
}

function Breathing() {
  const PHASES = [
    { name: "Breathe in", sec: 4, scale: 1 },
    { name: "Hold", sec: 7, scale: 1 },
    { name: "Breathe out", sec: 8, scale: 0.55 },
  ];
  const [phase, setPhase] = useState<number | null>(null);

  useEffect(() => {
    if (phase === null) return;
    const t = setTimeout(() => setPhase((phase + 1) % 3), PHASES[phase].sec * 1000);
    return () => clearTimeout(t);
  }, [phase]);

  const current = phase === null ? null : PHASES[phase];
  return (
    <div className="breathing">
      <h1>Slow down for a minute</h1>
      <p className="muted">In for 4, hold for 7, out for 8. Stop whenever you like.</p>
      <div className="orb-wrap" aria-hidden="true">
        <div
          className="orb"
          style={{
            transform: `scale(${current?.scale ?? 0.75})`,
            transitionDuration: `${current?.sec ?? 1}s`,
          }}
        />
      </div>
      <p className="phase" aria-live="polite">{current ? current.name : "Ready when you are"}</p>
      <button className="btn" onClick={() => setPhase(phase === null ? 0 : null)}>
        {current ? "Stop" : "Start breathing"}
      </button>
    </div>
  );
}

export default function Home() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Entry[]>([]);
  const [tab, setTab] = useState<Tab>("today");
  const [felt, setFelt] = useState("");
  const [ai, setAi] = useState(false);
  const [fixes, setFixes] = useState<Fixes>({});
  const [editing, setEditing] = useState("");
  const [sentTs, setSentTs] = useState(0);

  useEffect(() => {
    try {
      setFixes(JSON.parse(localStorage.getItem("mindlens_fixes") || "{}"));
    } catch {}
  }, []);

  function saveFixes(next: Fixes) {
    setFixes(next);
    setEditing("");
    try {
      localStorage.setItem("mindlens_fixes", JSON.stringify(next));
    } catch {}
    if (result) {
      const dominant = applyFixes(result, next).dominant;
      save(history.map((h) => (h.ts === sentTs && h.dominant !== "berat" ? { ...h, dominant } : h)));
    }
  }

  useEffect(() => {
    fetch("/api/analyze")
      .then((r) => r.json())
      .then((d) => setAi(Boolean(d.ai)))
      .catch(() => {});
  }, []);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("mindlens_history");
      if (raw) setHistory(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("demo=1")) {
      const demo =
        "deadline tugas numpuk, capek banget, overthinking terus soal nilai, rasanya mentok banget";
      setText(demo);
      (async () => {
        await new Promise((r) => setTimeout(r, 300));
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: demo }),
        });
        const d = await res.json();
        setSent(demo);
        setSentTs(Date.now());
        setResult(d);
        try {
          const raw = localStorage.getItem("mindlens_history") || "[]";
          const next = [{ ts: Date.now(), date: new Date().toLocaleString("id-ID"), text: demo, dominant: d.dominant }, ...JSON.parse(raw)].slice(0, 30);
          localStorage.setItem("mindlens_history", JSON.stringify(next));
        } catch {}
      })();
    }
  }, []);

  function save(next: Entry[]) {
    setHistory(next);
    try {
      localStorage.setItem("mindlens_history", JSON.stringify(next));
    } catch {}
  }

  async function submit() {
    if (text.trim().length < 5 || loading) return;
    setLoading(true);
    setResult(null);
    setError("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Your entry could not be read. Please send it again.");
        return;
      }
      setSent(text.trim());
      setResult(data as Result);
      const now = new Date();
      const read = applyFixes(data as Result, fixes);
      setSentTs(now.getTime());
      setEditing("");
      save(
        [
          { date: now.toLocaleString("en-US"), ts: now.getTime(), text, felt,
            dominant: data.riskLevel === "urgent" && read.dominant === "netral" ? "berat" : read.dominant,
          },
          ...history,
        ].slice(0, 30)
      );
    } catch {
      setError(
        "Connection failed. Check your internet and try again. If you need help now, call 119 ext. 8 (Indonesia) or visit findahelpline.com."
      );
    } finally {
      setLoading(false);
    }
  }

  const view = result && applyFixes(result, fixes);
  const urgent = result?.riskLevel === "urgent";
  const showReading = view && !(urgent && view.dominant === "netral");

  const week = lastSevenDays(history);

  return (
    <main className="page">
      <header className="top">
        <span className="brand">
          <span className="lens" aria-hidden="true" />
          MindLens
        </span>
        <small>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</small>
      </header>

      <div className="today" hidden={tab !== "today"}>
        <div className="col">
        <div className="intro">
          <Buddy mood={felt || "netral"} size={96} />
          <h1>How are you, really?</h1>
          <p className="muted">No right answers. Pick what's closest, then write.</p>
        </div>

        <div className="feelings" role="group" aria-label="How do you feel right now?">
          {FEELINGS.map((f) => (
            <button key={f} type="button" aria-pressed={felt === f} onClick={() => setFelt(felt === f ? "" : f)}>
              <Buddy mood={f} size={44} />
              <span>{f === "netral" ? "Okay" : LABEL[f]}</span>
            </button>
          ))}
        </div>

        <section className="journal">
          <label htmlFor="journal">Your journal</label>
          <textarea
            id="journal"
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What's on your mind? Messy is fine."
            rows={6}
          />
          <div className="starters">
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setText((t) => (t ? `${t.trimEnd()} ${s} ` : `${s} `));
                  inputRef.current?.focus();
                }}
              >
                {s}…
              </button>
            ))}
          </div>
          <VoiceButton onText={(t) => setText((old) => (old ? `${old.trimEnd()} ${t}` : t))} />
          <button className="btn wide" onClick={submit} disabled={loading || text.trim().length < 5}>
            {loading ? "Reading…" : "Read my entry"}
          </button>
          <small className="private">
            {ai
              ? "Your entry is sent to an AI service to be read. History is saved only on this device."
              : "Your history stays on this device."}
          </small>
          {error && <p className="error" role="alert">{error}</p>}
        </section>

        </div>

        <div className="col">
        {!result && (
          <section className={`panel ${loading ? "scanning" : ""}`}>
            <h2>{loading ? "Reading your words…" : "Your body and this feeling"}</h2>
            <BodyMap mood={felt || "netral"} />
          </section>
        )}
        {result && (
          <section className="reading" ref={resultRef} tabIndex={-1}>
            {urgent && (
              <div className="urgent">
                <h2>You're not alone. This matters.</h2>
                <p>{result.hotline}</p>
                <div className="urgent-actions">
                  <a className="btn" href="tel:119">Call 119, press 8</a>
                  <a className="btn soft" href="https://findahelpline.com" target="_blank" rel="noreferrer">
                    Find a helpline near you
                  </a>
                </div>
              </div>
            )}

            {showReading && (
              <>
                <div className={`verdict c-${view.dominant}`}>
                  <Buddy mood={view.dominant} size={72} />
                  <div>
                    <p>Your words sound</p>
                    <h2>{LABEL[view.dominant]}</h2>
                  </div>
                </div>
                {felt && felt !== view.dominant && (
                  <p className="compare">
                    You chose <b>{felt === "netral" ? "Okay" : LABEL[felt]}</b>, and your words
                    also carry <b>{LABEL[view.dominant]}</b>. These two often travel together —
                    both readings are worth listening to.
                  </p>
                )}
                {result.riskLevel === "watch" && (
                  <p className="watch">There are many heavy signals in this entry. Please go gently with yourself.</p>
                )}

                <h3>What the lens picked up</h3>
                <blockquote className="lensed">
                  {highlight(sent, view.evidence).map((p, i) =>
                    p.category ? (
                      <mark key={i} className={`c-${p.category}`}>
                      <button type="button" title="Correct this" onClick={() => {
                        const hit = view.evidence.find((e) => p.text.toLowerCase().replace(/’/g, "'").startsWith(e.phrase.toLowerCase()));
                        if (hit) setEditing(hit.phrase.toLowerCase());
                      }}>
                        {p.text}
                      </button>
                    </mark>
                    ) : (
                      p.text
                    )
                  )}
                </blockquote>
                <ul className="legend">
                  {Array.from(new Set(view.evidence.map((e) => e.category))).map((c) => (
                    <li key={c}>
                      <span className={`dot c-${c}`} />
                      {LABEL[c]}
                    </li>
                  ))}
                </ul>

                {view.evidence.length > 0 && <small className="hint">Got a word wrong? Tap it and correct the lens.</small>}
                {editing && (
                  <div className="fix" role="group" aria-label={`Correct "${editing}"`}>
                    <p>For you, "{editing}" means:</p>
                    {FEELINGS.map((f) => (
                      <button key={f} type="button" className={`c-${f}`} onClick={() => saveFixes({ ...fixes, [editing]: f })}>
                        {f === "netral" ? "Not a feeling" : LABEL[f]}
                      </button>
                    ))}
                    <button type="button" onClick={() => setEditing("")}>Cancel</button>
                  </div>
                )}
                {Object.keys(fixes).length > 0 && (
                  <div className="learned">
                    <small>The lens remembers:</small>
                    {Object.entries(fixes).map(([phrase, f]) => (
                      <button key={phrase} type="button" aria-label={`Forget correction for ${phrase}`} onClick={() => {
                        const { [phrase]: _, ...rest } = fixes;
                        saveFixes(rest);
                      }}>
                        "{phrase}" is {f === "netral" ? "not a feeling" : LABEL[f].toLowerCase()} ✕
                      </button>
                    ))}
                  </div>
                )}

                <h3>How this can show up in your body</h3>
                <BodyMap key={view.dominant} mood={view.dominant} />

                <h3>Why it was read this way</h3>
                <small>{result.engine === "ai" ? "Read by AI. It can be wrong." : "Read by simple word matching."}</small>
                {view.reasons.map((r, i) => (
                  <p key={i}>{r}</p>
                ))}
                {view.evidence.length > 0 && (
                  <ul className="whys">
                    {view.evidence.map((e, i) => (
                      <li key={i}>
                        <b>"{e.phrase}"</b> — {e.why || "this phrase matches the words used when people feel this way"}
                      </li>
                    ))}
                  </ul>
                )}

                <h3>Small things to try</h3>
                <ul className="tries">
                  {view.suggestions.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
                <button className="btn soft wide" onClick={() => setTab("breathe")}>
                  Take a breathing break
                </button>
              </>
            )}
            <p className="disclaimer">{result.disclaimer}</p>
          </section>
        )}
        </div>
      </div>

      {tab === "body" && (
        <section className="explore">
          <h1>Feelings live in the body too</h1>
          <p className="muted">Pick a mood, then tap an organ.</p>
          <div className="feelings" role="group" aria-label="Mood to preview">
            {FEELINGS.map((f) => (
              <button key={f} type="button" aria-pressed={(felt || "netral") === f} onClick={() => setFelt(f)}>
                <Buddy mood={f} size={36} />
                <span>{f === "netral" ? "Okay" : LABEL[f]}</span>
              </button>
            ))}
          </div>
          <div className="panel"><BodyMap mood={felt || "netral"} /></div>
        </section>
      )}

      {tab === "breathe" && <Breathing />}

      {tab === "patterns" && (
        <section className="pattern">
          <h1>Your last seven days</h1>
          <ol className="week">
            {week.map((d, i) => (
              <li key={i}>
                {d.mood ? <Buddy mood={d.mood} size={38} /> : <span className="empty" />}
                <span>{d.day}</span>
                <span className="sr-only">{d.mood ? LABEL[d.mood] : "No entry"}</span>
              </li>
            ))}
          </ol>

          <Triggers history={history} label={LABEL} />
          <Summary history={history} label={LABEL} />

          {history.length === 0 ? (
            <p className="muted">Your first entry will show up here.</p>
          ) : (
            <>
              <ul className="history">
                {history.map((h, i) => (
                  <li key={i}>
                    <Buddy mood={h.dominant} size={40} />
                    <div>
                      <b>{LABEL[h.dominant]}</b> <small>{h.date}</small>
                      <p>{h.text.length > 90 ? `${h.text.slice(0, 90)}…` : h.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <button className="btn soft" onClick={() => confirm("Delete all entries?") && save([])}>
                Delete history
              </button>
            </>
          )}
        </section>
      )}

      <footer>
        Need someone to talk to? Call <a href="tel:119">119 ext. 8</a> (Indonesia) or visit{" "}
        <a href="https://findahelpline.com">findahelpline.com</a>.
      </footer>

      <nav className="tabs" aria-label="Sections">
        {(["today", "body", "breathe", "patterns"] as Tab[]).map((t) => (
          <button
            key={t}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => {
              setTab(t);
              window.scrollTo(0, 0);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONS[t]} />
            </svg>
            <span>{t === "today" ? "Today" : t === "body" ? "Body" : t === "breathe" ? "Breathe" : "Patterns"}</span>
          </button>
        ))}
      </nav>
    </main>
  );
}
