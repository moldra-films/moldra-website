import { NextResponse } from "next/server";
import { getAuth, unauthorized } from "@/lib/apiAuth";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { parseChanges, saveRows } from "@/lib/saveRows";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = await getAuth(request);
  if (!auth) return unauthorized();
  try {
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    const mapped = (data || []).map((client: any) => {
      let logoUrl = client.logo_url || client.logoUrl || "";
      let actualNotes = client.notes || "";
      if (!logoUrl && typeof actualNotes === "string" && actualNotes.startsWith("{") && actualNotes.includes("logoUrl")) {
        try {
          const parsed = JSON.parse(actualNotes);
          logoUrl = parsed.logoUrl || "";
          actualNotes = parsed.notes || "";
        } catch {}
      }
      return {
        id: client.id,
        name: client.name,
        company: client.company,
        logoUrl: logoUrl,
        cnpj: client.cnpj,
        email: client.email,
        whatsapp: client.whatsapp,
        address: client.address,
        projectsCount: Number(client.projects_count || 0),
        totalValue: Number(client.total_value || 0),
        responsible: client.responsible,
        notes: actualNotes,
      };
    });

    // Non-admin users only ever see their own client record.
    const visible = auth.isAdmin
      ? mapped
      : mapped.filter((c: any) => String(c.email || "").toLowerCase() === auth.email);

    return NextResponse.json(visible, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("Error reading clients from Supabase:", error);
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


    // 2. Insert new clients
    if (items.length > 0 || changes.remove.length > 0) {
      const insertRowsWithLogo = items.map((client: any) => ({
        id: client.id,
        name: client.name,
        company: client.company,
        cnpj: client.cnpj,
        email: client.email,
        whatsapp: client.whatsapp,
        address: client.address,
        projects_count: client.projectsCount || 0,
        total_value: client.totalValue || 0,
        responsible: client.responsible,
        notes: client.logoUrl ? JSON.stringify({ notes: client.notes || "", logoUrl: client.logoUrl }) : (client.notes || ""),
        logo_url: client.logoUrl || null,
      }));

      try {
        await saveRows("clients", insertRowsWithLogo, changes.remove);
      } catch (insertError) {
        // Fallback without logo_url column if schema doesn't have it yet
        console.warn("Retrying client insert without logo_url column:", insertError);
        const fallbackRows = items.map((client: any) => ({
          id: client.id,
          name: client.name,
          company: client.company,
          cnpj: client.cnpj,
          email: client.email,
          whatsapp: client.whatsapp,
          address: client.address,
          projects_count: client.projectsCount || 0,
          total_value: client.totalValue || 0,
          responsible: client.responsible,
          notes: client.logoUrl ? JSON.stringify({ notes: client.notes || "", logoUrl: client.logoUrl }) : (client.notes || ""),
        }));
        await saveRows("clients", fallbackRows, changes.remove);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error writing clients to Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
