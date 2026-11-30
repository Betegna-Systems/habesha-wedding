import type { Translate } from "@/lib/i18n";

type Features = { premiumTemplates?: boolean; personalLinks?: boolean; cards?: boolean; print?: boolean };

export function PlanFeatures({ code, features, t }: { code: string; features: Features; t: Translate }) {
  const items = [
    t(features.premiumTemplates ? "plans.featureTemplates" : "plans.featureBasicTemplates"),
    t("plans.featurePage"),
    ...(features.personalLinks ? [t("plans.featureLinks")] : []),
    ...(features.cards ? [t("plans.featureCards")] : []),
    ...(code === "royal" ? [t("plans.featureSupport")] : []),
  ];
  return (
    <ul className="space-y-2 text-[15px]">
      {items.map((i) => (
        <li key={i} className="flex gap-2">
          <span aria-hidden className="text-gold-ink">✓</span>
          {i}
        </li>
      ))}
    </ul>
  );
}
