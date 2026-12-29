import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";
import { getAuth, unauthorized, forbidden, type AuthContext } from "@/lib/apiAuth";
import { emailTeam } from "@/lib/teamEmail";
import { ownedProjectFilter } from "@/lib/ownedProjects";
import { rounds, versionNumber, Version } from "@/lib/revisions";

export const dynamic = "force-dynamic";

const fail = (error: any) => {
  console.error("Project versions error:", error?.message || error);
  return NextResponse.json({ error: "Erro no histórico de versões." }, { status: 500 });
};
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** The project (if the caller may see it) with its history. The cut on screen is always listed. */
async function load(auth: AuthContext, projectId: number) {
  if (!Number.isSafeInteger(projectId) || projectId <= 0) return null;
  const { data: project, error } = await supabase
    .from("projects")
    .select("id, name, client_name, video_url, version, revision_limit")
    .eq("id", projectId)
    .maybeSingle();
  if (error) throw error;
  if (!project || (!auth.isAdmin && !(await ownedProjectFilter(auth))(project.client_name))) return null;

  const rows = await supabase.from("project_versions").select("*").eq("project_id", projectId).order("number");
  if (rows.error) throw rows.error;
  const versions: Version[] = (rows.data || []).map((v: any) => ({
    number: v.number,
    videoUrl: v.video_url,
    note: v.note,
    createdAt: v.created_at,
    changesRequestedAt: v.changes_requested_at,
  }));
  const current = versionNumber(project.version);
  if (project.video_url && !versions.some((v) => v.number === current)) {
    versions.push({ number: current, videoUrl: project.video_url, note: "", createdAt: null, changesRequestedAt: null });
  }
  return { project, versions, current, limit: Number(project.revision_limit ?? 2) };
}

export async function GET(request: Request) {
  const auth = await getAuth(request);
  if (!auth) return unauthorized();
  try {
    const found = await load(auth, Number(new URL(request.url).searchParams.get("projectId")));
    if (!found) return bad("Projeto não encontrado.", 404);
    return NextResponse.json({ versions: found.versions, limit: found.limit, current: found.current });
  } catch (error) {
    return fail(error);
  }
}

/**
 * `publish` (team): a new version becomes the cut on screen.
 * `request-changes` (client or team): the current version spends one round.
 * `limit` (team): how many rounds are included.
 */
export async function POST(request: Request) {
  const auth = await getAuth(request);
  if (!auth) return unauthorized();
  try {
    const body = await request.json().catch(() => ({}));
    const action = body?.action;
    if (action !== "request-changes" && !auth.isAdmin) return forbidden();

    const found = await load(auth, Number(body?.projectId));
    if (!found) return bad("Projeto não encontrado.", 404);
    const { project, versions, current, limit } = found;

    if (action === "limit") {
      const value = Math.min(20, Math.max(0, Math.floor(Number(body?.limit) || 0)));
      const { error } = await supabase.from("projects").update({ revision_limit: value }).eq("id", project.id);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    // The cut on screen may predate the history: record it before anything happens to it
    const onScreen = versions.find((v) => v.number === current);
    if (onScreen) {
      const { error } = await supabase
        .from("project_versions")
        .upsert({ project_id: project.id, number: current, video_url: onScreen.videoUrl }, { onConflict: "project_id,number", ignoreDuplicates: true });
      if (error) throw error;
    }

    if (action === "publish") {
      const videoUrl = String(body?.videoUrl || "");
      if (!/^https:\/\//.test(videoUrl)) return bad("Vídeo inválido.");
      const number = versions.length ? Math.max(current, ...versions.map((v) => v.number)) + 1 : current + 1;
      const added = await supabase
        .from("project_versions")
        .insert({ project_id: project.id, number, video_url: videoUrl, note: String(body?.note || "").trim().slice(0, 500) });
      if (added.error) throw added.error;
      const { error } = await supabase
        .from("projects")
        .update({ video_url: videoUrl, version: `v${number}`, status: "Aprovação" })
        .eq("id", project.id);
      if (error) throw error;
      return NextResponse.json({ success: true, version: `v${number}` });
    }

    if (action === "request-changes") {
      if (!onScreen) return bad("Ainda não há uma versão para ajustar.");
      // Only the first request on a version counts, however many times the button is pressed
      const { data, error } = await supabase
        .from("project_versions")
        .update({ changes_requested_at: new Date().toISOString() })
        .eq("project_id", project.id)
        .eq("number", current)
        .is("changes_requested_at", null)
        .select("number");
      if (error) throw error;

      if (data?.length && !auth.isAdmin) {
        const { extra } = rounds([...versions.filter((v) => v.number !== current), { changesRequestedAt: "now" }], limit);
        const time = new Date().toLocaleString("pt-BR", { timeZone: "America/Manaus", dateStyle: "short", timeStyle: "short" });
        const notice = await supabase.from("notifications").insert({
          id: Date.now(),
          title: extra ? "Cliente pediu ajuste além do combinado" : "Cliente pediu ajustes",
          description: `${project.name} (v${current}).`,
          time,
          unread: true,
          type: "task",
        });
        if (notice.error) console.error("Error notifying the team:", notice.error.message);
        await emailTeam(extra ? "Cliente pediu ajuste além do combinado" : "Cliente pediu ajustes", `${project.name} (v${current}).`);
      }
      return NextResponse.json({ success: true });
    }

    return bad("Ação inválida.");
  } catch (error) {
    return fail(error);
  }
}
