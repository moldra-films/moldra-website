import { NextResponse } from "next/server";
import { openDelivery } from "@/lib/openDelivery";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const delivery = await openDelivery((await params).token);
    if (!delivery) return NextResponse.json({ error: "Link inválido ou expirado." }, { status: 404, headers });
    return NextResponse.json(
      {
        title: delivery.title,
        clientName: delivery.client_name,
        message: delivery.message,
        expiresAt: delivery.expires_at,
        files: (delivery.files || []).map((f: any) => ({ id: f.id, name: f.name, size: f.size })),
      },
      { headers },
    );
  } catch (error: any) {
    console.error("Delivery link error:", error?.message || error);
    return NextResponse.json({ error: "Não foi possível abrir agora." }, { status: 500, headers });
  }
}
