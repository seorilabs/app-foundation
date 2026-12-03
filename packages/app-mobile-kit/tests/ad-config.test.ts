import { afterEach, describe, expect, it, vi } from "vitest";

const { platformState, mockTestIds } = vi.hoisted(() => ({
  platformState: { OS: "android" as "android" | "ios" },
  mockTestIds: {
    ADAPTIVE_BANNER: "ca-app-pub-3940256099942544/9214589741",
    INTERSTITIAL: "ca-app-pub-3940256099942544/1033173712",
    REWARDED: "ca-app-pub-3940256099942544/5224354917",
    APP_OPEN: "ca-app-pub-3940256099942544/9257395921",
  },
}));

vi.mock("react-native", () => ({
  Platform: platformState,
}));

vi.mock("react-native-google-mobile-ads", () => ({
  TestIds: mockTestIds,
}));

import { resolveAdUnitIds } from "../src/ads/ad-config.js";

describe("resolveAdUnitIds", () => {
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;

  afterEach(() => {
    platformState.OS = "android";
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
    delete process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID;
    delete process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID;
  });

  it("uses app-supplied production unit ID overrides in release mode", () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    const units = resolveAdUnitIds({
      banner: " ca-app-pub-1111111111111111/1000000001 ",
      interstitial: "ca-app-pub-1111111111111111/1000000002",
      rewarded: "ca-app-pub-1111111111111111/1000000003",
      appOpen: "ca-app-pub-1111111111111111/1000000004",
    });

    expect(units).toEqual({
      banner: "ca-app-pub-1111111111111111/1000000001",
      interstitial: "ca-app-pub-1111111111111111/1000000002",
      rewarded: "ca-app-pub-1111111111111111/1000000003",
      appOpen: "ca-app-pub-1111111111111111/1000000004",
    });
  });

  it("forces Google test unit IDs when __DEV__ is true even if overrides are provided", () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    const units = resolveAdUnitIds({
      banner: "ca-app-pub-1111111111111111/1000000001",
      interstitial: "ca-app-pub-1111111111111111/1000000002",
      rewarded: "ca-app-pub-1111111111111111/1000000003",
      appOpen: "ca-app-pub-1111111111111111/1000000004",
    });

    expect(units).toEqual({
      banner: mockTestIds.ADAPTIVE_BANNER,
      interstitial: mockTestIds.INTERSTITIAL,
      rewarded: mockTestIds.REWARDED,
      appOpen: mockTestIds.APP_OPEN,
    });
  });

  it("falls back to env or Google test IDs when an override is blank", () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    platformState.OS = "ios";
    process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID = "ca-app-pub-2222222222222222/2000000001";

    const units = resolveAdUnitIds({
      banner: "   ",
      interstitial: "",
    });

    expect(units).toEqual({
      banner: "ca-app-pub-2222222222222222/2000000001",
      interstitial: mockTestIds.INTERSTITIAL,
      rewarded: mockTestIds.REWARDED,
      appOpen: mockTestIds.APP_OPEN,
    });
  });

  it("selects the matching platform section when platform-keyed overrides are passed", () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    const platformInput = {
      android: {
        banner: "ca-app-pub-3333333333333333/3000000001",
        interstitial: "ca-app-pub-3333333333333333/3000000002",
        rewarded: "ca-app-pub-3333333333333333/3000000003",
        appOpen: "ca-app-pub-3333333333333333/3000000004",
      },
      ios: {
        banner: "ca-app-pub-4444444444444444/4000000001",
      },
    };

    platformState.OS = "android";
    expect(resolveAdUnitIds(platformInput)).toEqual(platformInput.android);

    platformState.OS = "ios";
    expect(resolveAdUnitIds(platformInput)).toEqual({
      banner: "ca-app-pub-4444444444444444/4000000001",
      interstitial: mockTestIds.INTERSTITIAL,
      rewarded: mockTestIds.REWARDED,
      appOpen: mockTestIds.APP_OPEN,
    });
  });
});
