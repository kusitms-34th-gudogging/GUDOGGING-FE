# 폴더 구조 · 파일 위치 판단

SDK 55+ 기본 템플릿(`app` · `components` · `constants` · `hooks`) + Expo 팀 권장 폴더(`screens` · `utils` · `server`). + `lib`(팀 결정: 부수효과 있는 설정 코드를 순수 함수 `utils`와 분리).
앱 코드는 전부 `src/`, 설정 파일(`app.json`, `eas.json` 등)은 루트.

```txt
tokens/            # 디자인 토큰 (루트). default-token.json 원본, tailwind-token.json 생성물, index.ts → @tokens
.maestro/          # E2E 플로우 (Maestro YAML)
mocks/             # E2E용 로컬 목서버 (pnpm mock). 앱 번들에 안 들어감
perf/              # 렌더 수·API 요청 수 측정 (pnpm perf). pnpm test·CI에 안 들어감
scripts/           # 문서 연결 검사(check-docs.mjs)·E2E 실행(e2e.sh)
.github/workflows/ # CI·배포·E2E·Jira 연동·토큰 동기화
.husky/            # pre-commit(lint-staged)·commit-msg(커밋 메시지 검사)
ios/               # prebuild 생성물, 커밋 안 함. 직접 수정 금지
src/
├─ app/            # 라우트 전용. screens 컴포넌트를 반환하는 얇은 껍데기
│  ├─ api/         # +api 파일(서버 API 라우트). 지금 없음, 서버 API를 만들 때 생성
│  └─ _layout.tsx  # 루트 레이아웃 (global.css, nativewindInterop import, Provider 감싸기)
├─ screens/        # 화면 본체. {도메인}/XxxScreen.tsx만
├─ components/
│  ├─ common/      # 디자인 시스템 컴포넌트 + 2개 이상 도메인에서 쓰는 컴포넌트
│  └─ {도메인}/    # 한 도메인 안에서만 쓰는 컴포넌트 (화면 만들 때 추가)
├─ hooks/          # useXxx.ts (API 훅 포함: useQuery/useMutation)
├─ constants/      # 상수, 테마 값
├─ lib/            # 외부 라이브러리 설정·인스턴스 (nativewindInterop, request, queryClient). 부수효과 있는 코드
├─ utils/          # 순수 유틸 함수 (cn)
├─ types/          # 여러 곳에서 공유하는 타입
├─ server/         # API 라우트에서만 쓰는 코드 (auth, db). 지금 없음, api/와 함께 생성
├─ global.css      # Tailwind 진입점 (_layout.tsx에서 import)
└─ assets/
   ├─ fonts/       # Pretendard (app.json expo-font 플러그인으로 임베드)
   ├─ animations/  # Lottie JSON (snake_case.json)
   ├─ graphics/    # 색 고정 SVG (category/·shared/) → index.ts에서 컴포넌트로 export
   ├─ icons/       # 단색 SVG 아이콘 (일부만 색 고정 포함) → index.ts에서 컴포넌트로 export
   └─ images/      # 앱 아이콘·스플래시 등
```

## 어디에 둘까

| 만들 것                              | 위치                                                              |
| ------------------------------------ | ----------------------------------------------------------------- |
| 새 화면                              | `src/screens/{도메인}/XxxScreen.tsx` + `src/app/xxx.tsx` (껍데기) |
| 한 도메인 안에서만 쓰는 컴포넌트     | `src/components/{도메인}/`                                        |
| 디자인 시스템 / 2개 이상 도메인 공용 | `src/components/common/`                                          |
| 커스텀 훅                            | `src/hooks/useXxx.ts`                                             |
| API 호출 훅                          | `src/hooks/use{리소스}.ts`                                        |
| 테스트                               | 대상 폴더의 `__tests__/Xxx.test.tsx`, E2E는 `.maestro/`           |
| 순수 함수                            | `src/utils/`                                                      |
| 라이브러리 설정·인스턴스 (부수효과)  | `src/lib/` (request, queryClient)                                 |
| 서버 API                             | `src/app/api/xxx+api.ts` + 로직은 `src/server/`                   |
| 여러 곳에서 공유하는 타입            | `src/types/` (그 전까진 쓰는 곳 옆)                               |

- 도메인 폴더 이름은 `screens/`와 `components/`가 같게 맞춤 (`screens/onboarding/` ↔ `components/onboarding/`). 도메인에 화면이 하나뿐이어도 폴더로 만듦

## 컴포넌트 파일 → 폴더 전환

```txt
components/home/ProfileCard.tsx         # 처음
components/home/profileCard/index.tsx   # 커지면: 본체
components/home/profileCard/Avatar.tsx  #          내부 조각
```

`@/components/home/ProfileCard` → `@/components/home/profileCard` 로 import 경로 대소문자가 바뀌므로 사용처 같이 수정.

## import 경로

`tsconfig.json`의 `paths`로 `@/*` → `src/*`, `@tokens` → `tokens/` (JS 토큰). Expo CLI가 바로 지원하므로 `babel-plugin-module-resolver` 불필요.
`tsconfig.json` 변경 후엔 개발 서버 재시작.

## 이럴 때 더 읽기

- 파일 이름을 정할 때 → `.claude/rules/naming-imports.md` "파일명"
