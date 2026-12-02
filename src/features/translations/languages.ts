import { routing } from "@/i18n/routing";

/**
 * Languages reviews can be translated into: exactly the site's languages
 * (next-intl routing). Adding a locale there enables it here too.
 */
export const TRANSLATION_LANGUAGES: readonly string[] = routing.locales;

/** English names, used inside the translation prompt. */
export const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  it: "Italian",
  de: "German",
  pt: "Portuguese",
};

export function isTranslationLanguage(value: string): boolean {
  return TRANSLATION_LANGUAGES.includes(value);
}
