# @seorilabs/app-mobile-kit

Headless React Native (Expo) adapters and lifecycle hooks shared across Seorilabs apps.
Visual layout, navigation, branding, icons, and domain screens intentionally remain app-owned so each app stays independent.

Includes:
- `useAppBootstrap`: native Splash hold/release, SQLite state hydration, UMP consent sync, AdMob preload (accepts app-source-inlined `adUnitIds` because Expo/Metro skips `EXPO_PUBLIC_*` inlining in `node_modules`), foreground App Open resume, In-App Review gate, JSON backup export, and full local data deletion
- `AdMobAdapter`, `UmpConsentAdapter`, `AnchoredBanner`, `resolveAdUnitIds`
- `createAnalyticsAdapter` (Zero-Firebase `NoopAnalyticsPort` default, optional custom adapter)
- `SqliteKvStorage`, `ExpoStoreReviewAdapter`
- `COMMON_TRANSLATIONS` (15 languages for settings, privacy options, backup, delete confirmation, support)
