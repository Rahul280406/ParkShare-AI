import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ParkShare AI: share and find parking in Bengaluru", template: "%s | ParkShare AI" },
  description: "Discover, share and reserve convenient parking spaces around you with intelligent, explainable recommendations.",
};
export const viewport: Viewport = { themeColor: "#174D36" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body className="min-h-dvh antialiased">
        <a href="#main" className="sr-only z-100 rounded-lg bg-forest px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
