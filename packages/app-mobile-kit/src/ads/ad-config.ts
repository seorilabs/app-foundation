import { Platform } from "react-native";
import { TestIds } from "react-native-google-mobile-ads";

export interface AdUnitIds {
  banner: string;
  interstitial: string;
  rewarded: string;
  appOpen: string;
}

export interface AdUnitIdOverrides {
  banner?: string;
  interstitial?: string;
  rewarded?: string;
  appOpen?: string;
}

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
}

function selectUnitId(prodValue: string | undefined, testId: string): string {
  const isDev = typeof __DEV__ !== "undefined" && __DEV__;
  if (isDev || !prodValue || prodValue.trim().length === 0) {
    return testId;
  }
  return prodValue.trim();
}

/**
 * Resolves runtime AdMob unit IDs.
 * Note: Expo/Metro only statically inlines `process.env.EXPO_PUBLIC_*` inside app source
 * (not inside `node_modules`). Apps should read `process.env.EXPO_PUBLIC_ADMOB_*` in app code
 * and pass the values via `overrides` (or `useAppBootstrap({ adUnitIds })`).
 */
export function resolveAdUnitIds(overrides?: AdUnitIdOverrides): AdUnitIds {
  if (Platform.OS === "ios") {
    return {
      banner: selectUnitId(
        firstNonEmpty(overrides?.banner, process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID),
        TestIds.ADAPTIVE_BANNER,
      ),
      interstitial: selectUnitId(
        firstNonEmpty(overrides?.interstitial, process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL_ID),
        TestIds.INTERSTITIAL,
      ),
      rewarded: selectUnitId(
        firstNonEmpty(overrides?.rewarded, process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED_ID),
        TestIds.REWARDED,
      ),
      appOpen: selectUnitId(
        firstNonEmpty(overrides?.appOpen, process.env.EXPO_PUBLIC_ADMOB_IOS_APP_OPEN_ID),
        TestIds.APP_OPEN,
      ),
    };
  }

  return {
    banner: selectUnitId(
      firstNonEmpty(overrides?.banner, process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID),
      TestIds.ADAPTIVE_BANNER,
    ),
    interstitial: selectUnitId(
      firstNonEmpty(overrides?.interstitial, process.env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL_ID),
      TestIds.INTERSTITIAL,
    ),
    rewarded: selectUnitId(
      firstNonEmpty(overrides?.rewarded, process.env.EXPO_PUBLIC_ADMOB_ANDROID_REWARDED_ID),
      TestIds.REWARDED,
    ),
    appOpen: selectUnitId(
      firstNonEmpty(overrides?.appOpen, process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_OPEN_ID),
      TestIds.APP_OPEN,
    ),
  };
}
