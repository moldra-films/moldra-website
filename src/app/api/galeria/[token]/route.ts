import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";
import { GalleryRow, isOpen, signView } from "@/lib/privateGalleries";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

/** The client's side of a private link: knowing the token is the permission. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const notFound = NextResponse.json({ error: "Link inválido ou expirado." }, { status: 404, headers });
    if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return notFound;

    const { data, error } = await supabase.from("private_galleries").select("*").eq("token", token).maybeSingle();
    if (error) throw error;
    const gallery = data as GalleryRow | null;
    // A disabled or expired link answers like one that never existed.
    if (!gallery || !isOpen(gallery)) return notFound;

    const photos = await Promise.all(
      (gallery.photos || []).map(async (p) => ({
        id: p.id,
        name: p.name,
        size: p.size,
        thumbUrl: await signView(p.thumbKey),
        viewUrl: await signView(p.key),
        downloadUrl: await signView(p.key, p.name),
      }))
    );
    return NextResponse.json({ name: gallery.name, expiresAt: gallery.expires_at, photos }, { headers });
  } catch (error: any) {
    console.error("Private gallery link error:", error?.message || error);
    return NextResponse.json({ error: "Não foi possível abrir a galeria." }, { status: 500, headers });
  }
}
