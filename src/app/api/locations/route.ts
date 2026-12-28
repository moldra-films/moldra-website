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
      .from("locations")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    const mapped = (data || []).map((loc: any) => ({
      id: loc.id,
      name: loc.name,
      address: loc.address,
      rate: Number(loc.rate || 0),
      status: loc.status,
      contact: loc.contact,
    }));

    return NextResponse.json(mapped, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("Error reading locations from Supabase:", error);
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


    // 2. Insert new locations
    if (items.length > 0 || changes.remove.length > 0) {
      const insertRows = items.map((loc: any) => ({
        id: loc.id,
        name: loc.name,
        address: loc.address,
        rate: loc.rate || 0,
        status: loc.status,
        contact: loc.contact,
      }));

      await saveRows("locations", insertRows, changes.remove);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error writing locations to Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
