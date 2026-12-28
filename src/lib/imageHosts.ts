/**
 * Only fetch images from our own storage. Accepting any *.r2.dev host would let
 * anyone with a Cloudflare account serve their own content through our domain.
 */
export function isAllowedImageUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    const configured = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
    if (u.protocol !== "https:" || !configured) return false;
    return u.hostname.toLowerCase() === new URL(configured).hostname.toLowerCase();
  } catch {
    return false;
  }
}
