import { NextResponse } from "next/server";
import { isAllowedImageUrl } from "@/lib/imageHosts";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get("url");

  if (!url) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  if (!isAllowedImageUrl(url)) {
    return NextResponse.json({ error: "URL not allowed" }, { status: 400 });
  }

  try {
    const res = await fetch(url, { redirect: "error" });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Failed to fetch image from cloud: ${res.statusText}` },
        { status: res.status }
      );
    }

    // Raster images only: HTML or SVG served from our domain could run scripts.
    const contentType = (res.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(contentType)) {
      return NextResponse.json({ error: "Not an image" }, { status: 415 });
    }

    const blob = await res.blob();
    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", "public, max-age=31536000");

    return new Response(blob, {
      status: 200,
      headers
    });
  } catch (error: any) {
    console.error("Proxy image error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
