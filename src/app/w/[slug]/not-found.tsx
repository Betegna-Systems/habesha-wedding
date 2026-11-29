import Link from "next/link";
import { getMessages } from "@/lib/i18n";

export default function WeddingNotFound() {
  const en = getMessages("en").wedding;
  const am = getMessages("am").wedding;
  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-lg">{en.notFound}</p>
      <p lang="am" className="text-lg">
        {am.notFound}
      </p>
      <Link href="/" className="text-burgundy underline underline-offset-4">
        {getMessages("en").errors.goHome}
      </Link>
    </main>
  );
}
