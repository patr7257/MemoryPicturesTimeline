import type { Metadata } from "next";

import { WelcomeScreen } from "@/components/walkthrough/WelcomeScreen";

// Never in a search engine, also if the front page is one day.
export const metadata: Metadata = { title: "How it works", robots: { index: false, follow: false } };

// The first thing the iPhone app shows to someone signed out ("/" sends it here).
export default function WelcomePage() {
  return <WelcomeScreen />;
}
