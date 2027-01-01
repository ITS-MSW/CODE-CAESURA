import { Fira_Code, Funnel_Display } from "next/font/google";

/*
 * The landing page's own faces: Funnel Display for the headlines and the
 * wordmark, Fira Code for the words around them. The app keeps its own.
 */
export const display = Funnel_Display({ subsets: ["latin"], variable: "--font-display", weight: "700" });
export const code = Fira_Code({ subsets: ["latin"], variable: "--font-code" });
