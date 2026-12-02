import { describe, expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "@seorilabs/app-core";
import { COMMON_TRANSLATIONS } from "../src/i18n/common-locales.js";

describe("COMMON_TRANSLATIONS parity", () => {
  it("provides identical non-empty keys across all 15 supported locales", () => {
    const baseKeys = Object.keys(COMMON_TRANSLATIONS.en).sort();
    expect(baseKeys.length).toBeGreaterThanOrEqual(10);

    for (const locale of SUPPORTED_LOCALES) {
      const dict = COMMON_TRANSLATIONS[locale];
      expect(Object.keys(dict).sort()).toEqual(baseKeys);
      for (const key of baseKeys) {
        expect(dict[key]?.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
