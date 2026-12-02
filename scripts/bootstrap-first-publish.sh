#!/usr/bin/env bash
set -euo pipefail

# One-time bootstrap publish for brand-new @seorilabs/* packages on npmjs.com.
# After 0.1.0 exists on npmjs.com, register GitHub OIDC Trusted Publisher on each package
# (owner: seorilabs, repo: app-foundation, workflow: publish.yml), then all future releases
# publish automatically on git tags `v*.*.*` without any npm token.

if ! npm whoami >/dev/null 2>&1; then
  echo "npm에 먼저 로그인하세요: npm login" >&2
  exit 1
fi

corepack enable
corepack prepare pnpm@11.3.0 --activate
pnpm install --frozen-lockfile
pnpm run check

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

for dir in packages/app-core packages/app-mobile-kit packages/expo-release-plugin; do
  tgz="$(cd "$dir" && pnpm pack --pack-destination "$tmp_dir" | tail -n 1)"
  echo "Publishing $tgz..."
  npm publish "$tgz" --access public --provenance=false
done

echo
echo "최초 게시 완료. 이제 npmjs.com에서 아래 3개 패키지의 Settings -> Trusted Publisher에"
echo "GitHub Actions (owner: seorilabs, repository: app-foundation, workflow: publish.yml)을 등록하세요:"
echo "  - https://www.npmjs.com/package/@seorilabs/app-core/access"
echo "  - https://www.npmjs.com/package/@seorilabs/app-mobile-kit/access"
echo "  - https://www.npmjs.com/package/@seorilabs/expo-release-plugin/access"
