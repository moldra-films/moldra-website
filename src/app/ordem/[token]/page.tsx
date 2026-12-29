import type { Metadata } from "next";
import CallSheetView from "./CallSheetView";

// The page has phone numbers: keep the address out of search engines and referrers.
export const metadata: Metadata = {
  title: "Ordem do dia | Moldra Films",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function CallSheetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CallSheetView token={token} />;
}
