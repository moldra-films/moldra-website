import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { UUID_RE } from "@/lib/photoOrders";
import { editableRow, fromRow } from "@/lib/callSheets";

export const dynamic = "force-dynamic";

const fail = (error: any) => {
  console.error("Call sheets error:", error?.message || error);
  return NextResponse.json({ error: "Erro na ordem do dia." }, { status: 500 });
};
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { data, error } = await supabase.from("call_sheets").select("*, call_sheet_replies(name, answer, slot)").order("shoot_date", { ascending: false });
    if (error) throw error;
    return NextResponse.json((data || []).map(fromRow));
  } catch (error) {
    return fail(error);
  }
}

/** Creates (no id) or updates a call sheet. The link stays the same. */
export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const body = await request.json();
    const id = String(body?.id || "");
    if (id && !UUID_RE.test(id)) return bad("Ordem do dia inválida.");

    const row = editableRow(body);
    if (!row.title || !row.shoot_date) return bad("Informe o título e a data.");

    const query = id
      ? supabase.from("call_sheets").update(row).eq("id", id)
      : supabase.from("call_sheets").insert({ ...row, token: randomBytes(24).toString("base64url") });
    const { data, error } = await query.select("*").maybeSingle();
    if (error) throw error;
    if (!data) return bad("Ordem do dia não encontrada.", 404);
    return NextResponse.json(fromRow(data));
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!UUID_RE.test(id)) return bad("Ordem do dia inválida.");
    const { error } = await supabase.from("call_sheets").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
