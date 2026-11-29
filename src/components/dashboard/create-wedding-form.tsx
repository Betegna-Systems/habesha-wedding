"use client";

import { useActionState, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/client";
import { createWeddingAction, type CreateWeddingState } from "@/modules/wedding/actions";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";

export function CreateWeddingForm({
  templates,
  initialTemplate,
}: {
  templates: Array<{ key: string; name: string; category: string; preview: ReactNode }>;
  initialTemplate: string;
}) {
  const { locale, t } = useI18n();
  const [state, action, pending] = useActionState<CreateWeddingState, FormData>(createWeddingAction, {});
  const [template, setTemplate] = useState(initialTemplate);
  const bad = state.fields ?? {};

  return (
    <form action={action} className="space-y-10">
      <input type="hidden" name="locale" value={locale} />
      <FormError>{state.error ? t("editor.fixErrors") : null}</FormError>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("editor.brideName")} htmlFor="brideName" error={bad.brideName ? t("editor.required") : undefined}>
          <Input id="brideName" name="brideName" required maxLength={60} aria-invalid={!!bad.brideName} />
        </Field>
        <Field label={t("editor.groomName")} htmlFor="groomName" error={bad.groomName ? t("editor.required") : undefined}>
          <Input id="groomName" name="groomName" required maxLength={60} aria-invalid={!!bad.groomName} />
        </Field>
        <Field label={t("editor.date")} htmlFor="date" error={bad.date ? t("editor.required") : undefined}>
          <Input id="date" name="date" type="date" required aria-invalid={!!bad.date} />
        </Field>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">{t("create.chooseDesign")}</legend>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          {templates.map((tpl) => (
            <label
              key={tpl.key}
              className={`cursor-pointer overflow-hidden rounded-[var(--radius-card)] border-2 bg-white transition-colors ${
                template === tpl.key ? "border-burgundy" : "border-line hover:border-ink/20"
              }`}
            >
              <input type="radio" name="templateKey" value={tpl.key} checked={template === tpl.key} onChange={() => setTemplate(tpl.key)} className="sr-only" />
              <div className="flex justify-center bg-beige/50 pt-5">{tpl.preview}</div>
              <div className="flex items-center justify-between border-t border-line px-5 py-4">
                <span>
                  <span className="block font-display text-lg">{tpl.name}</span>
                  <span className="block text-sm text-muted">{tpl.category}</span>
                </span>
                <span
                  aria-hidden
                  className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${template === tpl.key ? "border-burgundy" : "border-ink/25"}`}
                >
                  {template === tpl.key ? <span className="h-2.5 w-2.5 rounded-full bg-burgundy" /> : null}
                </span>
              </div>
            </label>
          ))}
        </div>
      </fieldset>

      <Button type="submit" size="lg" disabled={pending}>
        {t("create.submit")}
      </Button>
    </form>
  );
}
