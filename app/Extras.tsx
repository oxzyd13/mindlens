"use client";

import { useEffect, useRef, useState } from "react";
import { topicMap } from "@/lib/insights";

type Entry = { date: string; text: string; dominant: string; ts?: number };

export function VoiceButton({ onText }: { onText: (t: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const [lang, setLang] = useState("en-US");
  const [error, setError] = useState("");
  const rec = useRef<any>(null);

  useEffect(() => {
    const w = window as any;
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => rec.current?.abort();
  }, []);

  if (!supported) return <small className="private">Voice journaling is not available in this browser.</small>;

  function toggle() {
    if (on) return rec.current?.stop();
    const w = window as any;
    const r = new (w.SpeechRecognition || w.webkitSpeechRecognition)();
    r.lang = lang;
    r.continuous = true;
    r.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++)
        if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim());
    };
    r.onerror = (e: any) =>
      setError(e.error === "not-allowed" ? "Allow microphone access to use voice." : "Voice input stopped. Try again, or type instead.");
    r.onend = () => setOn(false);
    rec.current = r;
    setError("");
    r.start();
    setOn(true);
  }

  return (
    <div className="voice">
      <button type="button" className={`btn soft ${on ? "recording" : ""}`} onClick={toggle}>
        {on ? "Stop recording" : "Speak instead"}
      </button>
      <select aria-label="Voice language" value={lang} onChange={(e) => setLang(e.target.value)} disabled={on}>
        <option value="en-US">English</option>
        <option value="id-ID">Indonesia</option>
      </select>
      <small>Your browser may send audio to its own speech service.</small>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export function Triggers({ history, label }: { history: Entry[]; label: Record<string, string> }) {
  const topics = topicMap(history);
  return (
    <div className="panel">
      <h2>What tends to come with what</h2>
      {topics.length === 0 ? (
        <p className="muted">Patterns appear once a topic shows up in two entries or more.</p>
      ) : (
        <ul className="topics">
          {topics.map((t) => (
            <li key={t.topic}>
              <p>
                <b>{t.topic}:</b> {t.count} of {t.total} entries read as {label[t.mood].toLowerCase()}
              </p>
              <span className="bar">
                <span className={`c-${t.mood}`} style={{ width: `${(t.count / t.total) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Summary({ history, label }: { history: Entry[]; label: Record<string, string> }) {
  const [show, setShow] = useState({ moods: true, topics: true, entries: false });
  const [status, setStatus] = useState("");
  const since = Date.now() - 7 * 86400000;
  const week = history.filter((h) => h.ts && h.ts >= since);
  const counts: Record<string, number> = {};
  for (const h of week) counts[h.dominant] = (counts[h.dominant] ?? 0) + 1;

  const lines = [
    "MindLens: my last 7 days",
    `${week.length} journal ${week.length === 1 ? "entry" : "entries"}. These are automated readings, not a diagnosis.`,
    ...(show.moods ? ["", "Moods", ...Object.entries(counts).map(([m, n]) => `- ${label[m]}: ${n}`)] : []),
    ...(show.topics && topicMap(week).length ? ["", "Topics", ...topicMap(week).map((t) => `- ${t.topic}: ${t.count} of ${t.total} read as ${label[t.mood]}`)] : []),
    ...(show.entries ? ["", "Entries", ...week.map((h) => `- ${h.date}: ${h.text}`)] : []),
  ].join("\n");

  return (
    <div className="panel">
      <h2>Summary for a counselor</h2>
      <p className="muted">You choose what goes in. Nothing is sent anywhere.</p>
      <div className="choices">
        {(["moods", "topics", "entries"] as const).map((k) => (
          <label key={k}>
            <input type="checkbox" checked={show[k]} onChange={() => setShow({ ...show, [k]: !show[k] })} />
            {k === "entries" ? "My full writing" : k === "moods" ? "Mood counts" : "Topics"}
          </label>
        ))}
      </div>
      <pre className="sheet">{lines}</pre>
      <div className="urgent-actions">
        <button className="btn" onClick={() => window.print()}>Print or save as PDF</button>
        <button
          className="btn soft"
          onClick={() =>
            navigator.clipboard.writeText(lines).then(
              () => setStatus("Copied"),
              () => setStatus("Copy failed. Select the text instead.")
            )
          }
        >
          Copy text
        </button>
      </div>
      <small role="status">{status}</small>
    </div>
  );
}
