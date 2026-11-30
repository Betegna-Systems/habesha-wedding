"use client";

import { useActionState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { saveVendorProfileAction, type VendorFormState } from "@/modules/vendor/actions";
import { VENDOR_CATEGORIES, VENDOR_CITIES } from "@/modules/vendor/catalog";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";

export type ProfileValues = {
  name: string;
  category: string;
  cities: string[];
  description: string;
  priceFromEtb: string;
  phone: string;
  telegram: string;
  instagram: string;
  tiktok: string;
  website: string;
  licenseNumber: string;
  tin: string;
};

const emptyProfile: ProfileValues = {
  name: "",
  category: "",
  cities: ["addis_ababa"],
  description: "",
  priceFromEtb: "",
  phone: "",
  telegram: "",
  instagram: "",
  tiktok: "",
  website: "",
  licenseNumber: "",
  tin: "",
};

export function VendorProfileForm({ initial = emptyProfile, isNew }: { initial?: ProfileValues; isNew: boolean }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<VendorFormState, FormData>(saveVendorProfileAction, { status: "idle" });
  const bad = new Set(state.fields ?? []);
  // After a failed save, show what was typed rather than the last saved values.
  const v: ProfileValues = state.status === "error" && state.values ? state.values : initial;
  const err = (f: string, msg = t("vendors.invalid")) => (bad.has(f) ? msg : undefined);

  return (
    <form key={state.at ?? 0} action={action} className="space-y-6" noValidate>
      <FormError>
        {state.status === "error"
          ? state.error === "exists"
            ? t("vendors.exists")
            : state.error === "rateLimited"
              ? t("vendors.rateLimited")
              : state.error === "invalid"
                ? t("vendors.invalid")
                : t("errors.generic")
          : null}
      </FormError>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("vendors.name")} htmlFor="v-name" error={err("name", t("editor.required"))}>
          <Input id="v-name" name="name" required maxLength={80} defaultValue={v.name} aria-invalid={bad.has("name")} />
        </Field>
        <Field label={t("vendors.category")} htmlFor="v-category" error={err("category", t("editor.required"))}>
          <Select id="v-category" name="category" required defaultValue={v.category} aria-invalid={bad.has("category")}>
            <option value="" disabled>
              —
            </option>
            {VENDOR_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`vendors.cat.${c}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <fieldset aria-invalid={bad.has("cities")}>
        <legend className="mb-2 text-sm font-medium text-ink">{t("vendors.cities")}</legend>
        <div className="flex flex-wrap gap-2">
          {VENDOR_CITIES.map((c) => (
            <label key={c} className="flex cursor-pointer items-center gap-2 rounded-full border border-ink/15 bg-white px-3 py-1.5 text-sm has-[:checked]:border-burgundy has-[:checked]:bg-burgundy/5">
              <input type="checkbox" name="cities" value={c} defaultChecked={v.cities.includes(c)} className="accent-burgundy" />
              {t(`vendors.city.${c}`)}
            </label>
          ))}
        </div>
        {bad.has("cities") ? <p className="mt-1.5 text-sm text-danger">{t("editor.required")}</p> : null}
      </fieldset>

      <Field label={t("vendors.description")} htmlFor="v-description" hint={t("vendors.descriptionHint")} error={err("description")}>
        <Textarea id="v-description" name="description" rows={5} maxLength={2000} defaultValue={v.description} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("vendors.priceFrom")} htmlFor="v-price" hint={t("vendors.priceFromHint")} error={err("priceFromEtb")}>
          <Input id="v-price" name="priceFromEtb" inputMode="numeric" defaultValue={v.priceFromEtb} aria-invalid={bad.has("priceFromEtb")} />
        </Field>
        <Field label={t("vendors.phone")} htmlFor="v-phone" error={err("phone")}>
          <Input id="v-phone" name="phone" type="tel" inputMode="tel" required maxLength={25} defaultValue={v.phone} aria-invalid={bad.has("phone")} />
        </Field>
        <Field label={t("vendors.telegramHandle")} htmlFor="v-telegram" hint={t("vendors.handleHint")} error={err("telegram")}>
          <Input id="v-telegram" name="telegram" maxLength={60} defaultValue={v.telegram} aria-invalid={bad.has("telegram")} />
        </Field>
        <Field label={t("vendors.instagramHandle")} htmlFor="v-instagram" hint={t("vendors.handleHint")} error={err("instagram")}>
          <Input id="v-instagram" name="instagram" maxLength={80} defaultValue={v.instagram} aria-invalid={bad.has("instagram")} />
        </Field>
        <Field label={t("vendors.tiktokHandle")} htmlFor="v-tiktok" hint={t("vendors.handleHint")} error={err("tiktok")}>
          <Input id="v-tiktok" name="tiktok" maxLength={80} defaultValue={v.tiktok} aria-invalid={bad.has("tiktok")} />
        </Field>
        <Field label={t("vendors.websiteUrl")} htmlFor="v-website" error={err("website")}>
          <Input id="v-website" name="website" type="url" inputMode="url" maxLength={200} placeholder="https://" defaultValue={v.website} aria-invalid={bad.has("website")} />
        </Field>
      </div>

      <fieldset className="rounded-[var(--radius-control)] border border-line bg-ivory/60 p-4">
        <legend className="px-1 text-sm font-medium">{t("vendors.verifyTitle")}</legend>
        <p className="mb-4 text-[13px] text-muted">{t("vendors.verifyHint")}</p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("vendors.licenseNumber")} htmlFor="v-license" error={err("licenseNumber")}>
            <Input id="v-license" name="licenseNumber" maxLength={60} defaultValue={v.licenseNumber} />
          </Field>
          <Field label={t("vendors.tin")} htmlFor="v-tin" error={err("tin")}>
            <Input id="v-tin" name="tin" inputMode="numeric" maxLength={10} defaultValue={v.tin} aria-invalid={bad.has("tin")} />
          </Field>
        </div>
      </fieldset>

      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {isNew ? t("vendors.createListing") : t("vendors.saveListing")}
        </Button>
        {state.status === "saved" ? (
          <p role="status" className="text-sm text-success">
            {t("vendors.savedListing")}
          </p>
        ) : null}
      </div>
    </form>
  );
}
