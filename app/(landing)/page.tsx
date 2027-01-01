import type { Metadata, Viewport } from "next";
import { Landing } from "@/features/landing/landing";

const DESCRIPTION = "A frontend-only starter for client back offices: fourteen modules, built from the CODE-STILL library.";

/* The picture for a shared link is `opengraph-image.jpg`, beside this file. */
export const metadata: Metadata = {
  description: DESCRIPTION,
  openGraph: { description: DESCRIPTION, siteName: "Caesura", title: "Caesura", type: "website" },
  title: { absolute: "Caesura" },
  twitter: { card: "summary_large_image" },
};

/* A phone's browser bar takes the page's own background. */
export const viewport: Viewport = {
  themeColor: [
    { color: "#fafafc", media: "(prefers-color-scheme: light)" },
    { color: "#171719", media: "(prefers-color-scheme: dark)" },
  ],
};

export default function LandingPage() {
  return <Landing />;
}
