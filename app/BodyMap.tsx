"use client";

import { useState, type CSSProperties } from "react";

type Organ = "brain" | "lungs" | "heart" | "gut" | "muscles";

const NAMES: Record<Organ, string> = {
  brain: "Brain", lungs: "Lungs", heart: "Heart", gut: "Stomach", muscles: "Shoulders",
};

// Tempo animasi (detik) dan organ yang disorot untuk tiap mood. Ilustrasi, bukan pengukuran.
const MOODS: Record<string, { beat: number; breath: number; hot: Organ[] }> = {
  netral: { beat: 1, breath: 5, hot: [] },
  stres: { beat: 0.65, breath: 2.8, hot: ["heart", "muscles", "brain"] },
  cemas: { beat: 0.5, breath: 1.8, hot: ["heart", "lungs", "gut"] },
  burnout: { beat: 1.2, breath: 6, hot: ["brain", "muscles"] },
  sedih: { beat: 1.1, breath: 5.5, hot: ["brain", "gut"] },
  kesepian: { beat: 1.05, breath: 5, hot: ["brain"] },
};

const CALM: Record<Organ, string> = {
  brain: "Settled, with room to focus on one thing at a time.",
  lungs: "Slow, even breaths.",
  heart: "A steady resting rhythm.",
  gut: "Digestion carries on quietly.",
  muscles: "Shoulders can drop and rest.",
};

const HOT: Record<Organ, string> = {
  brain: "Heavy feelings can make it harder to focus, and tension headaches can follow.",
  lungs: "Strong emotions can bring faster breathing or a short-of-breath feeling.",
  heart: "Stress hormones can make the heart beat faster and harder for a while.",
  gut: "The brain and gut talk to each other, so you may notice aches or bloating.",
  muscles: "Muscles tense up as a guard reflex, often in the shoulders, neck and head.",
};

export default function BodyMap({ mood }: { mood: string }) {
  const m = MOODS[mood] ?? MOODS.netral;
  const [picked, setPicked] = useState<Organ | null>(null);
  const organ = picked ?? m.hot[0] ?? "heart";
  const hot = (o: Organ) => m.hot.includes(o);

  const part = (o: Organ) => ({
    className: `organ ${o} ${hot(o) ? "hot" : ""} ${organ === o ? "picked" : ""}`,
    onClick: () => setPicked(o),
  });

  return (
    <div
      className="bodymap"
      style={{ "--beat": `${m.beat}s`, "--breath": `${m.breath}s`, "--mood": `var(--${mood in MOODS ? mood : "netral"})` } as CSSProperties}
    >
      {/* Dilihat dari depan: hati di kiri layar, lambung di kanan, jantung sedikit ke kanan. */}
      <svg viewBox="0 0 400 560" role="img" aria-label="Animated anatomy of the brain, lungs, heart, stomach and shoulders">
        <path
          className="silhouette"
          d="M200 12C160 12 138 42 139 80c0 14 3 24 7 31 3 17 11 30 23 39l-2 24c-5 12-26 18-52 27-30 10-46 30-51 62l-12 92-22 112c-3 14 20 20 26 6l30-108 20-78c4 34 14 62 20 90 4 24-6 46-12 72-5 26-8 62-8 99h188c0-37-3-73-8-99-6-26-16-48-12-72 6-28 16-56 20-90l20 78 30 108c6 14 29 8 26-6l-22-112-12-92c-5-32-21-52-51-62-26-9-47-15-52-27l-2-24c12-9 20-22 23-39 4-7 7-17 7-31 1-38-21-68-61-68Z"
        />

        <g {...part("muscles")}>
          <path d="M178 150c-2 26-18 34-66 50-14 5-24 14-30 26 26-13 52-16 76-18 14-12 22-30 20-58Z" />
          <path d="M222 150c2 26 18 34 66 50 14 5 24 14 30 26-26-13-52-16-76-18-14-12-22-30-20-58Z" />
        </g>

        {/* Urutan gambar: paru, pencernaan (hati menutup dasar paru), lalu jantung di antara kedua paru. */}
        <g {...part("lungs")}>
          <image href="/organs/lungs.svg" x="125" y="166" width="150" height="144" />
        </g>
        <g {...part("gut")}>
          {/* satu gambar utuh (hati, lambung, usus) dipotong dari leher ke bawah, kerongkongan di garis tengah */}
          <svg x="142" y="298" width="118" height="235" viewBox="6 266 148 295">
            <image href="/organs/digestive.svg" x="0" y="0" width="153.146" height="561.071" />
          </svg>
        </g>
        <g {...part("heart")}>
          <circle className="ring" cx="203" cy="272" r="34" />
          <image href="/organs/heart.svg" x="173" y="232" width="62" height="78" />
        </g>
        <g {...part("brain")}>
          <image href="/organs/brain.svg" x="156" y="18" width="88" height="88" />
        </g>
      </svg>

      <svg className="ecg" viewBox="0 0 300 40" aria-hidden="true">
        <path pathLength="100" d="M0 22h40l8-6 8 6h14l8-18 10 34 8-16h30l8-6 8 6h40l8-18 10 34 8-16h90" />
      </svg>

      <div className="organ-tabs">
        {(Object.keys(NAMES) as Organ[]).map((o) => (
          <button key={o} type="button" aria-pressed={organ === o} className={hot(o) ? "hot" : ""} onClick={() => setPicked(o)}>
            {NAMES[o]}
          </button>
        ))}
      </div>
      <p className="organ-note" aria-live="polite">
        <b>{NAMES[organ]}.</b> {hot(organ) ? HOT[organ] : mood === "netral" ? CALM[organ] : "Not the main focus for this mood."}
      </p>
      <small>
        An illustration of how feelings can show up in a body. It does not measure yours.
        <br />
        Organ art adapted from <a href="https://smart.servier.com" target="_blank" rel="noreferrer">Servier Medical Art</a>,{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>.
      </small>
    </div>
  );
}
