import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import { BottomTabs } from "@/components/site/Nav";
import { DemoBanner } from "@/components/site/DemoBanner";
import { SETTINGS } from "@/lib/content";
import { PwaBoot, InstallBar } from "@/components/pwa/InstallApp";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Augustine Championship 5.0", template: "%s · AC 5.0" },
  description:
    "Play with passion. Give with purpose. An inter-parish 6-a-side youth football tournament hosted by DSYM Karol Bagh. 24 Jan 2027 at ClayGrounds By Plaza, Naraina Vihar.",
  openGraph: {
    type: "website", siteName: "Augustine Championship 5.0", title: "Augustine Championship 5.0",
    images: [{ url: "/og/ac-share.png?v=2", width: 1200, height: 630, alt: "Augustine Championship crest" }],
  },
  twitter: { card: "summary_large_image", images: ["/og/ac-share.png?v=2"] },
  appleWebApp: { capable: true, title: "AC 5.0", statusBarStyle: "black-translucent" },
  other: { credits: SETTINGS.credit },
};

export const viewport: Viewport = { themeColor: "#0B192C", width: "device-width", initialScale: 1 };


export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* Same Google Fonts families as the prototypes; the story canvas draws with these names. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Outfit:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <a href="#main" className="sr-only-x focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-gold focus:p-3 focus:text-navy">Skip to content</a>
        <Suspense><DemoBanner /></Suspense>
        {children}
        <BottomTabs />
        <PwaBoot />
        <InstallBar />
      </body>
    </html>
  );
}
