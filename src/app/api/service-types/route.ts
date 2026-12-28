import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { parseChanges, saveServiceTypes } from "@/lib/saveRows";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { data, error } = await supabase
      .from("service_types")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    const mapped = (data || []).map((item: any) => item.name);

    return NextResponse.json(mapped, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("Error reading service-types from Supabase:", error);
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

    await saveServiceTypes(changes.upsert, changes.remove);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error writing service-types to Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
