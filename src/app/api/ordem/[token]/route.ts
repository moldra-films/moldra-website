import { NextResponse } from "next/server";
import { emailTeam } from "@/lib/teamEmail";
import { supabase } from "@/lib/supabaseServer";
import { fromRow, slotOf } from "@/lib/callSheets";

export const dynamic = "force-dynamic";

const invalid = () => NextResponse.json({ error: "Link inválido." }, { status: 404 });
const fail = (error: { message: string }) => {
  console.error("Call sheet error:", error.message);
  return NextResponse.json({ error: "Não foi possível agora. Tente de novo." }, { status: 500 });
};

const find = (token: string) =>
  supabase.from("call_sheets").select("*, call_sheet_replies(name, answer, slot)").eq("token", token).maybeSingle();

type Context = { params: Promise<{ token: string }> };

/** Public: whoever has the link reads that one call sheet. */
export async function GET(_request: Request, { params }: Context) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return invalid();

  const { data, error } = await find(token);
  if (error) return fail(error);
  if (!data) return invalid();
  const { id: _id, token: _token, projectId: _project, ...sheet } = fromRow(data);
  return NextResponse.json(sheet, { headers: { "Cache-Control": "no-store" } });
}

/** A person on the crew list says if they are coming: `{ name, answer: "yes" | "no" }`. */
export async function POST(request: Request, { params }: Context) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return invalid();

  const body = await request.json().catch(() => ({}));
  const answer = body?.answer;
  if (answer !== "yes" && answer !== "no") return NextResponse.json({ error: "Resposta inválida." }, { status: 400 });

  const { data, error } = await find(token);
  if (error) return fail(error);
  if (!data) return invalid();

  const sheet = fromRow(data);
  const person = sheet.crew.find((c) => c.name === body?.name);
  if (!person) return NextResponse.json({ error: "Este nome não está mais na equipe." }, { status: 404 });

  const { error: saveError } = await supabase.from("call_sheet_replies").upsert(
    { sheet_id: sheet.id, name: person.name, answer, slot: slotOf(sheet, person), replied_at: new Date().toISOString() },
    { onConflict: "sheet_id,name" },
  );
  if (saveError) return fail(saveError);
  if (answer === "no") await emailTeam("Alguém da equipe não vai", `${person.name} avisou que não vai em "${sheet.title}" (${sheet.shootDate.split("-").reverse().join("/")}).`);
  return NextResponse.json({ success: true });
}
