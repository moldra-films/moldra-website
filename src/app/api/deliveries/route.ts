import { randomBytes, randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { UUID_RE } from "@/lib/photoOrders";
import { exists, removeKeys, signUpload } from "@/lib/privateGalleries";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const fail = (error: any) => {
  console.error("Deliveries error:", error?.message || error);
  return bad("Erro na entrega.", 500);
};
const expiryFrom = (days: unknown) => (Number(days) > 0 ? new Date(Date.now() + Number(days) * 86_400_000).toISOString() : null);

async function find(id: string) {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await supabase.from("deliveries").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { data, error } = await supabase.from("deliveries").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json(
      (data || []).map((d: any) => ({
        id: d.id,
        token: d.token,
        title: d.title,
        clientName: d.client_name,
        message: d.message,
        files: (d.files || []).map((f: any) => ({ id: f.id, name: f.name, size: f.size })),
        expiresAt: d.expires_at,
        downloads: d.downloads,
        firstDownloadedAt: d.first_downloaded_at,
      })),
    );
  } catch (error) {
    return fail(error);
  }
}

/**
 * No `action`: creates a delivery `{ title, clientName, message, days }`.
 * `upload`: signed address for one file. `attach`: records it once it arrived.
 * `remove`: deletes one file. `renew`: validity restarts today.
 */
export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const body = await request.json();

    if (!body?.action) {
      const title = String(body?.title || "").trim().slice(0, 150);
      if (!title) return bad("Informe o título.");
      const { data, error } = await supabase
        .from("deliveries")
        .insert({
          title,
          client_name: String(body.clientName || "").trim().slice(0, 150),
          message: String(body.message || "").trim().slice(0, 1000),
          expires_at: expiryFrom(body.days),
          token: randomBytes(24).toString("base64url"),
        })
        .select("id")
        .single();
      if (error) throw error;
      return NextResponse.json({ id: data.id });
    }

    const delivery = await find(String(body.id || ""));
    if (!delivery) return bad("Entrega não encontrada.", 404);
    const files: any[] = delivery.files || [];
    const update = async (changes: object) => {
      const { error } = await supabase.from("deliveries").update(changes).eq("id", delivery.id);
      if (error) throw error;
    };
    const prefix = `entregas/${delivery.id}/`;

    if (body.action === "upload") {
      const fileId = randomUUID();
      const extension = String(body.name || "").match(/\.[A-Za-z0-9]{1,8}$/)?.[0] || "";
      const type = String(body.type || "application/octet-stream");
      const key = `${prefix}${fileId}${extension.toLowerCase()}`;
      return NextResponse.json({ fileId, key, type, uploadUrl: await signUpload(key, type) });
    }

    if (body.action === "attach") {
      const key = String(body.key || "");
      if (!UUID_RE.test(String(body.fileId)) || !key.startsWith(`${prefix}${body.fileId}`)) return bad("Arquivo inválido.");
      if (!(await exists(key))) return bad("O envio do arquivo não terminou.");
      const file = { id: body.fileId, name: String(body.name || "arquivo").slice(0, 200), key, size: Number(body.size) || 0 };
      await update({ files: [...files.filter((f) => f.id !== file.id), file] });
    } else if (body.action === "remove") {
      const file = files.find((f) => f.id === body.fileId);
      if (!file) return bad("Arquivo não encontrado.", 404);
      await update({ files: files.filter((f) => f.id !== file.id) });
      await removeKeys([file.key]);
    } else if (body.action === "renew") {
      await update({ expires_at: expiryFrom(body.days) });
    } else return bad("Ação inválida.");

    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const delivery = await find(new URL(request.url).searchParams.get("id") || "");
    if (!delivery) return bad("Entrega não encontrada.", 404);
    // Files first: if this fails the record stays and the deletion can be retried
    const keys = (delivery.files || []).map((f: any) => f.key);
    if (keys.length) await removeKeys(keys);
    const { error } = await supabase.from("deliveries").delete().eq("id", delivery.id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
