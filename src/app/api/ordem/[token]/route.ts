import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";
import { fromRow } from "@/lib/callSheets";

export const dynamic = "force-dynamic";

/** Public: whoever has the link reads that one call sheet. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invalid = NextResponse.json({ error: "Link inválido." }, { status: 404 });
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return invalid;

  const { data, error } = await supabase.from("call_sheets").select("*").eq("token", token).maybeSingle();
  if (error) {
    console.error("Call sheet error:", error.message);
    return NextResponse.json({ error: "Não foi possível abrir agora." }, { status: 500 });
  }
  if (!data) return invalid;
  const { id: _id, token: _token, projectId: _project, ...sheet } = fromRow(data);
  return NextResponse.json(sheet, { headers: { "Cache-Control": "no-store" } });
}
