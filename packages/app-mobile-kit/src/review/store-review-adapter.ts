import * as StoreReview from "expo-store-review";
import type { ReviewPort } from "@seorilabs/app-core";

export class ExpoStoreReviewAdapter implements ReviewPort {
  async isAvailable(): Promise<boolean> {
    return StoreReview.isAvailableAsync();
  }

  async requestReview(): Promise<void> {
    if (await StoreReview.hasAction()) {
      await StoreReview.requestReview();
    }
  }
}
