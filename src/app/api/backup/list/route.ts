import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";
import { getPrivate, listPrivate } from "@/lib/privateStore";

export const dynamic = "force-dynamic";

/** Lists the cloud backups, or returns one of them with ?key=. Admin only. */
export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const key = new URL(request.url).searchParams.get("key");
    if (key) {
      const content = /^backups\/[\w.-]+\.json$/.test(key) ? await getPrivate(key) : null;
      if (!content) return NextResponse.json({ error: "Backup não encontrado." }, { status: 404 });
      return new Response(content, {
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    const backups = (await listPrivate("backups/"))
      .filter((item) => item.key.endsWith(".json"))
      .sort((a, b) => (b.lastModified?.getTime() || 0) - (a.lastModified?.getTime() || 0))
      .map((item) => ({
        key: item.key,
        fileName: item.key.replace("backups/", ""),
        sizeBytes: item.size,
        sizeKb: Math.round(item.size / 1024),
        lastModified: item.lastModified?.toISOString() || "",
        formattedDate: item.lastModified?.toLocaleString("pt-BR") || "",
        url: `/api/backup/list?key=${encodeURIComponent(item.key)}`,
      }));

    return NextResponse.json({ backups });
  } catch (err: any) {
    console.error("Error listing backups from R2:", err);
    return NextResponse.json({ error: err.message, backups: [] }, { status: 500 });
  }
}
