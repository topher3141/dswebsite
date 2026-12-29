"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import OrderWorkspace from "./OrderWorkspace";

// Preserve the authenticated in-memory workspace across both staff routes.
// Inventory, Quick Claim, and other admin routes still render normally.
export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/shop/admin/orders" || pathname === "/shop/admin/picking") {
    return <OrderWorkspace mode={pathname === "/shop/admin/picking" ? "picking" : "orders"} />;
  }
  return <>{children}</>;
}
