---
paths:
  - '.maestro/**'
---

# E2E 테스트 규칙 (Maestro)

기준: [Maestro](https://docs.maestro.dev/) · [Maestro React Native](https://docs.maestro.dev/get-started/supported-platform/react-native). 문법은 기억 말고 문서 확인

## 왜 Maestro, 왜 EAS Workflows가 아닌가

- Maestro는 빌드된 앱을 밖에서 조작함. 앱에 넣는 코드·네이티브 설정이 없어 CNG와 맞음
- EAS Workflows `type: maestro` job은 쓰지 않음: 무료 플랜에서 실행 불가 ([Expo pricing](https://expo.dev/pricing)), workflow 안의 빌드도 iOS 빌드 한도에서 빠짐
- 대신 앱은 로컬 Xcode로 시뮬레이터 빌드 (CI는 인증서 없이, EAS 횟수 무관)

## E2E 대상 고르기

E2E는 적게, 제품 핵심 가치를 지나는 **사용자 여정** 단위로 ([The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html): "Write _very few_ high-level tests"). 도메인마다 하나씩 짜지 않음

**E2E로 확인할 것** (실기기에서만 확인되는 것)

- 여러 화면·도메인을 지나는 여정 (예: 등록한 구독이 홈에 보임)
- 네이티브 동작: OS 권한 팝업, SecureStore 토큰 유지, 키보드, 내비게이션 스택(뒤로 가기)

**Jest로 넘길 것** (Jest로 확인 가능하면 E2E에서 하지 않음)

- 화면 하나 안의 상태·문구·분기, 화면 전환 하나(`renderRouter`)

**지금 있는 여정** (`.maestro/`, 8개. 실행 시간은 아래 "실행". 실행 시간·깨지는 빈도를 보고 더 늘릴지 정함)

1. `auth-login-to-home`: 로그인 → 온보딩 → 알림 권한 → 홈
2. `register-manual-shows-on-home`: 직접 등록 → 홈 구독 수·구독 관리에 보임
3. `checkup-to-cancel`: 점검 → 해지 이유 → 해지 안내(외부 링크 갔다 옴) → 구독 종료 → 재등록(다음 결제일 다이얼) → 구독 중
4. `auth-logout`: 마이페이지 → 로그아웃 → 로그인 화면
5. `register-custom-input`: 목록에 없는 서비스를 키보드로 입력해 등록 → 구독 관리에 보임
6. `register-screenshot`: 사진 보관함에서 고르기 → 분석 → 불러온 구독 등록 → 구독 관리에 보임
7. `auth-withdraw`: 마이페이지 → 회원 탈퇴 → 로그인 화면 → 다시 로그인하면 신규 가입(온보딩)
8. `auth-session-persist`: 로그인 → 앱 종료 → 다시 실행하면 로그인 없이 홈 (키체인 토큰으로 세션 확인 S-01)

**지금 제외**: Google 인증 창(Gmail)은 앱 밖 화면이라 조작 여부 미확인. 캘린더는 Jest로

## 선택자 ([React Native](https://docs.maestro.dev/get-started/supported-platform/react-native) · [Selectors](https://docs.maestro.dev/reference/selectors/core-selectors))

- **`testID` 우선** (문구 변경에 안 깨짐). RN `testID`는 Maestro `id`로 찾음
- `testID`는 E2E 여정이 누르거나 확인하는 요소에만 붙임. 공통 컴포넌트가 `testID` prop을 안 받으면 optional prop으로 추가해 `Pressable` 등에 그대로 넘김
- 이름은 kebab-case `{화면}-{요소}` (예: `login-apple`, `home-screen`)
- `text`·`id`는 기본이 정규식이고 **전체 일치** → `$`·`[` 같은 문자는 이스케이프. 같은 선택자가 여러 개면 `index`(0부터)
- 행 전체가 버튼인 목록(`ListItem` 등)은 안쪽 글자 대신 접근성 라벨(예: `Spotify 상세`)로 보임 → 내용 확인은 `'Spotify.*'`처럼
- 외부 링크(Safari·App Store)로 나갔다 돌아오는 건 `launchApp: { stopApp: false }`
- 바텀시트(`BottomSheet`) 안의 다이얼은 접근성 트리에 안 잡혀 `testID`로 못 찾음 → 줄을 화면 비율 좌표로 탭 (`tapOn: { point }`)
- 목서버는 저장한 다음 결제일 대신 '오늘 이후 첫 결제일'을 계산해 돌려줌 (`mocks/db.ts` `nextBilling`) → 날짜를 바꾼 결과는 응답 날짜로 확인하지 않음
- 새 시뮬레이터(CI 포함)는 소프트웨어 키보드가 뜸. 키보드가 가린 자리를 탭하면 키가 눌림 → 입력 뒤엔 사용자처럼 입력칸 밖 빈 곳을 탭해 키보드를 내림. `hideKeyboard`는 숫자 키패드에서 실패
  - 하드웨어 키보드가 연결된 로컬 시뮬레이터는 키보드가 안 떠서 이런 문제가 숨음 → 플로우를 새로 짜면 새 시뮬레이터에서도 한 번 돌려 봄
- iOS 사진 보관함은 시스템 화면이라 `testID`가 없음 → 사진은 `scripts/e2e.sh`가 실행 전에 `xcrun simctl addmedia`로 넣음(맨 앞에 들어감. 플로우의 `addMedia`는 CI에서 가끔 5분 멈춰 쓰지 않음) 칸은 `id: 'PXGGridLayout-Info'` + `index: 0`, 완료는 `'완료|Done'`. 테스트 이미지는 `.maestro/assets/`

## 목서버

- E2E는 `pnpm mock`을 **새로 띄워서** 돌림. Render 목서버는 쓰지 않음
  - 목서버 상태가 메모리에 있어서 결과가 바뀜: 첫 로그인만 신규 가입(`isNewUser`) → 온보딩, 이후는 홈 (`mocks/handlers/auth.ts`)
  - Render 무료 플랜은 잠들었다 깨면 상태 초기화, 팀원끼리 상태 공유
- 실행 전마다 목서버를 처음 상태로 (가입 상태가 남으면 다음 실행은 온보딩 없이 홈으로 감): `E2E=1 pnpm mock`으로 띄우고 `curl -X POST http://localhost:9090/e2e/reset`, 또는 목서버 재시작
  - `/e2e/reset`은 `E2E=1`일 때만 생김 (`mocks/handlers/e2e.ts`). Render 공용 목서버엔 없음
- 앱은 **Release**로 빌드해야 셸에서 준 `EXPO_PUBLIC_API_URL`이 들어감. 개발 빌드는 `expo/virtual/env.js`가 `.env.local` 값을 셸 값 위에 덮어써서 Render로 요청함

## 권한 ([launchApp](https://docs.maestro.dev/reference/commands-available/launchapp) · [setPermissions](https://docs.maestro.dev/reference/commands-available/setpermissions))

- 기본값은 모든 권한 허용. 단 iOS 알림은 시스템 팝업이 뜨고, Maestro가 영어 시뮬레이터에선 Allow를 자동으로 누르지만 한국어 시뮬레이터에선 안 누름 → 플로우에서 `tapOn`(`text: '허용|Allow'`, `optional: true`)
- 실패한 실행이 팝업을 띄운 채 끝나면 다음 실행에서 팝업이 화면을 가림 → 시뮬레이터에서 팝업을 닫고 다시 실행
- 거부 경로는 `launchApp`의 `permissions` (`all: deny` 후 필요한 것만 `allow`). 플로우 중간엔 `setPermissions`

## 로그인

- 네이티브 로그인 창(Apple·Google)은 Maestro로 조작 불가 → 셸에서 `EXPO_PUBLIC_E2E=1`을 주고 Release 빌드하면 창 없이 임시 토큰으로 목서버에 로그인 (`src/hooks/useLogin.ts`)

## 기다리기 ([Wait commands](https://docs.maestro.dev/maestro-flows/flow-control-and-logic/wait-commands))

- 나타나는 요소는 `assertVisible`, 사라지는 요소는 `assertNotVisible` (둘 다 그 상태가 될 때까지 계속 확인)
- **누르기·확인 전엔 항상 `extendedWaitUntil` + `timeout: 60000`**: `tapOn`(id·text) 앞에 같은 대상을 기다리고, 확인은 `assertVisible` 대신 이걸로. CI runner는 로컬보다 4~5배 느려 기본 대기(약 17초)를 자주 넘김 (2026-11-29 실행). 뜨는 즉시 넘어가서 빠른 환경에선 느려지지 않음
- 좌표 탭(`point`)은 그 화면의 다른 요소를 먼저 기다림. OS 팝업처럼 늦게 뜰 수 있는 `optional` 탭은 `retry` 안에서 다음 화면 대기와 묶음 (`auth-login-to-home`)
- 움직이는 요소는 `waitForAnimationToEnd`, 탭이 안 먹히면 `tapOn`에 `retryTapIfNoChange: true`

## 파일 위치

```txt
.maestro/
├─ auth-login-to-home.yml     # 여정 하나 = 파일 하나. 루트에만 둠
└─ subflows/                  # runFlow로 호출하는 공통 단계 (로그인 등)
   └─ login.yml
```

- `maestro test .maestro/`는 루트의 YAML만 실행 (`config.yaml` `flows` 기본값 `*`, [Workspace configuration](https://docs.maestro.dev/api-reference/configuration/workspace-configuration)) → 여정은 루트에, 서브플로우는 `subflows/`에 두면 테스트로 안 돌아감. 도메인 폴더로 나누지 않음
- 파일 이름은 `{도메인}-{여정}.yml` (예: `auth-login-to-home.yml`, `checkup-to-cancel.yml`). 여러 도메인을 지나면 시작 도메인. 파일이 많아져 폴더로 나눌 땐 `config.yaml`에 `flows: ['**', '!subflows/**']`
- 서브플로우 하나는 한 가지 일만 ([Nested flows](https://docs.maestro.dev/maestro-flows/flow-control-and-logic/nested-flows)). 값은 `runFlow`의 `env`로 넘김
- `src/`의 `__tests__/`에 두지 않음 (Jest가 실행하려 함)

## 작성

- `appId`는 `app.json`의 `ios.bundleIdentifier`

```yaml
# .maestro/subflows/login.yml
appId: com.subscribers.gudogging
---
- launchApp:
    clearState: true
    clearKeychain: true # 토큰이 iOS 키체인(SecureStore)에 남음
- tapOn:
    id: 'login-apple'
- tapOn:
    id: 'onboarding-skip' # 첫 로그인은 온보딩으로 감
- tapOn:
    id: 'notification-later'
- tapOn:
    id: 'add-subscription-skip'
- assertVisible:
    id: 'home-screen'
```

## 실행

- **지금은 iOS만** (프로젝트 결정)
- 준비 (한 번): Java 17 (`brew install openjdk@17` + PATH), Maestro CLI (`curl -Ls "https://get.maestro.mobile.dev" | bash`). 앱이 아니라 Mac에 설치
- 빌드 (처음, 앱 코드가 바뀌었을 때): `EXPO_PUBLIC_E2E=1 EXPO_PUBLIC_API_URL=http://localhost:9090 npx expo run:ios --configuration Release --no-bundler`
  - `ios/`가 없으면 prebuild가 돌며 `package.json` `scripts`를 바꿈 → 커밋하지 말고 되돌림 (`.claude/docs/deploy.md`)
- 실행: `E2E=1 pnpm mock`을 띄워 두고 `sh scripts/e2e.sh` (`maestro test`를 한 번만 띄워 이어서 돌림. 목서버 초기화는 플로우마다 `onFlowStart`의 `subflows/reset-mock.js`라 새 플로우에도 넣음. 실패해도 끝까지 돌고 마지막에 결과를 모아 보여 줌. 하나만 돌릴 땐 `sh scripts/e2e.sh .maestro/{도메인}-{여정}.yml`)
  - 켜진 시뮬레이터가 하나여야 함 (여러 대면 Maestro가 아무거나 고름). E2E 도중엔 같은 시뮬레이터에서 Expo Go·개발 서버를 쓰지 않음
  - `package.json` `scripts`에 넣지 않음: 네이티브 지문(`packageJson:scripts`)이 바뀌어 dev 머지 때 EAS 빌드가 돎
- 로컬 iPhone 시뮬레이터에서 8개 전체 약 6~7분 (플로우당 30초~1분)
- CI(`.github/workflows/e2e.yml`): PR에서는 돌리지 않음 (네이티브 빌드가 20분 넘게 걸림). dev 머지 중 앱·목서버·플로우가 바뀐 것(`paths`)과 Actions 탭 수동 실행만, 전체. dev 머지 때 E2E가 실패해도 배포(`deploy.yml`)는 막지 않음
  - CI 실측 (2026-11-29, 8개): 네이티브가 그대로면(캐시) 전체 약 20~24분, 바뀌면 약 37분. 바꾸기 전엔 50~75분
  - `build` job이 `.app`을 만들고 `e2e` job 3개가 플로우를 나눠 동시에 실행 (루트 플로우를 이름순으로 3개씩 건너 고름. 새 플로우는 자동 배정). 고른 플로우는 `--config`의 `flows`로 넘기고 폴더째 실행: 플로우 파일을 여러 개 나열하면 maestro가 `assets/` 이미지를 못 찾음
  - 빌드한 `.app`을 네이티브 지문 키로 캐시하고, 지문이 같으면 빌드 없이 JS 번들만 새로 넣음. PR에서 만든 캐시는 그 PR만 써서 dev 첫 실행은 다시 전체 빌드
  - 실패한 플로우는 최대 2번 더 실행 (드라이버가 못 떠 결과가 없으면 시뮬레이터를 재부팅하고 그 묶음 전체). 세 번 다 실패해야 실패. runner가 느려 드라이버 시작·대기 시간 초과가 가끔 나서. 다시 실행한 플로우는 Actions 경고에 남으니 같은 플로우가 자주 보이면 원인을 고침
  - CI 빌드는 팀 없이 로컬 서명(`CODE_SIGN_IDENTITY=-`). Apple 로그인·푸시 entitlement가 있으면 `expo run:ios`가 시뮬레이터 빌드에도 인증서를 요구하는데 runner엔 없음. 서명을 아예 끄면(`CODE_SIGNING_ALLOWED=NO`) 키체인이 `-34018`로 실패해 로그인이 안 됨
- 로컬 실행은 플로우가 지나가는 화면·`testID`·목서버 핸들러를 바꿨을 때 관련 플로우만. 문서·스타일만 바꾼 PR은 생략. PR에서 전체를 보려면 Actions 탭 수동 실행

## 이럴 때 더 읽기

- 플로우를 새로 작성할 때 → `.claude/skills/add-test/SKILL.md`
- Jest로 넘길지 판단할 때 → `.claude/rules/unit-test.md` "범위"
- 공통 컴포넌트에 `testID` prop을 추가할 때 → `.claude/rules/components.md`
