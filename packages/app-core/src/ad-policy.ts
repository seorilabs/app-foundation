import type { AdShowResult } from "./ports.js";

export interface AdPolicyConfig {
  exemptFirstSession: boolean;
  interstitialCooldownMs: number;
  minActionsBeforeInterstitial: number;
  maxAppOpenPerDay: number;
  appOpenCooldownMs: number;
  postRewardedGraceMs: number;
  minAppOpenBackgroundMs: number;
}

export const DEFAULT_AD_POLICY_CONFIG: AdPolicyConfig = {
  exemptFirstSession: true,
  interstitialCooldownMs: 120_000,
  minActionsBeforeInterstitial: 2,
  maxAppOpenPerDay: 2,
  appOpenCooldownMs: 1_800_000,
  postRewardedGraceMs: 180_000,
  minAppOpenBackgroundMs: 30_000,
};

export interface AdFrequencyState {
  sessionCount: number;
  actionsInCurrentSession: number;
  lastInterstitialAtMs: number | null;
  lastRewardedAtMs: number | null;
  lastAppOpenAtMs: number | null;
  appOpenDayKey: string;
  appOpenCountToday: number;
}

export function utcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function createInitialAdFrequencyState(nowMs: number): AdFrequencyState {
  return {
    sessionCount: 1,
    actionsInCurrentSession: 0,
    lastInterstitialAtMs: null,
    lastRewardedAtMs: null,
    lastAppOpenAtMs: null,
    appOpenDayKey: utcDayKey(nowMs),
    appOpenCountToday: 0,
  };
}

export class AdFrequencyGuard {
  private readonly config: AdPolicyConfig;
  private state: AdFrequencyState;

  constructor(initialState: AdFrequencyState, config: Partial<AdPolicyConfig> = {}) {
    this.config = { ...DEFAULT_AD_POLICY_CONFIG, ...config };
    this.state = { ...initialState };
  }

  getState(): AdFrequencyState {
    return { ...this.state };
  }

  startNewSession(nowMs: number): void {
    this.rolloverDayIfNeeded(nowMs);
    this.state.sessionCount += 1;
    this.state.actionsInCurrentSession = 0;
  }

  recordCoreAction(): void {
    this.state.actionsInCurrentSession += 1;
  }

  canShowInterstitial(nowMs: number, canRequestAds: boolean): AdShowResult {
    if (!canRequestAds) {
      return { shown: false, rewarded: false, reason: "no_consent" };
    }
    if (this.config.exemptFirstSession && this.state.sessionCount <= 1) {
      return { shown: false, rewarded: false, reason: "first_session_exempt" };
    }
    if (this.state.actionsInCurrentSession < this.config.minActionsBeforeInterstitial) {
      return { shown: false, rewarded: false, reason: "min_actions_not_met" };
    }
    if (
      this.state.lastInterstitialAtMs !== null &&
      nowMs - this.state.lastInterstitialAtMs < this.config.interstitialCooldownMs
    ) {
      return { shown: false, rewarded: false, reason: "cooldown" };
    }
    if (
      this.state.lastRewardedAtMs !== null &&
      nowMs - this.state.lastRewardedAtMs < this.config.postRewardedGraceMs
    ) {
      return { shown: false, rewarded: false, reason: "cooldown" };
    }
    return { shown: true, rewarded: false };
  }

  recordInterstitialShown(nowMs: number): void {
    this.state.lastInterstitialAtMs = nowMs;
    this.state.actionsInCurrentSession = 0;
  }

  canShowRewarded(canRequestAds: boolean): AdShowResult {
    if (!canRequestAds) {
      return { shown: false, rewarded: false, reason: "no_consent" };
    }
    return { shown: true, rewarded: false };
  }

  recordRewardedCompleted(nowMs: number): void {
    this.state.lastRewardedAtMs = nowMs;
  }

  canShowAppOpen(
    nowMs: number,
    canRequestAds: boolean,
    backgroundDurationMs?: number,
  ): AdShowResult {
    this.rolloverDayIfNeeded(nowMs);
    if (!canRequestAds) {
      return { shown: false, rewarded: false, reason: "no_consent" };
    }
    if (this.config.exemptFirstSession && this.state.sessionCount <= 1) {
      return { shown: false, rewarded: false, reason: "first_session_exempt" };
    }
    if (this.state.appOpenCountToday >= this.config.maxAppOpenPerDay) {
      return { shown: false, rewarded: false, reason: "daily_cap" };
    }
    if (
      backgroundDurationMs !== undefined &&
      backgroundDurationMs < this.config.minAppOpenBackgroundMs
    ) {
      return { shown: false, rewarded: false, reason: "cooldown" };
    }
    if (
      this.state.lastInterstitialAtMs !== null &&
      nowMs - this.state.lastInterstitialAtMs < this.config.interstitialCooldownMs
    ) {
      return { shown: false, rewarded: false, reason: "cooldown" };
    }
    if (
      this.state.lastRewardedAtMs !== null &&
      nowMs - this.state.lastRewardedAtMs < this.config.postRewardedGraceMs
    ) {
      return { shown: false, rewarded: false, reason: "cooldown" };
    }
    if (
      this.state.lastAppOpenAtMs !== null &&
      nowMs - this.state.lastAppOpenAtMs < this.config.appOpenCooldownMs
    ) {
      return { shown: false, rewarded: false, reason: "cooldown" };
    }
    return { shown: true, rewarded: false };
  }

  recordAppOpenShown(nowMs: number): void {
    this.rolloverDayIfNeeded(nowMs);
    this.state.lastAppOpenAtMs = nowMs;
    this.state.appOpenCountToday += 1;
  }

  private rolloverDayIfNeeded(nowMs: number): void {
    const today = utcDayKey(nowMs);
    if (this.state.appOpenDayKey !== today) {
      this.state.appOpenDayKey = today;
      this.state.appOpenCountToday = 0;
    }
  }
}
