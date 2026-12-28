import type * as React from "react";
import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { Toaster } from "@/components/base/toast";
import { AppearanceScript } from "@/components/providers/appearance";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { SessionProvider } from "@/features/auth/session";
import "./global.css";

const fontSans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: { default: "Meridian Works", template: "%s · Meridian Works" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className={`${fontSans.variable} ${fontMono.variable}`} lang="en" suppressHydrationWarning>
      <head>
        <AppearanceScript />
      </head>
      <body>
        <ThemeProvider>
          <SessionProvider>{children}</SessionProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
