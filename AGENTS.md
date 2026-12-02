# Agent Instructions — app-foundation

- 이 저장소는 **Public 모노레포**이며, 모든 패키지는 공개 npm(`@seorilabs/*`, MIT)으로 발행한다. 비밀값·키스토어·실운영 광고 ID를 절대 커밋하지 않는다.
- `packages/app-core`에는 React Native, Expo, AdMob, Firebase 등 플랫폼 SDK를 import하지 않는다(`pnpm run check:architecture`).
- **UI 경계**: 스플래시 이미지·홈 레이아웃·디자인 테마·제품 도메인 화면은 이 라이브러리에 넣지 않는다. 헤드리스 훅·어댑터·빌드 플러그인만 제공한다(Google Play 반복 콘텐츠·스팸 방지).
- 3개 패키지 버전은 동일하게 유지한다(`pnpm run check:versions`).
- 변경 후 `pnpm run check`와 `actionlint`를 통과시킨다.
