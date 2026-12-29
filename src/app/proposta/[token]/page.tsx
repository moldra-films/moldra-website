import type { Metadata } from "next";
import ProposalView from "./ProposalView";

// The address is the key to the proposal: keep it out of search engines and referrers.
export const metadata: Metadata = {
  title: "Proposta | Moldra Films",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ProposalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ProposalView token={token} />;
}
