// Koreksi user dan peta pemicu. Semua dihitung di perangkat.
import { phrasePattern, SUGGESTIONS, type Category } from "./analysis";

export type Fixes = Record<string, string>; // frasa -> kategori, "netral" = bukan perasaan

type Reading = {
  dominant: string;
  reasons: string[];
  evidence: { phrase: string; category: string }[];
  suggestions: string[];
};

export function applyFixes<T extends Reading>(r: T, fixes: Fixes): T {
  const changed = r.evidence.filter((e) => Object.prototype.hasOwnProperty.call(fixes, e.phrase.toLowerCase()));
  if (changed.length === 0) return r;
  const evidence = r.evidence
    .map((e) => ({ ...e, category: fixes[e.phrase.toLowerCase()] ?? e.category }))
    .filter((e) => e.category !== "netral");
  const counts: Record<string, number> = {};
  for (const e of evidence) counts[e.category] = (counts[e.category] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(counts));
  const dominant =
    top === 0 ? "netral" : counts[r.dominant] === top ? r.dominant : Object.keys(counts).find((k) => counts[k] === top)!;
  return {
    ...r,
    evidence,
    dominant,
    suggestions: SUGGESTIONS[dominant as Category],
    reasons: [
      `Your corrections changed this reading (${changed.map((e) => `"${e.phrase}"`).join(", ")}).`,
      top === 0 ? "No feeling words are left, so it reads as neutral." : `${top} of the ${evidence.length} remaining signals point here.`,
    ],
  };
}

const TOPICS: Record<string, string[]> = {
  School: ["school", "exam", "homework", "class", "test", "assignment", "teacher", "grade", "sekolah", "ujian", "tugas", "guru", "kelas"],
  Family: ["family", "mom", "dad", "parent", "brother", "sister", "keluarga", "mama", "papa", "ibu", "ayah", "ortu", "kakak", "adik"],
  Friends: ["friend", "classmate", "teman", "temen", "sahabat"],
  Work: ["work", "job", "boss", "shift", "kerja", "kerjaan", "kantor"],
  Sleep: ["sleep", "insomnia", "awake", "tidur", "begadang"],
  Money: ["money", "bill", "rent", "uang", "duit", "bayaran"],
  Romance: ["boyfriend", "girlfriend", "crush", "breakup", "pacar", "gebetan", "mantan"],
};

export function topicMap(entries: { text: string; dominant: string }[]) {
  return Object.entries(TOPICS)
    .map(([topic, words]) => {
      const hits = entries.filter((e) => words.some((w) => e.text.search(phrasePattern(w)) !== -1));
      const moods: Record<string, number> = {};
      for (const h of hits) moods[h.dominant] = (moods[h.dominant] ?? 0) + 1;
      const [mood, count] = Object.entries(moods).sort((a, b) => b[1] - a[1])[0] ?? ["netral", 0];
      return { topic, total: hits.length, mood, count };
    })
    .filter((t) => t.total >= 2) // satu tulisan belum jadi pola
    .sort((a, b) => b.total - a.total);
}
