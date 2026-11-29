import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = { title: "Not found" };

export default function GlobalNotFound() {
  const en = getMessages("en").errors;
  const am = getMessages("am").errors;
  return (
    <html lang="en">
      <body className="flex min-h-svh items-center justify-center bg-ivory px-6 text-center">
        <main className="space-y-4">
          <p className="font-display text-5xl text-burgundy">404</p>
          <p className="text-lg">{en.notFound}</p>
          <p lang="am" className="text-lg">
            {am.notFound}
          </p>
          <Link href="/" className="inline-block text-burgundy underline underline-offset-4">
            {en.goHome}
          </Link>
        </main>
      </body>
    </html>
  );
}
