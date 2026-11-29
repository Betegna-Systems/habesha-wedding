"use client";

import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <main className="mx-auto flex min-h-[60svh] max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <h1 className="text-xl">{t("errors.generic")}</h1>
      <Button variant="secondary" onClick={reset}>
        ↻
      </Button>
    </main>
  );
}
