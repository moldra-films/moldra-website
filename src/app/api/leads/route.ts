import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { parseChanges, saveRows } from "@/lib/saveRows";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    const mapped = (data || []).map((lead: any) => ({
      id: lead.id,
      name: lead.name,
      company: lead.company,
      email: lead.email,
      whatsapp: lead.whatsapp,
      projectType: lead.project_type,
      value: Number(lead.value || 0),
      stage: lead.stage,
      details: lead.details,
      source: lead.source || "",
      nextContact: lead.next_contact || "",
      lostReason: lead.lost_reason || "",
    }));

    return NextResponse.json(mapped, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("Error reading leads from Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const body = await request.json();

    const changes = parseChanges(body);
    if (!changes) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const items = changes.upsert;


    // 2. Insert new leads
    if (items.length > 0 || changes.remove.length > 0) {
      const insertRows = items.map((lead: any) => ({
        id: lead.id,
        name: lead.name,
        company: lead.company,
        email: lead.email,
        whatsapp: lead.whatsapp,
        project_type: lead.projectType,
        value: lead.value,
        stage: lead.stage,
        details: lead.details,
        source: lead.source || null,
        next_contact: lead.nextContact || null,
        lost_reason: lead.lostReason || null,
      }));

      await saveRows("leads", insertRows, changes.remove);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error writing leads to Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
