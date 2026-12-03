# @seorilabs/expo-release-plugin

Central Expo Config Plugin and SDK target defaults for Seorilabs React Native (Expo) apps:

- `SEORI_RELEASE_DEFAULTS`: central `compileSdkVersion` / `buildToolsVersion` / `targetSdkVersion` / `minSdkVersion` / `iosDeploymentTarget` / test AdMob App IDs
- `withSeoriAndroidRelease`: injects `key.properties` fail-closed CI release signing and `-PversionCodeOverride` / `-PversionNameOverride` into `android/app/build.gradle`
- `createSeoriExpoPlugins(options)`: builds the standardized Expo `plugins` array so annual Android `targetSdk` bumps propagate via package updates without editing every app's `app.config.ts`
