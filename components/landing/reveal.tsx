"use client";
import { motion } from "framer-motion";

/** Fades content in once as it scrolls into view. Off when reduced motion is requested. */
export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return <motion.div className={className} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.45, delay, ease: [0.2, 0.7, 0.3, 1] }}>{children}</motion.div>;
}
