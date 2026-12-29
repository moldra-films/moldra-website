import type { Metadata } from "next";
import DeliveryView from "./DeliveryView";

export const metadata: Metadata = {
  title: "Seus arquivos | Moldra Films",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function DeliveryPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <DeliveryView token={token} />;
}
