# @seorilabs/app-core

Platform-independent TypeScript core contracts and policies shared across Seorilabs apps:

- Ports: `ClockPort`, `KeyValueStoragePort`, `AnalyticsPort`, `NoopAnalyticsPort`, `AdConsentPort`, `AdPort`, `ReviewPort`
- `AdFrequencyGuard`: first-session exemption, interstitial cooldown, post-rewarded grace period, daily App Open cap
- `shouldRequestStoreReview`: retention-aware review prompt gate
- 15-locale i18n resolver, formatter, and catalog merger
- Versioned local backup JSON envelope
