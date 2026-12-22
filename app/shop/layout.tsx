import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shop TVs & More Online | Deals & Steals",
  description: "Shop discounted TVs and electronics online at Deals & Steals. Browse available finds, pay online, and pick up locally.",
  alternates: { canonical: "https://www.dealsandstealsmd.com/shop" },
  openGraph: {
    title: "Shop TVs & More Online | Deals & Steals",
    description: "Big savings on TVs and electronics. Shop online and pick up locally.",
    url: "https://www.dealsandstealsmd.com/shop",
    siteName: "Deals & Steals",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Shop TVs & More Online | Deals & Steals",
    description: "Big savings on TVs and electronics. Shop online and pick up locally.",
  },
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
