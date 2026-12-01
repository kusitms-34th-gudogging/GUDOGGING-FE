# 성능 측정 (`pnpm perf`)

사용자 동작 1회 동안의 **렌더 수**와 **API 요청 수**를 세는 측정 도구. 시간(ms)은 재지 않음 (테스트 환경의 시간은 기기와 달라 의미 없음. 시간·프레임·메모리는 실기기 Release 빌드에서 React DevTools Profiler·Xcode Instruments로)

참고 코드: `perf/` (설정 `perf/jest.config.js`, 수집 `perf/setup.ts`, 측정 함수 `perf/measure.ts`, 시나리오 `perf/*.perf.tsx`)

## 실행

- `pnpm perf` 전체 · `pnpm perf -t R-05` 시나리오 하나 · `pnpm perf perf/network` 파일 하나 (`--` 붙이지 않음. 붙이면 "No tests found")
- `PERF_VERBOSE=1` 커밋마다 렌더된 컴포넌트 목록까지 · `PERF_NO_COMPILER=1` React Compiler 끄고 (비교용)
- `pnpm test`·CI에는 포함되지 않음. 데이터·날짜가 고정이라 매번 같은 값 → 개선 전후는 커밋을 바꿔 같은 명령으로 비교

## 읽는 법

- `[R-05] 커밋 1회`: React가 화면에 반영한 횟수
- 줄마다 `컴포넌트 렌더수 이유 횟수`. 이유는 `mount`(처음 그려짐) · `props(바뀐 prop)` · `state` · `context` · `parent`(바뀐 게 없는데 부모 때문에 다시 그려짐 = 불필요)
- `props(onPress)`처럼 함수·JSX prop만 바뀐 것도 화면은 그대로라 사실상 불필요한 리렌더
- `[N-05] 요청 6회` 아래는 `GET /경로?쿼리`별 호출 수
- 닫힌 `Modal`·`MoreMenu`, 토스트 자리(`ToastOutlet`)가 부모 따라 다시 그려지는 건 정상 (내용은 안 그림)

## 동작 원리

- 새 의존성 없음. Jest(`jest-expo`) + RNTL(`renderRouter`·`userEvent`) 위에서 화면을 그리고 동작을 재현
- `perf/jest.config.js`: 기본 Jest 설정에 `perf/*.perf.tsx`만 실행 + `perf/setup.ts` 추가 + Babel caller `supportsReactCompiler: true`. 앱은 `app.json` `experiments.reactCompiler`로 컴파일러가 켜지지만 Jest는 이 설정을 안 읽음 → 안 켜면 실제보다 리렌더가 몇 배 많게 나옴
- `perf/setup.ts`: 전역 `__REACT_DEVTOOLS_GLOBAL_HOOK__`를 만들고, `react-reconciler`를 감싸 test-renderer가 `injectIntoDevTools()`를 부르게 함 → React가 커밋마다 `onCommitFiberRoot` 호출 → fiber 트리를 훑어 이번 커밋에 함수가 실행된(`PerformedWork`) 컴포넌트와 이유를 모음
  - 손대지 않은 서브트리는 이전 커밋의 fiber 객체가 옛 플래그를 단 채 남음 → 직전 커밋 트리에 있던 객체는 제외
  - `src/`(`app/`·`__tests__/` 제외)에 선언된 컴포넌트 이름만 셈
- `perf/measure.ts`: `measure(id, 동작)`은 가짜 타이머 1초로 첫 로딩을 끝낸 뒤 기록 → 동작 → 1초 더(응답·타이머로 이어지는 렌더 포함) → 출력. `measureRequests`는 같은 구간의 `fetch` mock 호출을 셈

## 시나리오 추가할 때

- 화면별 파일(`perf/{화면}.perf.tsx`)에 `it('R-xx 동작', ...)`. 렌더·API mock은 그 화면의 `__tests__` 설정을 따라 씀
- 데이터(항목 수)와 시작 상태를 고정하고 결과와 함께 기록. 렌더 수는 목록 길이에 비례
- 바텀시트는 테스트용 mock이 닫혀 있어도 내용을 그려 `Dial` 등 시트 안 수치는 실제보다 큼 → 제외하거나 실기기에서

## 개선할 때 알게 된 것

- React Compiler는 `.map()` 안에서 항목마다 만드는 함수·요소를 메모하지 못함 → 목록 항목은 `memo` 컴포넌트로 빼고, 항목마다 `() => onSelect(id)`를 만들지 말고 같은 함수를 넘겨 항목이 자기 값을 인자로 넘기게 (예: `src/components/calendar/CalendarDay.tsx`, `src/screens/manage/ManageScreen.tsx`의 `ManageRow`)
- 넘기는 함수가 렌더 때 값(선택 목록 등)에 기대면 그 값이 바뀔 때마다 새 함수 → 누른 순간의 값을 읽게 (예: `src/screens/register/RegisterServiceSelectScreen.tsx`의 `toggle`)
- 함수 안에서 `Date` 같은 객체를 쓰면 컴파일러가 다른 값과 한 덩어리로 캐시해 자주 새로 만들어짐 → 숫자 등 원시값만 쓰게. 컴파일 결과는 `babel-preset-expo`로 변환해 `_c(` 캐시 블록을 보면 확인 가능
- 목록 항목에 넘기는 데이터는 렌더마다 `.map`으로 새 객체를 만들지 말고 쿼리 캐시 객체를 그대로

## 주의

- React 내부 구조(fiber 플래그 `PerformedWork`=1, fiber 태그 번호, hook 연결 구조)에 기댐. React를 올린 뒤 결과가 전부 0이거나 이상하면 `perf/setup.ts`부터 점검
- 같은 이름의 컴포넌트가 여러 파일에 있으면 합쳐서 셈

## 이럴 때 더 읽기

- 시나리오에서 요소를 찾거나 누를 때 → `.claude/docs/testing/rntl.md`
- 시나리오에서 API 응답을 고정할 때 → `.claude/docs/testing/api-hooks.md`
