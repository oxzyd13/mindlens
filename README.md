# MindLens 🔍🧠

Jurnal curhat dengan analisis **transparan**. Dibuat untuk **United Hacks V8** (Jan 2027), dirancang agar konsep yang sama bisa dipakai ulang untuk **LUNATHON 2027** dan **DOAI National AI Challenge**.

## Premis

Chatbot mental health biasanya jadi "kotak hitam": user cuma lihat jawaban, tanpa tahu mengapa. MindLens membalik itu — setiap analisis selalu menampilkan:

1. **Kondisi dominan** (stres / burnout / cemas / sedih / kesepian / netral)
2. **Alasan** — mengapa sistem sampai pada kesimpulan itu
3. **Bukti kata** — frasa persis dari tulisan user yang memicu analisis
4. **Safety layer** — deteksi frasa risiko → tampilkan hotline Indonesia (119 ext. 8) SEBELUM jawaban AI
5. **Disclaimer** jelas: bukan diagnosis, cermin kesadaran diri

Konsep interpretable ini diadopsi dari riset [MentalLLaMA](https://github.com/SteveKGYang/MentalLLaMA) (WWW 2024) dan pipeline [EmoLLM](https://github.com/SmartFlowAI/EmoLLM), diskalakan ke ukuran proyek pelajar.

## Teknologi

- **Next.js 14** (App Router) + TypeScript + React
- Engine analisis lokal (`lib/analysis.ts`): lexicon bahasa Indonesia (termasuk slang: "capek banget", "mentok", "gak berharga") + scoring + risk detection
- **Tanpa API key pun jalan** — AI bersifat opsional. Riwayat tersimpan di `localStorage` perangkat user (privacy by design)
- Siap ditingkatkan: `app/api/analyze/route.ts` bisa ditambah LLM (OpenRouter/Gemini) dengan engine lokal sebagai fallback transparan

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:3000
# atau
npm run build && npm run start
```

## Struktur

```
lib/analysis.ts          # engine: lexicon, scoring, reasons, risk detection
app/api/analyze/route.ts # POST /api/analyze → JSON analisis + hotline bila urgent
app/page.tsx             # UI: jurnal, hasil transparan, peta mood mingguan
app/globals.css          # tema tenang (terang + gelap otomatis)
```

## Kejujuran akademik (untuk pengisian pernyataan AI)

- Konsep interpretable: terinspirasi MentalLLaMA — dicantumkan sebagai referensi
- AI assistant dipakai untuk mempercepat penulisan kode; logika lexicon, kategori, dan safety flow dirancang & diuji manual
- Engine lokal diuji dengan 3 kasus (stres, risiko, netral) — semua terverifikasi

## TODO (post-hackathon)

- [ ] Hook LLM opsional via env var untuk analisis yang lebih kaya
- [ ] Grafik mood mingguan (bukan hanya daftar)
- [ ] Ekspor data (user punya datanya sendiri)

## Credits

Organ illustrations adapted (resized, recolored, animated) from [Servier Medical Art](https://smart.servier.com), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), obtained via [bioicons](https://github.com/duerrsimon/bioicons).

## AI reading (optional)

Copy `.env.example` to `.env.local` and fill in `LLM_API_KEY` and `LLM_MODEL` (any OpenAI-compatible API; OpenRouter by default). Restart the server.

- With AI on, journal entries are sent to that provider.
- Entries flagged by the local risk list are never sent.
- AI quotes that do not appear in the entry are discarded.
- If the AI call fails, the local word matcher answers instead.

## Features

- Correctable lens: tap a highlighted word to say what it means for you. Saved on the device and applied to later entries. It never changes risk detection.
- Trigger map: which topics come up with which moods (two entries or more).
- Counselor summary: you pick what is included, then print or copy.
- Voice journaling through the browser speech API (support varies; audio may be processed by the browser vendor).
