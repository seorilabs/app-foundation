import * as Localization from "expo-localization";
import {
  formatMessage,
  mergeTranslationCatalogs,
  resolveSupportedLocale,
  type SupportedLocale,
  type TranslationDict,
} from "@seorilabs/app-core";
import { COMMON_TRANSLATIONS } from "./common-locales.js";

export { COMMON_TRANSLATIONS };

export function detectDeviceLocale(): SupportedLocale {
  const firstTag = Localization.getLocales()[0]?.languageTag;
  return resolveSupportedLocale(firstTag);
}

export function createAppTranslator(
  appCatalog: Partial<Record<SupportedLocale, TranslationDict>>,
  locale: SupportedLocale = detectDeviceLocale(),
) {
  const merged = mergeTranslationCatalogs(COMMON_TRANSLATIONS, appCatalog);
  return (key: string, params?: Record<string, string | number>): string =>
    formatMessage(merged, locale, key, params);
}
