import en from "../../../messages/en.json";
import am from "../../../messages/am.json";

export const locales = ["en", "am"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export type Messages = typeof en;
// The Amharic file must have exactly the English keys; a missing key fails type-checking.
const catalogs: Record<Locale, Messages> = { en, am: am satisfies Messages };

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (locales as readonly string[]).includes(v);

export function getMessages(locale: Locale): Messages {
  return catalogs[locale];
}

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;
export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

export function createTranslator(messages: Messages): Translate {
  return (key, vars) => {
    let value: unknown = messages;
    for (const part of key.split(".")) value = (value as Record<string, unknown>)?.[part];
    if (typeof value !== "string") return key;
    return vars ? value.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m)) : value;
  };
}

export const getTranslator = (locale: Locale): Translate => createTranslator(getMessages(locale));
