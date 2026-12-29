import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { UUID_RE } from "@/lib/photoOrders";
import { editableRow, fromRow } from "@/lib/proposals";

export const dynamic = "force-dynamic";

const fail = (error: any) => {
  console.error("Proposals error:", error?.message || error);
  return NextResponse.json({ error: error?.message || "Erro nas propostas." }, { status: 500 });
};
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { data, error } = await supabase.from("proposals").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json((data || []).map(fromRow));
  } catch (error) {
    return fail(error);
  }
}

/** Creates (no id) or updates a proposal. `{ id, send: true }` only marks it as sent. */
export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const body = await request.json();
    const id = String(body?.id || "");
    if (id && !UUID_RE.test(id)) return bad("Proposta inválida.");

    if (body?.send) {
      const { error } = await supabase.from("proposals").update({ status: "sent" }).eq("id", id).eq("status", "draft");
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    const row = editableRow(body);
    if (!row.client_name || !row.title || row.items.length === 0) return bad("Informe o cliente, o título e pelo menos um item.");

    // An approved proposal is what the client signed: it can no longer change
    const query = id
      ? supabase.from("proposals").update({ ...row, status: "draft" }).eq("id", id).neq("status", "approved")
      : supabase.from("proposals").insert({ ...row, token: randomBytes(24).toString("base64url") });
    const { data, error } = await query.select("*").maybeSingle();
    if (error) throw error;
    if (!data) return bad("Uma proposta aprovada não pode ser alterada.", 409);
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
    if (!UUID_RE.test(id)) return bad("Proposta inválida.");
    const { error } = await supabase.from("proposals").delete().eq("id", id).neq("status", "approved");
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
