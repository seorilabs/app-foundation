# Seorilabs App Foundation

Seorilabs React Native(Expo) 광고형·오프라인 우선 앱들이 공통으로 소비하는 **공개 npm 라이브러리 모노레포**입니다.
앱별 UI·브랜딩·도메인 로직은 각 앱 저장소가 독립 소유하고, 보이지 않는 인프라·정책·빌드 플러그인만 여기서 중앙 관리합니다.

## 패키지 구성

| 패키지 | 역할 |
| --- | --- |
| [`@seorilabs/app-core`](packages/app-core/README.md) | 순수 TS 포트, `AdFrequencyGuard`, `shouldRequestStoreReview`, 15개 언어 i18n, `BackupEnvelope` |
| [`@seorilabs/app-mobile-kit`](packages/app-mobile-kit/README.md) | 헤드리스 Expo 어댑터(`useAppBootstrap` 스플래시·UMP·AdMob·App Open 수명주기, `AnchoredBanner`, SQLite 백업·삭제, Zero-Firebase 기본 지표 팩토리, 15개 언어 공통 설정 문구) |
| [`@seorilabs/expo-release-plugin`](packages/expo-release-plugin/README.md) | Expo Config Plugin(`withSeoriAndroidRelease` 서명·버전 오버라이드, 연례 `compileSdk`/`targetSdk` 중앙 프리셋 `createSeoriExpoPlugins`) |

## 자동 반영 흐름

1. 이 저장소에서 공통 로직(스플래시 제어, 광고 쿨다운, UMP, 연례 `targetSdk` 상향 등)을 수정하고 3개 패키지 버전을 함께 올린 뒤 `vX.Y.Z` 태그를 푸시합니다.
2. `.github/workflows/publish.yml`이 **npm OIDC Trusted Publishing**으로 공개 npm(`registry.npmjs.org`)에 자동 발행합니다.
3. 각 앱 저장소의 **Renovate**(`.github/renovate.json`)가 `@seorilabs/*`의 patch·minor 업데이트 PR을 자동 생성하고, 무료 `ubuntu-latest` `Static Checks`가 통과하면 `main`에 자동 머지합니다.
4. 다음 릴리즈 태그·빌드 시 모든 앱에 변경이 자동 반영됩니다.

## 최초 1회 npm 부트스트랩 (신규 패키지명 등록)

npmjs.com Trusted Publishing은 패키지가 처음 생성된 뒤 등록할 수 있습니다. 최초 `0.1.0` 1회만 유지보수자가 아래 명령을 실행한 뒤 npmjs.com에서 OIDC Trusted Publisher를 연결합니다.

```bash
npm login
bash scripts/bootstrap-first-publish.sh
```

## 로컬 검증

```bash
pnpm install
pnpm run check
```
