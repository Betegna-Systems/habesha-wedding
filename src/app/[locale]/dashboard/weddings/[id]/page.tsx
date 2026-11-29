import { Suspense } from "react";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/lib/i18n";
import { requireUser } from "@/modules/identity";
import { WeddingNotFoundError, getWeddingForActor } from "@/modules/wedding/service";
import { Editor } from "@/components/editor/editor";
import { billingConfig, canPublish, listPlans } from "@/modules/billing/service";
import { isTemplateKey } from "@/templates/registry";

export const metadata = { title: "Editor" };

export default async function EditorPage({ params }: PageProps<"/[locale]/dashboard/weddings/[id]">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <Suspense fallback={<div className="h-[70svh] animate-pulse bg-white" />}>
      <EditorLoader locale={locale} params={params} />
    </Suspense>
  );
}

async function EditorLoader({ locale, params }: { locale: Locale; params: PageProps<"/[locale]/dashboard/weddings/[id]">["params"] }) {
  const user = await requireUser(locale);
  const { id } = await params;
  let wedding;
  try {
    wedding = await getWeddingForActor(user, id, "editor");
  } catch (e) {
    if (e instanceof WeddingNotFoundError) notFound();
    throw e;
  }
  if (!isTemplateKey(wedding.templateKey)) notFound();
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const gate = await canPublish(wedding);
  let billing: { planName: string | null } | null = null;
  if (billingConfig().required) {
    const plan = wedding.paidAt && wedding.planId ? (await listPlans({ includeInactive: true })).find((p) => p.id === wedding.planId) : undefined;
    billing = { planName: plan ? (locale === "am" ? plan.nameAm : plan.nameEn) : null };
  }
  return (
    <Editor
      weddingId={wedding.id}
      slug={wedding.slug}
      published={wedding.status === "published"}
      publicUrl={`${base}/w/${wedding.slug}`}
      publishBlocked={gate.ok ? null : gate.reason}
      billing={billing}
      initial={{
        templateKey: wedding.templateKey,
        defaultLocale: isLocale(wedding.defaultLocale) ? wedding.defaultLocale : "en",
        config: wedding.config,
      }}
    />
  );
}
