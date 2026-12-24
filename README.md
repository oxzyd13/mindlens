# MindLens 🔍🧠

A journaling app with **transparent** emotional analysis. Built for **United Hacks V8** (Jan 2027) and designed to be reused for **LUNATHON 2027** and the **DOAI National AI Challenge**.

## The premise

Mental-health chatbots are usually black boxes: the user only sees an answer, with no idea why. MindLens flips that — every analysis always shows:

1. **The dominant state** (stress / burnout / anxiety / sadness / loneliness / neutral)
2. **The reasoning** — how the system reached its conclusion
3. **Word evidence** — the exact phrases from the user's entry that triggered the analysis
4. **A safety layer** — risk-phrase detection → shows the Indonesian hotline (119 ext. 8) BEFORE any AI answer
5. **A clear disclaimer** — not a diagnosis, a mirror for self-awareness

The interpretability concept is adapted from [MentalLLaMA](https://github.com/SteveKGYang/MentalLLaMA) (WWW 2024) and the [EmoLLM](https://github.com/SmartFlowAI/EmoLLM) pipeline, scaled down to a student-sized project.

## Tech

- **Next.js 14** (App Router) + TypeScript + React
- Local analysis engine (`lib/analysis.ts`): Indonesian lexicon (including slang: "capek banget", "mentok", "gak berharga") + scoring + risk detection
- **Works with no API key at all** — AI is optional. History is stored in the device's `localStorage` (privacy by design)
- Ready to extend: `app/api/analyze/route.ts` can add an LLM (Gemini/OpenRouter) with the local engine as a transparent fallback
- Animated **body map** (`app/BodyMap.tsx`): organs react to the dominant mood; artwork adapted from Servier Medical Art (CC BY-SA)
- User corrections (`lib/insights.ts`): tap a wrong evidence word and the lens updates — locally

## Running

```bash
npm install
npm run dev      # http://localhost:3000
# or
npm run build && npm run start
```

Optional AI: copy `.env.example` to `.env` and fill in `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`. Without them the app still works fully offline.

## Academic honesty (for the AI-use statement)

- Interpretability concept: inspired by MentalLLaMA, listed as a reference
- An AI assistant was used to speed up writing the code; the lexicon logic, categories, and safety flow were designed and tested manually
- The local engine was verified with 3 cases (stress, risk, neutral)

## TODO (post-hackathon)

- [ ] Weekly mood chart (not just a list)
- [ ] Data export (users own their data)
