"use client";

import { motion } from "motion/react";
import { ease } from "@/lib/motion";

/** The name, with the pause opening in it as it comes into view. */
export function Footer() {
  return (
    <footer className="flex items-center justify-center gap-[0.18em] overflow-hidden px-4 py-16 font-semibold text-[17vw] leading-none tracking-tighter md:py-24">
      <span>Cae</span>
      <motion.span aria-hidden className="flex h-[0.72em] items-stretch" initial={{ gap: "0.02em" }} transition={{ duration: 0.9, ease: ease.inOut }} viewport={{ amount: 0.8, once: true }} whileInView={{ gap: "0.12em" }}>
        <span className="w-[0.09em] rounded-full bg-primary" />
        <span className="w-[0.09em] rounded-full bg-primary" />
      </motion.span>
      <span>sura</span>
    </footer>
  );
}
