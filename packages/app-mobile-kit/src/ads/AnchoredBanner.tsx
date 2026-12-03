import { StyleSheet, View } from "react-native";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";
import { resolveAdUnitIds, type AdUnitIdInput } from "./ad-config.js";

export interface AnchoredBannerProps {
  canRequestAds: boolean;
  unitId?: string;
  adUnitIds?: AdUnitIdInput;
  backgroundColor?: string;
  dividerColor?: string;
}

export function AnchoredBanner({
  canRequestAds,
  unitId,
  adUnitIds,
  backgroundColor = "#0F172A",
  dividerColor = "#334155",
}: AnchoredBannerProps) {
  if (!canRequestAds) {
    return null;
  }

  const resolvedUnitId = unitId ?? resolveAdUnitIds(adUnitIds).banner;
  return (
    <View style={[styles.container, { backgroundColor, borderTopColor: dividerColor }]}>
      <BannerAd unitId={resolvedUnitId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    paddingBottom: 6,
  },
});
