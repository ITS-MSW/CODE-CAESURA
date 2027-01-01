import { Fira_Code, Knewave } from "next/font/google";

/*
 * The MSW brand faces, for the landing page only: Knewave for the headline,
 * Fira Code for the words around it. The app keeps its own.
 */
export const brush = Knewave({ subsets: ["latin"], variable: "--font-brush", weight: "400" });
export const code = Fira_Code({ subsets: ["latin"], variable: "--font-code" });
