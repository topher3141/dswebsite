import type { Metadata } from "next";
import OrderWorkspace from "../OrderWorkspace";
export const metadata: Metadata = { title: "Order Picking | Deals & Steals", robots: { index: false, follow: false, nocache: true } };
export default function PickingPage() { return <OrderWorkspace mode="picking" />; }
