import { NextResponse } from "next/server";
import { emailTeam } from "@/lib/teamEmail";
import { supabase } from "@/lib/supabaseServer";
import { approvalRows, fromRow, isExpired, Proposal } from "@/lib/proposals";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers });
const notFound = () => reply({ error: "Link inválido." }, 404);
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Manaus" });

/** The client's side of a proposal link: knowing the token is the permission. Drafts stay hidden. */
async function load(token: string): Promise<Proposal | null> {
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return null;
  const { data, error } = await supabase.from("proposals").select("*").eq("token", token).neq("status", "draft").maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const proposal = await load((await params).token);
    if (!proposal) return notFound();
    // Internal ids stay on the server
    const { id: _id, leadId: _leadId, token: _token, ...visible } = proposal;
    return reply({ ...visible, expired: proposal.status === "sent" && isExpired(proposal, today()) });
  } catch (error: any) {
    console.error("Proposal link error:", error?.message || error);
    return reply({ error: "Não foi possível abrir a proposta." }, 500);
  }
}

/** Body: { action: "approve", name, document, accept: true } or { action: "decline" }. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const proposal = await load((await params).token);
    if (!proposal) return notFound();
    const body = await request.json();

    if (body?.action === "decline") {
      const { data: declined, error } = await supabase.from("proposals").update({ status: "declined" }).eq("id", proposal.id).eq("status", "sent").select("id");
      if (error) throw error;
      if (declined?.length) await emailTeam("Proposta recusada", `A proposta "${proposal.title}" para ${proposal.clientName} foi recusada.`);
      return reply({ success: true });
    }

    const name = String(body?.name || "").trim().slice(0, 120);
    const document = String(body?.document || "").trim().slice(0, 30);
    const digits = document.replace(/\D/g, "").length;
    if (body?.action !== "approve" || body?.accept !== true || !name || (digits !== 11 && digits !== 14)) {
      return reply({ error: "Informe nome, CPF ou CNPJ válido e marque o aceite." }, 400);
    }
    if (isExpired(proposal, today())) return reply({ error: "Esta proposta venceu. Peça uma nova." }, 409);

    // Claim it first, so two clicks can never create two projects
    const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
    const { data: claimed, error: claimError } = await supabase
      .from("proposals")
      .update({ status: "approved", approved_at: new Date().toISOString(), approved_name: name, approved_document: document, approved_ip: ip })
      .eq("id", proposal.id)
      .eq("status", "sent")
      .select("id");
    if (claimError) throw claimError;
    if (!claimed?.length) return reply({ error: "Esta proposta já foi respondida." }, 409);

    const rows = approvalRows({ ...proposal, approvedDocument: document }, today(), Date.now());
    try {
      const project = await supabase.from("projects").insert(rows.project);
      if (project.error) throw project.error;
      if (rows.transactions.length) {
        const payments = await supabase.from("transactions").insert(rows.transactions);
        if (payments.error) throw payments.error;
      }
    } catch (error) {
      // Undo, so the client can try again and nothing is left half done
      await supabase.from("projects").delete().eq("id", rows.project.id);
      await supabase.from("proposals").update({ status: "sent", approved_at: null }).eq("id", proposal.id);
      throw error;
    }

    // From here on the approval stands; these are conveniences
    const extras = await Promise.allSettled([
      supabase.from("proposals").update({ project_id: rows.project.id }).eq("id", proposal.id),
      supabase.from("notifications").insert(rows.notification),
      proposal.leadId ? supabase.from("leads").update({ stage: "Fechado" }).eq("id", proposal.leadId) : null,
      addClientIfNew(proposal.email, rows.client),
    ]);
    for (const extra of extras) {
      if (extra.status === "rejected") console.error("Proposal approval follow-up failed:", extra.reason);
      else if (extra.value?.error) console.error("Proposal approval follow-up failed:", extra.value.error);
    }
    await emailTeam("Proposta aprovada", `${name} aprovou a proposta "${proposal.title}" de ${proposal.clientName}.`);
    return reply({ success: true });
  } catch (error: any) {
    console.error("Proposal approval error:", error?.message || error);
    return reply({ error: "Não foi possível registrar a resposta. Tente de novo." }, 500);
  }
}

async function addClientIfNew(email: string, client: Record<string, unknown>) {
  const { data, error } = await supabase.from("clients").select("email, company");
  if (error) return { error };
  const known = (data || []).some(
    (c: any) =>
      (email && String(c.email || "").toLowerCase() === email.toLowerCase()) ||
      String(c.company || "").toLowerCase() === String(client.company).toLowerCase()
  );
  return known ? null : supabase.from("clients").insert(client);
}
