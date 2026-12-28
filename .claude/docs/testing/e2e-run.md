# E2E 실행 · 목서버 · CI (Maestro)

E2E를 직접 돌리거나 목서버·빌드·CI를 고칠 때

## 목서버

- E2E는 `pnpm mock`을 **새로 띄워서** 돌림. Render 목서버는 쓰지 않음
  - 목서버 상태가 메모리에 있어서 결과가 바뀜: 첫 로그인만 신규 가입(`isNewUser`), 등록한 구독·알림 설정도 남음 (`mocks/db.ts`)
  - Render 무료 플랜은 잠들었다 깨면 상태 초기화, 팀원끼리 상태 공유
- 실행 전마다 목서버를 처음 상태로 (이전 실행의 구독·가입 상태가 남으면 결과가 달라짐): `E2E=1 pnpm mock`으로 띄우고 `curl -X POST http://localhost:9090/e2e/reset`, 또는 목서버 재시작
  - `/e2e/reset`은 `E2E=1`일 때만 생김 (`mocks/handlers/e2e.ts`). Render 공용 목서버엔 없음
- 앱은 **Release**로 빌드해야 셸에서 준 `EXPO_PUBLIC_API_URL`이 들어감. 개발 빌드는 `expo/virtual/env.js`가 `.env.local` 값을 셸 값 위에 덮어써서 Render로 요청함

## 로컬 실행

- **지금은 iOS만** (프로젝트 결정)
- 준비 (한 번): Java 17 (`brew install openjdk@17` + PATH), Maestro CLI (`curl -Ls "https://get.maestro.mobile.dev" | bash`). 앱이 아니라 Mac에 설치
- 빌드 (처음, 앱 코드가 바뀌었을 때): `HOG_DRY_RUN=1 EXPO_PUBLIC_E2E=1 EXPO_PUBLIC_API_URL=http://localhost:9090 npx expo run:ios --configuration Release --no-bundler` (`HOG_DRY_RUN`은 소스맵 업로드 건너뜀, 없으면 빌드 실패)
  - 앱은 로컬 Xcode로 시뮬레이터 빌드 (CI는 인증서 없이, EAS 횟수 무관)
  - `ios/`가 없으면 prebuild가 돌며 `package.json` `scripts`를 바꿈 → 커밋하지 말고 되돌림 (`.claude/docs/deploy.md`)
- 실행: `E2E=1 pnpm mock`을 띄워 두고 `sh scripts/e2e.sh` (`maestro test`를 한 번만 띄워 이어서 돌림. 목서버 초기화는 플로우마다 `onFlowStart`의 `subflows/reset-mock.js`. 실패해도 끝까지 돌고 마지막에 결과를 모아 보여 줌. 하나만 돌릴 땐 `sh scripts/e2e.sh .maestro/{도메인}-{여정}.yml`)
  - 켜진 시뮬레이터가 하나여야 함 (여러 대면 Maestro가 아무거나 고름). E2E 도중엔 같은 시뮬레이터에서 Expo Go·개발 서버를 쓰지 않음
  - `package.json` `scripts`에 넣지 않음: 네이티브 지문(`packageJson:scripts`)이 바뀌어 dev 머지 때 EAS 빌드가 돎
- 실패한 실행이 알림 권한 팝업을 띄운 채 끝나면 다음 실행에서 팝업이 화면을 가림 → 시뮬레이터에서 팝업을 닫고 다시 실행
- 로컬 iPhone 시뮬레이터에서 8개 전체 약 6~7분 (플로우당 30초~1분)
- 로컬 실행은 플로우가 지나가는 화면·`testID`·목서버 핸들러를 바꿨을 때 관련 플로우만. 문서·스타일만 바꾼 PR은 생략. PR에서 전체를 보려면 Actions 탭 수동 실행

## CI (`.github/workflows/e2e.yml`)

- PR에서는 돌리지 않음 (네이티브 빌드가 20분 넘게 걸림). dev 머지 중 앱·목서버·플로우가 바뀐 것(`paths`)과 Actions 탭 수동 실행만, 전체. dev 머지 때 E2E가 실패해도 배포(`deploy.yml`)는 막지 않음
- CI 실측 (2026-11-29, 8개): 네이티브가 그대로면(캐시) 전체 약 20~24분, 바뀌면 약 37분. 바꾸기 전엔 50~75분
- `build` job이 `.app`을 만들고 `e2e` job 3개가 플로우를 나눠 동시에 실행 (루트 플로우를 이름순으로 3개씩 건너 고름. 새 플로우는 자동 배정). 고른 플로우는 `--config`의 `flows`로 넘기고 폴더째 실행: 플로우 파일을 여러 개 나열하면 maestro가 `assets/` 이미지를 못 찾음
- 빌드한 `.app`을 네이티브 지문 키로 캐시하고, 지문이 같으면 빌드 없이 JS 번들만 새로 넣음. PR에서 만든 캐시는 그 PR만 써서 dev 첫 실행은 다시 전체 빌드
- 실패한 플로우는 최대 2번 더 실행 (드라이버가 못 떠 결과가 없으면 시뮬레이터를 재부팅하고 그 묶음 전체). 세 번 다 실패해야 실패. runner가 느려 드라이버 시작·대기 시간 초과가 가끔 나서. 다시 실행한 플로우는 Actions 경고에 남으니 같은 플로우가 자주 보이면 원인을 고침
- dev 머지 E2E에서 job이 macOS runner를 못 받아 취소되면(GitHub 용량 부족, 2026-12-18 연속 발생) `e2e-rerun.yml`이 실행이 끝난 뒤 실패한 job을 다시 실행 (3번째 시도까지). 테스트 실패가 섞였거나 다음 머지로 취소된 실행은 그대로 둠
- CI 빌드는 팀 없이 로컬 서명(`CODE_SIGN_IDENTITY=-`). Apple 로그인·푸시 entitlement가 있으면 `expo run:ios`가 시뮬레이터 빌드에도 인증서를 요구하는데 runner엔 없음. 서명을 아예 끄면(`CODE_SIGNING_ALLOWED=NO`) 키체인이 `-34018`로 실패해 로그인이 안 됨
