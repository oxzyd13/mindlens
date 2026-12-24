// MindLens analysis engine.
// Fully local + explainable: every conclusion lists the exact evidence (matched
// phrases) so the user can see WHY the system thinks what it thinks.
// If OPENROUTER_API_KEY (or GEMINI_API_KEY) is set, route.ts can enrich the
// result with an LLM; this engine stays the transparent fallback.

export type Category =
  | "stres"
  | "burnout"
  | "cemas"
  | "sedih"
  | "kesepian"
  | "netral";

export type Evidence = { phrase: string; category: Category };

export type Analysis = {
  categories: { name: Category; score: number }[];
  dominant: Category | null;
  reasons: string[];
  evidence: Evidence[];
  riskLevel: "none" | "watch" | "urgent";
  riskEvidence: string[];
  suggestions: string[];
  disclaimer: string;
};

const LEXICON: Record<Exclude<Category, "netral">, string[]> = {
  stres: [
    "stressed", "stressful", "pressure", "overwhelmed", "too much work", "exam", "homework piling", "so much to do", "no time", "behind on", "bad grade",
    "stres", "stress", "tekanan", "deadline", "tugas numpuk", "ujian",
    "dikejar", "nggak sempat", "ga sempat", "gak sempat", "capai banget",
    "remed", "nilai jelek", "kejar target",
  ],
  burnout: [
    "exhausted", "so tired", "tired", "drained", "burned out", "burnt out", "no motivation", "unmotivated", "can't keep up", "cant keep up", "like a robot", "fed up",
    "capek banget", "capek", "lelah", "burnout", "nggak ada semangat",
    "ga ada semangat", "gak ada semangat", "malas semua", "mentok",
    "nggak kuat lagi", "ga kuat lagi", "gak kuat lagi", "jadi robot",
  ],
  cemas: [
    "anxious", "anxiety", "worried", "worry", "scared", "afraid", "nervous", "panic", "overthink", "can't stop thinking", "cant stop thinking", "on edge",
    "cemas", "khawatir", "takut", "overthinking", "over thinking",
    "bingung mau gimana", "deg-degan", "deg degan", "panik", "waswas",
    "pikiran negatif terus",
  ],
  sedih: [
    "sad", "unhappy", "crying", "cried", "cry", "empty", "disappointed", "heartbroken", "miserable", "worthless", "regret", "lost someone", "feeling down",
    "sedih", "nangis", "menangis", "hampa", "kecewa", "kehilangan",
    "nggak berharga", "ga berharga", "gak berharga", "menyesal",
    "nggak semangat hidup", "breakdown",
  ],
  kesepian: [
    "lonely", "alone", "no friends", "nobody cares", "no one cares", "left out", "isolated", "ignored", "no one to talk to",
    "kesepian", "sendiri terus", "gak punya teman", "ga punya teman",
    "nggak punya teman", "disingkirkan", "gak ada yang peduli",
    "ga ada yang peduli", "nggak ada yang peduli", "sepi",
  ],
};

const RISK_WORDS = [
  "kill myself", "killing myself", "suicide", "suicidal", "end my life", "ending my life",
  "take my life", "want to die", "wanna die", "wish i was dead", "wish i were dead",
  "better off dead", "better off without me", "hurt myself", "hurting myself", "self harm",
  "self-harm", "cut myself", "no reason to live", "don't want to live", "dont want to live",
  "don't want to be here", "dont want to be here", "can't go on", "cant go on",
  "want to give up", "hopeless", "worthless", "want to disappear",
  "mau berhenti", "putus asa", "capek hidup", "tidak berharga",
  "gak berharga", "ga berharga", "nggak berharga", "menyerah",
  "gak ada gunanya", "ga ada gunanya", "nggak ada gunanya",
  "mending mati", "gak mau hidup", "ga mau hidup", "ingin pergi selamanya",
  "hilang aja", "hilang saja",
  "bunuh diri", "pengen mati", "pengin mati", "ingin mati", "mau mati",
  "akhiri hidup", "mengakhiri hidup",
];

