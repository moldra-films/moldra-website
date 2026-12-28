import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { UUID_RE } from "@/lib/photoOrders";
import { GalleryRow, removeKeys, signView } from "@/lib/privateGalleries";

export const dynamic = "force-dynamic";

function expiryFrom(days: unknown): string | null {
  const n = Number(days);
  return Number.isFinite(n) && n > 0 ? new Date(Date.now() + n * 86_400_000).toISOString() : null;
}

async function present(row: GalleryRow) {
  return {
    id: row.id,
    name: row.name,
    token: row.token,
    active: row.active,
    expiresAt: row.expires_at,
    photos: await Promise.all(
      (row.photos || []).map(async (p) => ({ id: p.id, name: p.name, size: p.size, thumbUrl: await signView(p.thumbKey) }))
    ),
  };
}

const fail = (error: any) => {
  console.error("Private galleries error:", error?.message || error);
  return NextResponse.json({ error: error?.message || "Erro na galeria privada." }, { status: 500 });
};

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { data, error } = await supabase
      .from("private_galleries")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json(await Promise.all((data as GalleryRow[]).map(present)));
  } catch (error) {
    return fail(error);
  }
}

/** Body: { name: string, days?: number } - days empty or 0 means no expiry. */
export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const body = await request.json();
    const name = String(body?.name || "").trim().slice(0, 120);
    if (!name) return NextResponse.json({ error: "Informe o nome da galeria." }, { status: 400 });

    const { data, error } = await supabase
      .from("private_galleries")
      .insert({ name, token: randomBytes(24).toString("base64url"), expires_at: expiryFrom(body?.days) })
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json(await present(data as GalleryRow));
  } catch (error) {
    return fail(error);
  }
}

/** Body: { id, active?: boolean, days?: number } - days restarts the validity from today. */
export async function PATCH(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const body = await request.json();
    const id = String(body?.id || "");
    const changes: Record<string, unknown> = {};
    if (typeof body?.active === "boolean") changes.active = body.active;
    if (body?.days !== undefined) changes.expires_at = expiryFrom(body.days);
    if (!UUID_RE.test(id) || Object.keys(changes).length === 0) {
      return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
    }
    const { error } = await supabase.from("private_galleries").update(changes).eq("id", id);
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
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!UUID_RE.test(id)) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });

    const { data, error } = await supabase.from("private_galleries").select("photos").eq("id", id).maybeSingle();
    if (error) throw error;
    const keys = ((data?.photos || []) as GalleryRow["photos"]).flatMap((p) => [p.key, p.thumbKey]);
    // Files first: if this fails the record stays and the deletion can be retried.
    if (keys.length) await removeKeys(keys);

    const { error: deleteError } = await supabase.from("private_galleries").delete().eq("id", id);
    if (deleteError) throw deleteError;
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
