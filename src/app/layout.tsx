import type { Metadata, Viewport } from "next";
import { Caveat, Nunito } from "next/font/google";

import { AppLinkListener } from "@/components/auth/AppLinkListener";
import { PushBridge } from "@/components/push/PushBridge";
import { AppToaster } from "@/components/site/AppToaster";

import "./globals.css";

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
});

export const metadata: Metadata = {
  // Resolves the file-based og:image / twitter:image (src/app/opengraph-image.png,
  // twitter-image.png) to absolute URLs. One generic image, never per photo.
  metadataBase: new URL("https://vacationtimeline.com"),
  title: { default: "Vacation Timeline", template: "%s | Vacation Timeline" },
  description: "Our family photo timeline: every trip, down memory lane.",
  robots: { index: false, follow: false },
  twitter: { card: "summary_large_image" },
  // Installable home-screen app (iOS needs a linked manifest). The push-only
  // service worker is public/sw.js. Icons regenerate via node scripts/gen-app-icons.mjs.
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Vacation Timeline",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  // Single warm light theme (no dark mode in v1), same cream as the icon tile.
  themeColor: "#f5efe3",
  // Lets the nav pad for the iPhone notch and home indicator via env(safe-area-inset-*).
  viewportFit: "cover",
  // Android: the keyboard shrinks the page, so dialogs and sheets stay above it.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${nunito.variable} ${caveat.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <PushBridge />
        <AppLinkListener />
        <AppToaster />
      </body>
    </html>
  );
}
