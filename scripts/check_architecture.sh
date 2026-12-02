#!/usr/bin/env bash
set -euo pipefail

scan_paths=(
  "packages/app-core/src"
  "packages/app-core/tests"
)

forbidden_pattern='(from|import|require|extends)\s+.*(react-native|@react-native|expo|firebase|Firebase|firestore|Firestore|AppsInToss|StoreKit|BillingClient|AdMob|NativeModules|google-mobile-ads)'

if grep -rnE "${forbidden_pattern}" "${scan_paths[@]}"; then
  echo "Architecture boundary violation in packages/app-core." >&2
  exit 1
fi

echo "Architecture boundary check passed."
