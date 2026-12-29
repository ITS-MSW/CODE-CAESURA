import type { Metadata } from "next";
import { SidebarScreen } from "@/features/settings/sidebar-screen";

export const metadata: Metadata = { title: "Sidebar" };

export default function SidebarPage() {
  return <SidebarScreen />;
}
