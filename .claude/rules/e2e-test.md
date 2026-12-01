---
paths:
  - '.maestro/**'
---

# E2E 테스트 규칙 (Maestro)

기준: [Maestro](https://docs.maestro.dev/) · [Maestro React Native](https://docs.maestro.dev/get-started/supported-platform/react-native). 문법은 기억 말고 문서 확인

## 왜 Maestro, 왜 EAS Workflows가 아닌가

- Maestro는 빌드된 앱을 밖에서 조작함. 앱에 넣는 코드·네이티브 설정이 없어 CNG와 맞음
- EAS Workflows `type: maestro` job은 쓰지 않음: 무료 플랜에서 실행 불가 ([Expo pricing](https://expo.dev/pricing)), workflow 안의 빌드도 iOS 빌드 한도에서 빠짐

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

## 권한 ([launchApp](https://docs.maestro.dev/reference/commands-available/launchapp) · [setPermissions](https://docs.maestro.dev/reference/commands-available/setpermissions))

- 기본값은 모든 권한 허용. 단 iOS 알림은 시스템 팝업이 뜨고, Maestro가 영어 시뮬레이터에선 Allow를 자동으로 누르지만 한국어 시뮬레이터에선 안 누름 → 플로우에서 `tapOn`(`text: '허용|Allow'`, `optional: true`)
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
- 새 플로우에도 `onFlowStart`로 `subflows/reset-mock.js`를 넣음 (플로우마다 목서버 초기화. 첫 로그인만 신규 가입 → 온보딩)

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

## 이럴 때 더 읽기

- 플로우를 새로 작성할 때 → `.claude/skills/add-test/SKILL.md`
- Jest로 넘길지 판단할 때 → `.claude/rules/unit-test.md` "범위"
- 공통 컴포넌트에 `testID` prop을 추가할 때 → `.claude/rules/components.md`
- E2E를 돌리거나 목서버·Release 빌드·CI(`e2e.yml`)를 다룰 때 → `.claude/docs/testing/e2e-run.md`
