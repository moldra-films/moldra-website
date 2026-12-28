import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

/** Lets our own services (the photo engine) check that a token belongs to an admin. */
export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  return NextResponse.json({ admin: true });
}
