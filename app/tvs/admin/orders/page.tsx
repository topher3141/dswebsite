import type { Metadata } from "next";
import OrderWorkspace from "../OrderWorkspace";
export const metadata: Metadata = { title: "Online Orders | Deals & Steals", robots: { index: false, follow: false, nocache: true } };
export default function OrdersPage() { return <OrderWorkspace mode="orders" />; }
