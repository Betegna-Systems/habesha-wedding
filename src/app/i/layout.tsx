import type { Viewport } from "next";
import "../globals.css";

export const viewport: Viewport = { themeColor: "#FAF7F2", width: "device-width", initialScale: 1 };

/**
 * Root layout for personal invitation pages (same rules as public wedding pages). They live outside the /[locale] tree because their
 * language comes from the couple's choice (or ?lang=), not the URL prefix. Each page sets
 * `lang` on its own content.
 */
export default function WeddingRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-svh">{children}</body>
    </html>
  );
}
