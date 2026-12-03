import { type ConfigPlugin, withAppBuildGradle } from "@expo/config-plugins";

const SEORI_SIGNING_MARKER = "// [seorilabs-release-signing]";
const SEORI_VERSION_MARKER = "// [seorilabs-version-override]";

export const SEORI_RELEASE_DEFAULTS = {
  androidCompileSdk: 37,
  androidBuildTools: "37.0.0",
  androidTargetSdk: 36,
  androidMinSdk: 24,
  iosDeploymentTarget: "16.4",
  testAdMobAndroidAppId: "ca-app-pub-3940256099942544~3347511713",
  testAdMobIosAppId: "ca-app-pub-3940256099942544~1458002511",
} as const;

export const SEORI_ANDROID_PROGUARD_RULES = [
  "# Seorilabs Android R8 keep rules (WorkManager/Room + Google Mobile Ads + UMP Consent SDK)",
  "-keep class * extends androidx.room.RoomDatabase { <init>(); }",
  "-keep class * extends androidx.work.InputMerger { <init>(); }",
  "-keep class * extends androidx.work.ListenableWorker { <init>(android.content.Context, androidx.work.WorkerParameters); }",
  "-keep class androidx.work.impl.WorkDatabase_Impl { <init>(); }",
  "-keep class com.google.android.gms.internal.consent_sdk.** { *; }",
  "-keep public class com.google.android.gms.ads.** { public *; }",
  "-keep public class com.google.ads.** { public *; }",
  "-keep class com.google.ads.mediation.admob.AdMobAdapter { *; }",
].join("\n");

export function applySeoriAndroidReleaseGradle(contents: string): string {
  let updated = contents;

  if (!updated.includes(SEORI_SIGNING_MARKER)) {
    const propertiesHeader = `${SEORI_SIGNING_MARKER}
import java.util.Properties
def seoriKeystorePropsFile = rootProject.file("key.properties")
def seoriKeystoreProps = new Properties()
if (seoriKeystorePropsFile.exists()) {
    seoriKeystorePropsFile.withInputStream { stream -> seoriKeystoreProps.load(stream) }
}
`;
    updated = `${propertiesHeader}\n${updated}`;
  }

  if (!updated.includes(SEORI_VERSION_MARKER)) {
    updated = updated.replace(
      /versionCode\s+\d+/,
      `${SEORI_VERSION_MARKER}\n        versionCode (project.hasProperty("versionCodeOverride") ? project.property("versionCodeOverride").toString().toInteger() : 1)`,
    );
    updated = updated.replace(
      /versionName\s+"[^"]*"/,
      `versionName (project.hasProperty("versionNameOverride") ? project.property("versionNameOverride").toString() : "0.1.0")`,
    );
  }

  if (!updated.includes("signingConfigs.release")) {
    updated = updated.replace(
      /signingConfigs\s*\{/,
      `signingConfigs {
        release {
            if (seoriKeystorePropsFile.exists()) {
                storeFile file(seoriKeystoreProps.getProperty("storeFile"))
                storePassword seoriKeystoreProps.getProperty("storePassword")
                keyAlias seoriKeystoreProps.getProperty("keyAlias")
                keyPassword seoriKeystoreProps.getProperty("keyPassword")
            }
        }`,
    );

    updated = updated.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      `$1if (System.getenv("CI") == "true" && !seoriKeystorePropsFile.exists()) {
                throw new GradleException("key.properties is required for CI release signing.")
            }
            signingConfig (seoriKeystorePropsFile.exists() ? signingConfigs.release : signingConfigs.debug)`,
    );
  }

  return updated;
}

export const withSeoriAndroidRelease: ConfigPlugin = (config) => {
  return withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = applySeoriAndroidReleaseGradle(modConfig.modResults.contents);
    return modConfig;
  });
};

export interface SeoriExpoPluginsOptions {
  splashBackgroundColor: string;
  splashImage?: string;
  splashImageWidth?: number;
  adMobAndroidAppId?: string;
  adMobIosAppId?: string;
  userTrackingUsageDescription?: string;
  includeSqlite?: boolean;
  extraProguardRules?: string;
}

export type ExpoPluginEntry = string | [string, Record<string, unknown>];

export function createSeoriExpoPlugins(options: SeoriExpoPluginsOptions): ExpoPluginEntry[] {
  const androidAppId =
    options.adMobAndroidAppId?.trim() || SEORI_RELEASE_DEFAULTS.testAdMobAndroidAppId;
  const iosAppId = options.adMobIosAppId?.trim() || SEORI_RELEASE_DEFAULTS.testAdMobIosAppId;
  const trackingDescription =
    options.userTrackingUsageDescription ??
    "This identifier will be used to deliver more relevant ads and keep the app free.";
  const extraProguardRules = options.extraProguardRules?.trim()
    ? `${SEORI_ANDROID_PROGUARD_RULES}\n${options.extraProguardRules.trim()}`
    : SEORI_ANDROID_PROGUARD_RULES;

  const plugins: ExpoPluginEntry[] = [
    [
      "expo-build-properties",
      {
        android: {
          compileSdkVersion: SEORI_RELEASE_DEFAULTS.androidCompileSdk,
          buildToolsVersion: SEORI_RELEASE_DEFAULTS.androidBuildTools,
          targetSdkVersion: SEORI_RELEASE_DEFAULTS.androidTargetSdk,
          minSdkVersion: SEORI_RELEASE_DEFAULTS.androidMinSdk,
          extraProguardRules,
        },
        ios: {
          deploymentTarget: SEORI_RELEASE_DEFAULTS.iosDeploymentTarget,
        },
      },
    ],
    "expo-localization",
  ];

  if (options.includeSqlite !== false) {
    plugins.push("expo-sqlite");
  }

  plugins.push(
    [
      "expo-splash-screen",
      {
        backgroundColor: options.splashBackgroundColor,
        image: options.splashImage ?? "./assets/splash-icon.png",
        imageWidth: options.splashImageWidth ?? 160,
        resizeMode: "contain",
      },
    ],
    [
      "react-native-google-mobile-ads",
      {
        androidAppId,
        iosAppId,
        delayAppMeasurementInit: true,
        userTrackingUsageDescription: trackingDescription,
      },
    ],
    "@seorilabs/expo-release-plugin",
  );

  return plugins;
}

export default withSeoriAndroidRelease;
