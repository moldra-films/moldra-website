import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabaseServer";
import { openDelivery } from "@/lib/openDelivery";
import { signView } from "@/lib/privateGalleries";
import { emailTeam } from "@/lib/teamEmail";

export const dynamic = "force-dynamic";

/** Counts the download and sends the browser to a short-lived address of the file. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string; file: string }> }) {
  try {
    const { token, file: fileId } = await params;
    const delivery = await openDelivery(token);
    const file = delivery?.files?.find((f: any) => f.id === fileId);
    if (!delivery || !file) return NextResponse.json({ error: "Link inválido ou expirado." }, { status: 404 });

    const url = await signView(file.key, file.name);
    const first = !delivery.first_downloaded_at;
    const { error } = await supabase
      .from("deliveries")
      .update({ downloads: delivery.downloads + 1, ...(first ? { first_downloaded_at: new Date().toISOString() } : {}) })
      .eq("id", delivery.id);
    if (error) console.error("Could not count the download:", error.message);
    if (first) await emailTeam("Cliente baixou a entrega", `${delivery.client_name || "O cliente"} começou a baixar "${delivery.title}".`);

    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    console.error("Delivery download error:", error?.message || error);
    return NextResponse.json({ error: "Não foi possível baixar agora." }, { status: 500 });
  }
}
