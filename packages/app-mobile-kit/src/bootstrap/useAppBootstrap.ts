import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import {
  AdFrequencyGuard,
  createInitialAdFrequencyState,
  shouldRequestStoreReview,
  type AdConsentState,
  type AdFrequencyState,
  type AdPolicyConfig,
  type AdShowResult,
  type AnalyticsPort,
  type ReviewPolicyConfig,
  type ReviewPromptState,
} from "@seorilabs/app-core";
import {
  resolveAdUnitIds,
  type AdUnitIdInput,
  type AdUnitIds,
} from "../ads/ad-config.js";
import { AdMobAdapter } from "../ads/admob-adapter.js";
import { UmpConsentAdapter } from "../ads/ump-consent.js";
import { createAnalyticsAdapter } from "../analytics/index.js";
import { ExpoStoreReviewAdapter } from "../review/store-review-adapter.js";
import { SqliteKvStorage } from "../storage/sqlite-kv-storage.js";

const META_KEYS = {
  adState: "seori.meta.ad_frequency_state",
  reviewState: "seori.meta.review_prompt_state",
} as const;

export interface AppBootstrapOptions {
  appSlug: string;
  dbName?: string;
  adPolicy?: Partial<AdPolicyConfig>;
  /**
   * App-source-inlined AdMob unit IDs (from `process.env.EXPO_PUBLIC_ADMOB_*` in app code).
   * Accepts `{ android: {...}, ios: {...} }` or flat overrides.
   * Required for production builds because Expo/Metro skips `EXPO_PUBLIC_*` inlining inside `node_modules`.
   */
  adUnitIds?: AdUnitIdInput;
  reviewPolicy?: Partial<ReviewPolicyConfig>;
  analytics?: AnalyticsPort;
  /** Optional app-specific hydration hook run before hiding the native splash screen. */
  onHydrate?: (storage: SqliteKvStorage) => Promise<void>;
}

export interface AppBootstrapController {
  ready: boolean;
  consent: AdConsentState;
  adUnitIds: AdUnitIds;
  storage: SqliteKvStorage;
  analytics: AnalyticsPort;
  recordCoreTaskCompleted: (placement?: string) => Promise<AdShowResult | undefined>;
  showRewardedUnlock: (placement?: string) => Promise<AdShowResult | undefined>;
  openPrivacyOptions: () => Promise<AdConsentState>;
  exportLocalBackup: () => Promise<string>;
  clearAllLocalData: () => Promise<void>;
  suppressNextAppOpen: (durationMs?: number) => void;
}

/**
 * Shared headless bootstrap hook:
 * Holds native SplashScreen until local storage hydration + UMP consent finish,
 * preloads AdMob units, guards foreground App Open resume, and coordinates In-App Review.
 */
