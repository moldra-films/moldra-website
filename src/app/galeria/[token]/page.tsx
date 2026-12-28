import type { Metadata } from "next";
import GalleryView from "./GalleryView";

// The address is the key to the photos: keep it out of search engines and referrers.
export const metadata: Metadata = {
  title: "Sua galeria | Moldra Films",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PrivateGalleryPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <GalleryView token={token} />;
}
