"use client";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <Toaster position="top-center" toastOptions={{ style: { fontFamily: "var(--font-sans)", borderRadius: 12, borderColor: "#e4eae5", color: "#202923" } }} />
    </MotionConfig>
  );
}
