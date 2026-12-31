import type { Metadata } from "next";
import { Landing } from "@/features/landing/landing";

export const metadata: Metadata = {
  description: "A frontend-only starter for client back offices: fourteen modules, built from the CODE-STILL library.",
  title: { absolute: "Caesura: your back office, already built" },
};

export default function LandingPage() {
  return <Landing />;
}
