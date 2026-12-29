import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { FinanceDb } from "@/lib/db/financeDb";
import { newCost } from "@/lib/projectProfit";

export const dynamic = "force-dynamic";

// A project cost is an ordinary expense with a project: it also shows up in the finance screen.
const fail = (error: any) => {
  console.error("Project costs error:", error?.message || error);
  return NextResponse.json({ error: "Erro nos custos do projeto." }, { status: 500 });
};
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { data, error } = await supabase.from("transactions").select("*").not("project_id", "is", null).order("date");
    if (error) throw error;
    return NextResponse.json(
      (data || []).map((t: any) => ({
        id: t.id,
        projectId: Number(t.project_id),
        category: t.category,
        description: t.description,
        value: Number(t.value) || 0,
        date: t.date,
        paid: t.status === "Pago",
      })),
    );
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const row = newCost(await request.json());
    if (!row) return bad("Informe o valor e a data.");

    const { data: last, error: readError } = await supabase.from("transactions").select("id").order("id", { ascending: false }).limit(1);
    if (readError) throw readError;
    const { error } = await supabase.from("transactions").insert({ id: Number(last?.[0]?.id || 0) + 1, ...row });
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isSafeInteger(id) || id <= 0) return bad("Custo inválido.");
    // Only project costs can be removed here
    const { data, error } = await supabase.from("transactions").delete().eq("id", id).not("project_id", "is", null).select("id");
    if (error) throw error;

    // The finance screen may have saved its own copy of the expense
    if (data?.length) {
      const finance = await FinanceDb.load(true);
      const kept = (finance.transactions || []).filter((t: any) => t.id !== `supa-${id}`);
      if (kept.length !== (finance.transactions || []).length) {
        finance.transactions = kept;
        await FinanceDb.save(finance);
      }
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
