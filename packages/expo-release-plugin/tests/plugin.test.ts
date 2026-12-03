import { describe, expect, it } from "vitest";
import {
  applySeoriAndroidReleaseGradle,
  createSeoriExpoPlugins,
  SEORI_ANDROID_PROGUARD_RULES,
  SEORI_RELEASE_DEFAULTS,
} from "../src/index";

const SAMPLE_GRADLE = `
android {
    defaultConfig {
        applicationId "com.seorilabs.sample"
        versionCode 1
        versionName "1.0.0"
    }
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.debug
        }
    }
}
`;

describe("@seorilabs/expo-release-plugin", () => {
  it("injects version overrides and fail-closed CI release signing idempotently", () => {
    const once = applySeoriAndroidReleaseGradle(SAMPLE_GRADLE);
    expect(once).toContain('project.hasProperty("versionCodeOverride")');
    expect(once).toContain('project.hasProperty("versionNameOverride")');
    expect(once).toContain("signingConfigs.release");
    expect(once).toContain("key.properties is required for CI release signing.");

    const twice = applySeoriAndroidReleaseGradle(once);
    expect(twice).toBe(once);
  });

  it("builds standard Expo plugin list with safe Google test AdMob App IDs and R8 keep rules by default", () => {
    const plugins = createSeoriExpoPlugins({ splashBackgroundColor: "#0F172A" });
    const buildProps = plugins[0] as [
      string,
      {
        android: {
          compileSdkVersion: number;
          buildToolsVersion: string;
          targetSdkVersion: number;
          extraProguardRules: string;
        };
      },
    ];
    expect(buildProps[0]).toBe("expo-build-properties");
    expect(buildProps[1].android.compileSdkVersion).toBe(SEORI_RELEASE_DEFAULTS.androidCompileSdk);
    expect(buildProps[1].android.buildToolsVersion).toBe(SEORI_RELEASE_DEFAULTS.androidBuildTools);
    expect(buildProps[1].android.targetSdkVersion).toBe(SEORI_RELEASE_DEFAULTS.androidTargetSdk);
    expect(buildProps[1].android.extraProguardRules).toBe(SEORI_ANDROID_PROGUARD_RULES);
    expect(buildProps[1].android.extraProguardRules).toContain(
      "-keep class * extends androidx.room.RoomDatabase { <init>(); }",
    );
    expect(buildProps[1].android.extraProguardRules).toContain(
      "-keep class com.google.android.gms.internal.consent_sdk.** { *; }",
    );
    expect(SEORI_RELEASE_DEFAULTS.androidCompileSdk).toBeGreaterThanOrEqual(37);

    const gma = plugins.find(
      (entry) => Array.isArray(entry) && entry[0] === "react-native-google-mobile-ads",
    ) as [string, { androidAppId: string; iosAppId: string }];
    expect(gma[1].androidAppId).toBe(SEORI_RELEASE_DEFAULTS.testAdMobAndroidAppId);
    expect(gma[1].iosAppId).toBe(SEORI_RELEASE_DEFAULTS.testAdMobIosAppId);
    expect(plugins[plugins.length - 1]).toBe("@seorilabs/expo-release-plugin");
  });

  it("appends app-specific extraProguardRules after central R8 keep rules", () => {
    const plugins = createSeoriExpoPlugins({
      splashBackgroundColor: "#0F172A",
      extraProguardRules: "-keep class com.seorilabs.custom.** { *; }",
    });
    const buildProps = plugins[0] as [string, { android: { extraProguardRules: string } }];
    expect(buildProps[1].android.extraProguardRules).toBe(
      `${SEORI_ANDROID_PROGUARD_RULES}\n-keep class com.seorilabs.custom.** { *; }`,
    );
  });
});