export function useAppBootstrap(options: AppBootstrapOptions): AppBootstrapController {
  const storageRef = useRef(new SqliteKvStorage(options.dbName));
  const consentAdapterRef = useRef(new UmpConsentAdapter());
  const reviewAdapterRef = useRef(new ExpoStoreReviewAdapter());
  const analyticsRef = useRef<AnalyticsPort>(
    createAnalyticsAdapter({ customAdapter: options.analytics }),
  );
  const adGuardRef = useRef(
    new AdFrequencyGuard(createInitialAdFrequencyState(Date.now()), options.adPolicy),
  );
  const consentStateRef = useRef<AdConsentState>({
    canRequestAds: false,
    isPrivacyOptionsRequired: false,
  });
  const adAdapterRef = useRef<AdMobAdapter | null>(null);
  const reviewStateRef = useRef<ReviewPromptState>({
    firstOpenAtMs: Date.now(),
    completedJobs: 0,
    lastPromptedAtMs: null,
  });
  const onHydrateRef = useRef(options.onHydrate);
  onHydrateRef.current = options.onHydrate;

  const activeInternalOverlayCountRef = useRef(0);
  const suppressAppOpenUntilMsRef = useRef(0);
  const backgroundedAtMsRef = useRef<number | null>(null);

  const suppressNextAppOpen = useCallback((durationMs = 5_000) => {
    backgroundedAtMsRef.current = null;
    suppressAppOpenUntilMsRef.current = Math.max(
      suppressAppOpenUntilMsRef.current,
      Date.now() + Math.max(0, durationMs),
    );
  }, []);

  const runWithAppOpenSuppressed = useCallback(
    async <T,>(task: () => Promise<T>, postGraceMs = 5_000): Promise<T> => {
      activeInternalOverlayCountRef.current += 1;
      backgroundedAtMsRef.current = null;
      try {
        return await task();
      } finally {
        activeInternalOverlayCountRef.current = Math.max(
          0,
          activeInternalOverlayCountRef.current - 1,
        );
        suppressNextAppOpen(postGraceMs);
      }
    },
    [suppressNextAppOpen],
  );

  const initialAdUnitIds = resolveAdUnitIds(options.adUnitIds);
  const resolvedAdUnitIds = useMemo(
    () => initialAdUnitIds,
    [
      initialAdUnitIds.banner,
      initialAdUnitIds.interstitial,
      initialAdUnitIds.rewarded,
      initialAdUnitIds.appOpen,
    ],
  );
  const adUnitIdsRef = useRef<AdUnitIds>(resolvedAdUnitIds);
  adUnitIdsRef.current = resolvedAdUnitIds;

  const [ready, setReady] = useState(false);
  const [consent, setConsent] = useState<AdConsentState>(consentStateRef.current);

  const persistAdState = useCallback(async () => {
    await storageRef.current.setString(
      META_KEYS.adState,
      JSON.stringify(adGuardRef.current.getState()),
    );
  }, []);

  useEffect(() => {
    void SplashScreen.preventAutoHideAsync().catch(() => undefined);
    let active = true;

    async function bootstrap() {
      try {
        const now = Date.now();
        const rawAd = await storageRef.current.getString(META_KEYS.adState);
        if (rawAd) {
          try {
            const parsed = JSON.parse(rawAd) as AdFrequencyState;
            adGuardRef.current = new AdFrequencyGuard(parsed, options.adPolicy);
            adGuardRef.current.startNewSession(now);
          } catch {
            adGuardRef.current = new AdFrequencyGuard(
              createInitialAdFrequencyState(now),
              options.adPolicy,
            );
          }
        } else {
          adGuardRef.current = new AdFrequencyGuard(
            createInitialAdFrequencyState(now),
            options.adPolicy,
          );
        }
        await persistAdState();

        const rawReview = await storageRef.current.getString(META_KEYS.reviewState);
        if (rawReview) {
          try {
            reviewStateRef.current = JSON.parse(rawReview) as ReviewPromptState;
          } catch {
            reviewStateRef.current = {
              firstOpenAtMs: now,
              completedJobs: 0,
              lastPromptedAtMs: null,
            };
          }
        } else {
          reviewStateRef.current = {
            firstOpenAtMs: now,
            completedJobs: 0,
            lastPromptedAtMs: null,
          };
          await storageRef.current.setString(
            META_KEYS.reviewState,
            JSON.stringify(reviewStateRef.current),
          );
        }

        if (onHydrateRef.current) {
          await onHydrateRef.current(storageRef.current);
        }

        const nextConsent = await consentAdapterRef.current.syncConsent();
        consentStateRef.current = nextConsent;
        if (active) {
          setConsent(nextConsent);
        }

        adAdapterRef.current = new AdMobAdapter({
          guard: adGuardRef.current,
          clock: { nowMs: () => Date.now() },
          analytics: analyticsRef.current,
          getConsent: () => consentStateRef.current,
          unitIds: adUnitIdsRef.current,
        });

        if (nextConsent.canRequestAds) {
          await adAdapterRef.current.preload();
        }
      } finally {
        if (active) {
          setReady(true);
          await SplashScreen.hideAsync().catch(() => undefined);
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [options.adPolicy, persistAdState]);

  useEffect(() => {
    let previous = AppState.currentState;
    const sub = AppState.addEventListener("change", (next) => {
      const now = Date.now();
      if (next === "background") {
        if (
          activeInternalOverlayCountRef.current === 0 &&
          now >= suppressAppOpenUntilMsRef.current
        ) {
          backgroundedAtMsRef.current = now;
        } else {
          backgroundedAtMsRef.current = null;
        }
      } else if (previous && /inactive|background/.test(previous) && next === "active") {
        const bgStart = backgroundedAtMsRef.current;
        backgroundedAtMsRef.current = null;
        const suppressed =
          activeInternalOverlayCountRef.current > 0 || now < suppressAppOpenUntilMsRef.current;
        if (!suppressed && bgStart !== null) {
          const backgroundDurationMs = Math.max(0, now - bgStart);
          void runWithAppOpenSuppressed(async () => {
            await adAdapterRef.current?.showAppOpen("app_open_resume", backgroundDurationMs);
            await persistAdState();
          });
        }
      }
      previous = next;
    });
    return () => sub.remove();
  }, [persistAdState, runWithAppOpenSuppressed]);

  const recordCoreTaskCompleted = useCallback(
    async (placement = "interstitial_task_complete") => {
      adGuardRef.current.recordCoreAction();
      const result = await runWithAppOpenSuppressed(async () => {
        const shown = await adAdapterRef.current?.showInterstitial(placement);
        await persistAdState();
        return shown;
      });

      const now = Date.now();
      reviewStateRef.current = {
        ...reviewStateRef.current,
        completedJobs: reviewStateRef.current.completedJobs + 1,
      };
      if (shouldRequestStoreReview(reviewStateRef.current, now, options.reviewPolicy)) {
        if (await reviewAdapterRef.current.isAvailable()) {
          await runWithAppOpenSuppressed(() => reviewAdapterRef.current.requestReview());
          reviewStateRef.current = { ...reviewStateRef.current, lastPromptedAtMs: now };
        }
      }
      await storageRef.current.setString(
        META_KEYS.reviewState,
        JSON.stringify(reviewStateRef.current),
      );
      return result;
    },
    [options.reviewPolicy, persistAdState, runWithAppOpenSuppressed],
  );

  const showRewardedUnlock = useCallback(
    async (placement = "rewarded_unlock") => {
      return runWithAppOpenSuppressed(async () => {
        const result = await adAdapterRef.current?.showRewarded(placement);
        await persistAdState();
        return result;
      });
    },
    [persistAdState, runWithAppOpenSuppressed],
  );

  const openPrivacyOptions = useCallback(async () => {
    const nextConsent = await runWithAppOpenSuppressed(() =>
      consentAdapterRef.current.showPrivacyOptionsForm(),
    );
    consentStateRef.current = nextConsent;
    setConsent(nextConsent);
    if (nextConsent.canRequestAds) {
      await adAdapterRef.current?.preload();
    }
    return nextConsent;
  }, [runWithAppOpenSuppressed]);

  const exportLocalBackup = useCallback(async () => {
    return runWithAppOpenSuppressed(() => storageRef.current.exportBackupJson(options.appSlug));
  }, [options.appSlug, runWithAppOpenSuppressed]);

  const clearAllLocalData = useCallback(async () => {
    await storageRef.current.clearAll();
  }, []);

  return {
    ready,
    consent,
    adUnitIds: resolvedAdUnitIds,
    storage: storageRef.current,
    analytics: analyticsRef.current,
    recordCoreTaskCompleted,
    showRewardedUnlock,
    openPrivacyOptions,
    exportLocalBackup,
    clearAllLocalData,
    suppressNextAppOpen,
  };
}
