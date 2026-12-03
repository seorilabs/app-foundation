# @seorilabs/expo-release-plugin

Central Expo Config Plugin and SDK target defaults for Seorilabs React Native (Expo) apps:

- `SEORI_RELEASE_DEFAULTS`: central `compileSdkVersion` / `buildToolsVersion` / `targetSdkVersion` / `minSdkVersion` / `iosDeploymentTarget` / test AdMob App IDs
- `SEORI_ANDROID_PROGUARD_RULES`: central Android R8 keep rules for WorkManager/Room (`RoomDatabase`, `WorkDatabase_Impl`, `InputMerger`, `ListenableWorker`), Google Mobile Ads, and UMP Consent SDK
- `withSeoriAndroidRelease`: injects `key.properties` fail-closed CI release signing and `-PversionCodeOverride` / `-PversionNameOverride` into `android/app/build.gradle`
- `createSeoriExpoPlugins(options)`: builds the standardized Expo `plugins` array (including `extraProguardRules`) so annual Android `targetSdk` and R8 fixes propagate via package updates without editing every app's `app.config.ts`
