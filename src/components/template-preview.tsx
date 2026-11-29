import { getMessages, type Locale } from "@/lib/i18n";
import type { WeddingConfig } from "@/modules/template/config";
import { demoConfig, templateComponents } from "@/templates";
import type { TemplateKey } from "@/templates/registry";

/**
 * A real render of a template (not a screenshot), drawn at phone width and scaled down.
 * Decorative in context, so it is hidden from assistive tech and not focusable.
 */
export function TemplatePreview({
  templateKey,
  locale,
  config,
  scale = 0.62,
  height = 640,
  width = 390,
}: {
  templateKey: TemplateKey;
  locale: Locale;
  config?: WeddingConfig;
  scale?: number;
  height?: number;
  width?: number;
}) {
  const Template = templateComponents[templateKey];
  return (
    <div aria-hidden inert className="pointer-events-none overflow-hidden" style={{ width: width * scale, height: height * scale }}>
      <div style={{ width, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <Template config={config ?? demoConfig[locale]} locale={locale} labels={getMessages(locale).wedding} mode="preview" />
      </div>
    </div>
  );
}

export function PhoneFrame({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-[2.4rem] border border-ink/10 bg-ink p-2.5 shadow-[0_30px_60px_-20px_rgba(40,37,34,0.45)] ${className}`}>
      <div className="overflow-hidden rounded-[1.9rem] bg-white">{children}</div>
    </div>
  );
}
