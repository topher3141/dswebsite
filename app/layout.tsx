import type { Metadata } from "next";
import "./globals.css";
import JoinTeamSiteLink from "./JoinTeamSiteLink";
import SiteCartAccess from "./SiteCartAccess";
import TextUsButton from "./TextUsButton";

export const metadata: Metadata = {
  title: "Deals & Steals | Glen Burnie Discount Store",
  description: "Deals & Steals is your local Glen Burnie discount store for closeout merchandise, weekly bargains, and brand-name finds.",
  openGraph: {
    title: "Deals & Steals",
    description: "shop small, SAVE BIG.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <JoinTeamSiteLink />
        {children}
        <SiteCartAccess />
        {process.env.TEXT_US_PHONE_NUMBER && process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && <TextUsButton />}
      </body>
    </html>
  );
}
