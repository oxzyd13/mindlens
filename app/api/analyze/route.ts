import { NextResponse } from "next/server";
import { analyze, HOTLINE, type Analysis } from "@/lib/analysis";
import { aiEnabled, readWithAI } from "@/lib/llm";

export const dynamic = "force-dynamic";

type Body = { text?: string };

// dipakai UI untuk memberi tahu user sebelum tulisannya dikirim
export function GET() {
  return NextResponse.json({ ai: aiEnabled() });
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  const text = String(body?.text ?? "").trim();
  if (text.length < 5) {
    return NextResponse.json({ error: "Write at least a few words first." }, { status: 400 });
  }
  if (text.length > 4000) {
    return NextResponse.json({ error: "Keep your entry under 4000 characters." }, { status: 400 });
  }

  const local: Analysis = analyze(text);
  // Risiko yang sudah terdeteksi lokal dijawab langsung, tanpa menunggu atau mengirim ke AI.
  const ai = local.riskLevel === "urgent" ? null : await readWithAI(text, local);
  const analysis = ai ?? local;

  return NextResponse.json({
    ...analysis,
    hotline: analysis.riskLevel === "urgent" ? HOTLINE : null,
    engine: ai ? "ai" : "local",
  });
}
