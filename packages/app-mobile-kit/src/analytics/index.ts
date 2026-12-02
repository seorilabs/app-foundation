import { NoopAnalyticsPort, type AnalyticsPort } from "@seorilabs/app-core";

export interface AnalyticsFactoryOptions {
  /** Optional custom adapter (e.g., shared Firebase Analytics-Lite for scaled apps). */
  customAdapter?: AnalyticsPort;
}

export function createAnalyticsAdapter(options: AnalyticsFactoryOptions = {}): AnalyticsPort {
  return options.customAdapter ?? new NoopAnalyticsPort();
}
