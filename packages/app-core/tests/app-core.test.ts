import { describe, expect, it } from "vitest";
import {
  AdFrequencyGuard,
  createBackupEnvelope,
  createInitialAdFrequencyState,
  formatMessage,
  mergeTranslationCatalogs,
  NoopAnalyticsPort,
  parseBackupEnvelope,
  resolveSupportedLocale,
  shouldRequestStoreReview,
  SUPPORTED_LOCALES,
} from "../src/index.js";

const BASE_MS = Date.parse("2026-12-02T09:00:00.000Z");
const DAY_MS = 86_400_000;

describe("@seorilabs/app-core", () => {
  it("enforces ad consent, first-session exemption, cooldown, grace, and daily app-open cap", () => {
    const guard = new AdFrequencyGuard(createInitialAdFrequencyState(BASE_MS), {
      minActionsBeforeInterstitial: 2,
      interstitialCooldownMs: 120_000,
      postRewardedGraceMs: 180_000,
      maxAppOpenPerDay: 2,
      appOpenCooldownMs: 1_800_000,
    });

    guard.recordCoreAction();
    guard.recordCoreAction();
    expect(guard.canShowInterstitial(BASE_MS, false).reason).toBe("no_consent");
    expect(guard.canShowInterstitial(BASE_MS, true).reason).toBe("first_session_exempt");
    expect(guard.canShowAppOpen(BASE_MS, true).reason).toBe("first_session_exempt");
    expect(guard.canShowRewarded(true).shown).toBe(true);

    guard.startNewSession(BASE_MS);
    guard.recordCoreAction();
    expect(guard.canShowInterstitial(BASE_MS, true).reason).toBe("min_actions_not_met");
    guard.recordCoreAction();
    expect(guard.canShowInterstitial(BASE_MS, true).shown).toBe(true);
    guard.recordInterstitialShown(BASE_MS);

    guard.recordCoreAction();
    guard.recordCoreAction();
    expect(guard.canShowInterstitial(BASE_MS + 60_000, true).reason).toBe("cooldown");
    guard.recordRewardedCompleted(BASE_MS + 130_000);
    expect(guard.canShowInterstitial(BASE_MS + 200_000, true).reason).toBe("cooldown");
    expect(guard.canShowInterstitial(BASE_MS + 310_000, true).shown).toBe(true);

    expect(guard.canShowAppOpen(BASE_MS + 10_000, true).reason).toBe("cooldown");
    expect(guard.canShowAppOpen(BASE_MS + 200_000, true).reason).toBe("cooldown");
    expect(guard.canShowAppOpen(BASE_MS + 310_000, true, 5_000).reason).toBe("cooldown");
    expect(guard.canShowAppOpen(BASE_MS + 310_000, true, 30_000).shown).toBe(true);
    guard.recordAppOpenShown(BASE_MS + 310_000);
    expect(guard.canShowAppOpen(BASE_MS + 910_000, true).reason).toBe("cooldown");
    expect(guard.canShowAppOpen(BASE_MS + 2_110_000, true).shown).toBe(true);
    guard.recordAppOpenShown(BASE_MS + 2_110_000);
    expect(guard.canShowAppOpen(BASE_MS + 7_200_000, true).reason).toBe("daily_cap");
    expect(guard.canShowAppOpen(BASE_MS + DAY_MS, true).shown).toBe(true);
  });

  it("gates in-app store review by completed jobs, install age, and cooldown", () => {
    expect(
      shouldRequestStoreReview(
        { firstOpenAtMs: BASE_MS, completedJobs: 2, lastPromptedAtMs: null },
        BASE_MS + 5 * DAY_MS,
      ),
    ).toBe(false);
    expect(
      shouldRequestStoreReview(
        { firstOpenAtMs: BASE_MS, completedJobs: 3, lastPromptedAtMs: null },
        BASE_MS + 2 * DAY_MS,
      ),
    ).toBe(true);
    expect(
      shouldRequestStoreReview(
        { firstOpenAtMs: BASE_MS, completedJobs: 10, lastPromptedAtMs: BASE_MS + 3 * DAY_MS },
        BASE_MS + 30 * DAY_MS,
      ),
    ).toBe(false);
  });

  it("resolves locales, merges base/app translation catalogs, and formats placeholders", () => {
    expect(SUPPORTED_LOCALES).toHaveLength(15);
    expect(resolveSupportedLocale("pt-PT")).toBe("pt-BR");
    expect(resolveSupportedLocale("zh-TW")).toBe("zh-Hant");
    expect(resolveSupportedLocale("zh-CN")).toBe("zh-Hans");
    expect(resolveSupportedLocale("unknown")).toBe("en");

    const base = Object.fromEntries(SUPPORTED_LOCALES.map((l) => [l, { close: "Close" }])) as unknown as Record<
      (typeof SUPPORTED_LOCALES)[number],
      Record<string, string>
    >;
    base.ko = { close: "닫기" };
    const merged = mergeTranslationCatalogs(base, {
      en: { done: "Done {{count}}" },
      ko: { done: "완료 {{count}}" },
    });
    expect(formatMessage(merged, "ko", "close")).toBe("닫기");
    expect(formatMessage(merged, "ko", "done", { count: 3 })).toBe("완료 3");
  });

  it("validates backup envelopes and keeps NoopAnalyticsPort side-effect free", () => {
    const raw = JSON.stringify(createBackupEnvelope("demo", { a: 1 }, BASE_MS));
    expect(parseBackupEnvelope<{ a: number }>(raw, "demo").payload.a).toBe(1);
    expect(() => parseBackupEnvelope(raw, "other")).toThrow(/another app/);

    const analytics = new NoopAnalyticsPort();
    expect(() => analytics.track("evt", { ok: true })).not.toThrow();
    expect(() => analytics.setUserProperty("k", "v")).not.toThrow();
  });
});