export const SUGGESTIONS: Record<Category, string[]> = {
  stres: [
    "Break your biggest task into three small steps and do just the first one.",
    "Try 25 minutes of focus, then a real 5 minute break.",
  ],
  burnout: [
    "Set aside 30 minutes today with no phone and no tasks.",
    "Protect your sleep tonight. Rest is where recovery starts.",
  ],
  cemas: [
    "Write down three worries, then circle the ones you can actually act on.",
    "Take two minutes of slow breathing before the next thing.",
  ],
  sedih: [
    "Let yourself feel it. Writing this down already counts.",
    "Reach out to one person you trust, even just for small talk.",
  ],
  kesepian: [
    "Send one message to an old friend today. One is enough.",
    "Look for one small club or community you could try this week.",
  ],
  netral: [
    "Keep the habit going. Regular entries make your patterns easier to see.",
    "Note one small thing that went well today.",
  ],
};

const NAME: Record<Category, string> = {
  stres: "stress", burnout: "burnout", cemas: "anxiety",
  sedih: "sadness", kesepian: "loneliness", netral: "neutral",
};

// Cocokkan kata utuh (plus akhiran umum), supaya "sad" tidak kena di "saddle".
export function phrasePattern(phrase: string): RegExp {
  const body = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return new RegExp(`\\b${body}(?:nya|ku|mu|s|ed|ing)?\\b`, "gi");
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ");
}

export function analyze(rawText: string): Analysis {
  const text = normalize(rawText);
  const evidence: Evidence[] = [];
  const counts: Record<Category, number> = {
    stres: 0, burnout: 0, cemas: 0, sedih: 0, kesepian: 0, netral: 0,
  };

  // Frasa terpanjang dulu; bagian yang sudah terpakai ditutup supaya "so tired" tidak dihitung lagi sebagai "tired".
  let rest = text;
  const all = (Object.entries(LEXICON) as [Exclude<Category, "netral">, string[]][])
    .flatMap(([category, words]) => words.map((phrase) => ({ phrase, category })))
    .sort((a, b) => b.phrase.length - a.phrase.length);
  for (const { phrase, category } of all) {
    if (rest.search(phrasePattern(phrase)) === -1) continue;
    rest = rest.replace(phrasePattern(phrase), " | ");
    counts[category] += 1;
    evidence.push({ phrase, category });
  }

  const ranked = (Object.entries(counts) as [Category, number][])
    .sort((a, b) => b[1] - a[1]);
  const dominant = ranked[0][1] > 0 ? ranked[0][0] : "netral";

  const reasons: string[] = [];
  if (dominant !== "netral") {
    const matched = evidence.filter((e) => e.category === dominant);
    reasons.push(
      `Phrases like "${matched.slice(0, 3).map((e) => e.phrase).join('", "')}" appear in your writing, and they are usually linked to ${NAME[dominant]}.`
    );
    reasons.push(
      `${matched.length} of the ${evidence.length} word signals found point to ${NAME[dominant]}. You can check each one in the highlights above.`
    );
  } else {
    reasons.push("No words here point to a particular state, so this reads as neutral.");
    reasons.push("Calm entries are useful too. They show what an ordinary day looks like for you.");
  }

  // Risk detection — checked BEFORE suggestions.
  const riskEvidence = RISK_WORDS.filter((w) => text.includes(w));
  let riskLevel: Analysis["riskLevel"] = "none";
  if (riskEvidence.length > 0) riskLevel = "urgent";
  else if (counts.sedih >= 3 || counts.burnout >= 3) riskLevel = "watch";

  const suggestions = SUGGESTIONS[dominant];

  return {
    categories: ranked.map(([name, score]) => ({ name, score })),
    dominant,
    reasons,
    evidence,
    riskLevel,
    riskEvidence,
    suggestions,
    disclaimer:
      "MindLens is not a diagnostic tool. If what you feel is heavy or keeps going, talk to someone you trust or a mental health professional.",
  };
}

export const HOTLINE =
  "In Indonesia, call 119 ext. 8 (Ministry of Health). Elsewhere, findahelpline.com lists free lines. You can also tell someone you trust right now.";
