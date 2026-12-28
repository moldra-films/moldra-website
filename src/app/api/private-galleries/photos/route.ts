import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseServer";
import { UUID_RE } from "@/lib/photoOrders";
import { exists, GalleryPhoto, galleryPrefix, removeKeys, signUpload } from "@/lib/privateGalleries";

export const dynamic = "force-dynamic";

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

const fail = (error: any) => {
  console.error("Private gallery photos error:", error?.message || error);
  return bad(error?.message || "Erro nas fotos.", 500);
};

async function loadPhotos(galleryId: string): Promise<GalleryPhoto[] | null> {
  const { data, error } = await supabase.from("private_galleries").select("photos").eq("id", galleryId).maybeSingle();
  if (error) throw error;
  return data ? ((data.photos || []) as GalleryPhoto[]) : null;
}

async function storePhotos(galleryId: string, photos: GalleryPhoto[]) {
  const { error } = await supabase.from("private_galleries").update({ photos }).eq("id", galleryId);
  if (error) throw error;
}

/** Step 1 of an upload. Body: { galleryId, type } -> signed addresses for the original and its thumbnail. */
export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { galleryId, type } = await request.json();
    const extension = IMAGE_TYPES[String(type)];
    if (!UUID_RE.test(String(galleryId)) || !extension) return bad("Envie fotos JPG, PNG ou WEBP.");
    if ((await loadPhotos(galleryId)) === null) return bad("Galeria não encontrada.", 404);

    const id = randomUUID();
    const key = `${galleryPrefix(galleryId)}${id}.${extension}`;
    const thumbKey = `${galleryPrefix(galleryId)}${id}.thumb.jpg`;
    return NextResponse.json({
      id,
      key,
      thumbKey,
      uploadUrl: await signUpload(key, String(type)),
      thumbUploadUrl: await signUpload(thumbKey, "image/jpeg"),
    });
  } catch (error) {
    return fail(error);
  }
}

/** Step 2: records one uploaded file. Body: { galleryId, id, name, key, thumbKey, size } */
export async function PUT(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const { galleryId, id, name, key, thumbKey, size } = await request.json();
    if (!UUID_RE.test(String(galleryId)) || !UUID_RE.test(String(id))) return bad("Pedido inválido.");
    const prefix = `${galleryPrefix(galleryId)}${id}.`;
    if (!String(key).startsWith(prefix) || !String(thumbKey).startsWith(prefix)) return bad("Arquivo inválido.");
    if (!(await exists(key)) || !(await exists(thumbKey))) return bad("O envio do arquivo não terminou.");

    const photos = await loadPhotos(galleryId);
    if (photos === null) return bad("Galeria não encontrada.", 404);
    const photo = { id, name: String(name || "foto").slice(0, 200), key, thumbKey, size: Number(size) || 0 };
    await storePhotos(galleryId, [...photos.filter((p) => p.id !== id), photo]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const params = new URL(request.url).searchParams;
    const galleryId = params.get("galleryId") || "";
    const id = params.get("id") || "";
    if (!UUID_RE.test(galleryId)) return bad("Pedido inválido.");
    const photos = await loadPhotos(galleryId);
    const photo = photos?.find((p) => p.id === id);
    if (!photos || !photo) return bad("Foto não encontrada.", 404);
    await storePhotos(galleryId, photos.filter((p) => p.id !== id));
    await removeKeys([photo.key, photo.thumbKey]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
