import type { Metadata } from "next";
import QuickClaimCreator from "./QuickClaimCreator";

export const metadata: Metadata = {
  title: "Facebook Quick Claims | Deals & Steals",
  robots: { index: false, follow: false, nocache: true },
};

export default function TvsQuickClaimPage() {
  return <QuickClaimCreator />;
}
