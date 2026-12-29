import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";
import { clientActivity } from "@/lib/clientActivity";
import { parseChanges, saveRows } from "@/lib/saveRows";
import { getAuth, unauthorized, type AuthContext } from "@/lib/apiAuth";

// A project belongs to a client user if its clientName matches the user's e-mail
// or the company of their client record (which only an admin can edit). Nothing
// the user can change about their own account is trusted here.
async function ownedProjectFilter(auth: AuthContext) {
  const names = new Set<string>([auth.email]);
  try {
    const { data } = await supabase.from("clients").select("email, company");
    for (const c of data || []) {
      if (String(c.email || "").toLowerCase() === auth.email && c.company) {
        names.add(String(c.company).trim().toLowerCase());
      }
    }
  } catch {}
  return (clientName: unknown) => names.has(String(clientName || "").trim().toLowerCase());
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = await getAuth(request);
  if (!auth) return unauthorized();
  try {
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .order("id", { ascending: true });

    if (error) throw error;

    const mapped = (data || []).map((proj: any) => ({
      id: proj.id,
      name: proj.name,
      clientName: proj.client_name,
      serviceType: proj.service_type,
      dateShoot: proj.date_shoot,
      dateDelivery: proj.date_delivery,
      budget: Number(proj.budget || 0),
      status: proj.status,
      shotList: proj.shot_list || [],
      checklist: proj.checklist || [],
      crew: proj.crew || [],
      location: proj.location,
      references: proj.references,
      comments: proj.comments || [],
      videoUrl: proj.video_url,
      version: proj.version || "v1",
    }));

    let visible = mapped;
    if (!auth.isAdmin) {
      const owns = await ownedProjectFilter(auth);
      visible = mapped.filter((p: any) => owns(p.clientName));
    }

    return NextResponse.json(visible, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    });
  } catch (error: any) {
    console.error("Error reading projects from Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await getAuth(request);
  if (!auth) return unauthorized();
  try {
    const body = await request.json();

    const changes = parseChanges(body);
    if (!changes) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const items = changes.upsert;

    // Client users (client portal) may only comment on / approve their own
    // projects. Never replace the table on their behalf.
    if (!auth.isAdmin) {
      const owns = await ownedProjectFilter(auth);
      let updated = 0;
      for (const proj of items) {
        if (!proj || typeof proj.id !== "number") continue;
        const { data: existing } = await supabase
          .from("projects")
          .select("id, client_name, name, status, comments")
          .eq("id", proj.id)
          .maybeSingle();
        if (!existing || !owns(existing.client_name)) continue;
        const patch: Record<string, unknown> = {};
        if (Array.isArray(proj.comments)) patch.comments = proj.comments;
        // The only status a client may set is the approval of the cut
        if (proj.status === "Concluído") patch.status = proj.status;
        if (Object.keys(patch).length === 0) continue;
        const { error: updateError } = await supabase.from("projects").update(patch).eq("id", proj.id);
        if (updateError) throw updateError;
        updated++;

        const time = new Date().toLocaleString("pt-BR", { timeZone: "America/Manaus", dateStyle: "short", timeStyle: "short" });
        const notices = clientActivity(existing, patch).map((notice, i) => ({ id: Date.now() + i, time, unread: true, ...notice }));
        if (notices.length > 0) {
          // The client's action is already saved; a failed notice must not undo it
          const { error: noticeError } = await supabase.from("notifications").insert(notices);
          if (noticeError) console.error("Error notifying the team:", noticeError);
        }
      }
      return NextResponse.json({ success: true, updated });
    }

    // 2. Insert new projects
    if (items.length > 0 || changes.remove.length > 0) {
      const insertRows = items.map((proj: any) => ({
        id: proj.id,
        name: proj.name,
        client_name: proj.clientName,
        service_type: proj.serviceType,
        date_shoot: proj.dateShoot,
        date_delivery: proj.dateDelivery,
        budget: proj.budget || 0,
        status: proj.status,
        shot_list: proj.shotList || [],
        checklist: proj.checklist || [],
        crew: proj.crew || [],
        location: proj.location,
        references: proj.references,
        comments: proj.comments || [],
        video_url: proj.videoUrl,
        version: proj.version || "v1",
      }));

      await saveRows("projects", insertRows, changes.remove);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error writing projects to Supabase:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
