import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";

// Public form: limit how often one address can post (best effort, per server instance).
const recent = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const hits = (recent.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  hits.push(now);
  if (recent.size > 1000) recent.clear();
  recent.set(ip, hits);
  return hits.length > 5;
}

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Quote request from the public site: saved as a new lead in the admin panel. */
export async function POST(request: Request) {
  try {
    const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
    if (tooMany(ip)) {
      return NextResponse.json({ error: "Muitas tentativas. Aguarde alguns minutos." }, { status: 429 });
    }
    const body = await request.json();
    // Hidden field that people never see; only bots fill it in.
    if (clean(body?.website, 100)) return NextResponse.json({ success: true });

    const name = clean(body?.nome, 120);
    const email = clean(body?.email, 160);
    const whatsapp = clean(body?.telefone, 40);
    const details = clean(body?.mensagem, 3000);
    const projectType = clean(body?.tipoProjeto, 80);
    if (!name || !whatsapp || !details || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Preencha todos os campos obrigatórios." }, { status: 400 });
    }

    const id = Date.now();
    const { error } = await supabase.from("leads").insert({
      source: "Site",
      id,
      name,
      company: clean(body?.empresa, 120),
      email,
      whatsapp,
      project_type: projectType,
      value: 0,
      stage: "Novo Lead",
      details,
    });
    if (error) throw new Error(error.message);

    // Best effort: the request is already saved.
    const { error: notifError } = await supabase.from("notifications").insert({
      id,
      title: "Novo pedido de orçamento",
      description: `${name} — ${projectType || "projeto"}`,
      time: "Agora mesmo",
      unread: true,
      type: "task",
    });
    if (notifError) console.warn("Could not create lead notification:", notifError.message);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error receiving contact form:", error);
    return NextResponse.json({ error: "Não foi possível enviar agora." }, { status: 500 });
  }
}
