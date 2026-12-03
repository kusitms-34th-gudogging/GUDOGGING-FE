# 구도깅 - 가장 나다운 선택, 구독 관리 서비스 🤑

> 매달 빠져나가는 구독료, 어디에 얼마 쓰는지 알고 계신가요? <br />
> **구도깅**은 흩어진 구독을 한곳에 모으고, 결제 전에 점검해 필요 없는 구독을 정리하도록 돕습니다.

<img width="1920" height="1080" alt="cover" src="https://github.com/user-attachments/assets/c9a5c236-f604-4e9c-ac34-ebc01fb4ff5c" />

## 📌 목차

- [주요 기능](#-주요-기능)
- [기술 스택](#-기술-스택)
- [아키텍처 & 디렉토리 구조](#-아키텍처--디렉토리-구조)
- [핵심 설계 포인트](#-핵심-설계-포인트)
- [CI/CD](#%EF%B8%8F-cicd)
- [로컬 실행](#-로컬-실행)
- [협업 가이드](#-협업-가이드)

## ✨ 주요 기능

> 핵심 흐름: **구독 모아보기 → 결제 전 알림 → 점검 → 선택**

### 🔐 온보딩 · 로그인

|                                                         온보딩 · 로그인                                                         |
| :-----------------------------------------------------------------------------------------------------------------------------: |
| <img width="240" alt="온보딩 · 로그인" src="https://github.com/user-attachments/assets/c33c13ca-3b8c-4619-be20-6638ef8993a4" /> |
|                                   Apple · Google 소셜 로그인<br/>서비스 소개와 알림 권한 안내                                   |

### ➕ 구독 등록

|                                                         직접 등록                                                         |                                                         스크린샷 등록                                                         |                                                         Gmail 등록                                                         |
| :-----------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------: |
| <img width="240" alt="직접 등록" src="https://github.com/user-attachments/assets/4c22ee15-ff46-41c4-b24e-4c19e765abe2" /> | <img width="240" alt="스크린샷 등록" src="https://github.com/user-attachments/assets/cc348b27-4616-4914-a84f-bf820aabf9eb" /> | <img width="240" alt="Gmail 등록" src="https://github.com/user-attachments/assets/06695adf-94e4-4d7d-9b2c-01d562778387" /> |
|                                           서비스를 골라<br/>요금 · 결제일 입력                                            |                                          App Store 구독 화면을<br/>분석해 자동 등록                                           |                                             결제 메일에서<br/>구독을 찾아 등록                                             |

### 📊 구독 확인

|                                                         홈                                                         |                                                         캘린더                                                         |                                                         구독 관리                                                         |
| :----------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------: |
| <img width="240" alt="홈" src="https://github.com/user-attachments/assets/fcf68fbd-5c93-49f0-bca0-85fa3391b632" /> | <img width="240" alt="캘린더" src="https://github.com/user-attachments/assets/7c95ee90-e5d7-4c7e-8561-da2fc05d5896" /> | <img width="240" alt="구독 관리" src="https://github.com/user-attachments/assets/e4a2cbc5-893a-4fa0-adfb-9a3f07fc9e6e" /> |
|                                     이번 달 결제 예정 금액과<br/>다가오는 결제                                     |                                        날짜별 결제 일정과<br/>이번 달 결제 합계                                        |                                            구독 중 · 종료 목록과<br/>구독 상세                                            |

### 🩺 점검 · 해지 · 설정

|                                                         구독 점검                                                         |                                                         구독 해지                                                         |                                                         마이페이지                                                         |
| :-----------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------: |
| <img width="240" alt="구독 점검" src="https://github.com/user-attachments/assets/a76e8dd7-41e6-4b1a-9345-5dc8ddd3eda1" /> | <img width="240" alt="구독 해지" src="https://github.com/user-attachments/assets/23c526b0-40b8-4603-861f-2eb4f8374231" /> | <img width="240" alt="마이페이지" src="https://github.com/user-attachments/assets/f360678a-398d-4a53-b086-d578a7ddeabb" /> |
|                                    질문으로 활용도를 점검하고<br/>더 저렴한 번들 추천                                     |                                      해지 이유를 고르면<br/>결제처별 해지 방법 안내                                       |                                      Gmail 연동 · 알림 설정<br/>로그아웃 · 회원 탈퇴                                       |

## 🖥 기술 스택

| Category                    | Stack                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Language**                | ![TypeScript](https://img.shields.io/badge/TypeScript_6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Framework**               | ![React Native](https://img.shields.io/badge/React_Native_0.88-20232A?style=for-the-badge&logo=react&logoColor=61DAFB) ![Expo](https://img.shields.io/badge/Expo_SDK_58-000020?style=for-the-badge&logo=expo&logoColor=white) ![Expo Router](https://img.shields.io/badge/Expo_Router-000020?style=for-the-badge&logo=expo&logoColor=white)                                                                                                                                                                             |
| **Styling**                 | ![NativeWind](https://img.shields.io/badge/NativeWind_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white) ![Style Dictionary](https://img.shields.io/badge/Style_Dictionary-F24E1E?style=for-the-badge&logoColor=white)                                                                                                                                                                                                                                                                                     |
| **Animation / Graphics**    | ![Reanimated](https://img.shields.io/badge/Reanimated_4-6B52AE?style=for-the-badge&logoColor=white) ![Skia](https://img.shields.io/badge/React_Native_Skia-000000?style=for-the-badge&logoColor=white) ![Lottie](https://img.shields.io/badge/Lottie-00DDB3?style=for-the-badge&logo=lottiefiles&logoColor=white) ![Bottom Sheet](https://img.shields.io/badge/Bottom_Sheet-000000?style=for-the-badge&logoColor=white)                                                                                                 |
| **State Management**        | ![Zustand](https://img.shields.io/badge/Zustand-443E38?style=for-the-badge&logoColor=white)                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Data Fetching**           | ![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?style=for-the-badge&logo=reactquery&logoColor=white)                                                                                                                                                                                                                                                                                                                                                                                               |
| **Compiler Optimization**   | ![React Compiler](https://img.shields.io/badge/React_Compiler-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Auth / Push / Analytics** | ![Firebase](https://img.shields.io/badge/Firebase-DD2C00?style=for-the-badge&logo=firebase&logoColor=white) ![Google Sign-In](https://img.shields.io/badge/Google_Sign--In-4285F4?style=for-the-badge&logo=google&logoColor=white) ![Apple Sign-In](https://img.shields.io/badge/Apple_Sign--In-000000?style=for-the-badge&logo=apple&logoColor=white)                                                                                                                                                                  |
| **Code Quality**            | ![ESLint](https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white) ![Prettier](https://img.shields.io/badge/Prettier-F7B93E?style=for-the-badge&logo=prettier&logoColor=black) ![Husky](https://img.shields.io/badge/Husky-000000?style=for-the-badge&logoColor=white) ![lint-staged](https://img.shields.io/badge/lint--staged-F05032?style=for-the-badge&logoColor=white)                                                                                                          |
| **Unit Testing**            | ![Jest](https://img.shields.io/badge/Jest-C21325?style=for-the-badge&logo=jest&logoColor=white) ![Testing Library](https://img.shields.io/badge/Testing_Library-E33332?style=for-the-badge&logo=testinglibrary&logoColor=white)                                                                                                                                                                                                                                                                                         |
| **E2E Testing / Mocking**   | ![Maestro](https://img.shields.io/badge/Maestro-000000?style=for-the-badge&logoColor=white) ![MSW](https://img.shields.io/badge/MSW-FF6A33?style=for-the-badge&logo=mockserviceworker&logoColor=white)                                                                                                                                                                                                                                                                                                                  |
| **Build / Deploy**          | ![EAS](https://img.shields.io/badge/EAS_Build_·_Update-000020?style=for-the-badge&logo=expo&logoColor=white) ![TestFlight](https://img.shields.io/badge/TestFlight-0D96F6?style=for-the-badge&logo=apple&logoColor=white) ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)                                                                                                                                                                  |
| **Package Manager**         | ![pnpm](https://img.shields.io/badge/pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white)                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Collaboration**           | ![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white) ![Discord](https://img.shields.io/badge/Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white) ![Jira](https://img.shields.io/badge/Jira-0052CC?style=for-the-badge&logo=jira&logoColor=white) ![Notion](https://img.shields.io/badge/Notion-000000?style=for-the-badge&logo=notion&logoColor=white) ![Figma](https://img.shields.io/badge/Figma-F24E1E?style=for-the-badge&logo=figma&logoColor=white) |

## 🏗 아키텍처 & 디렉토리 구조

Expo Router 기반 파일 라우팅을 따르며, **`src/app`에는 라우트 껍데기만 두고 화면 본체는 `src/screens`로 분리**했습니다. <br /> 자세한 기준은 [`.claude/docs/architecture.md`](.claude/docs/architecture.md)를 참고해 주세요.

```txt
tokens/                 # 디자인 토큰 (Figma → Style Dictionary → Tailwind)
.maestro/               # E2E 플로우 (Maestro YAML)
mocks/                  # E2E용 로컬 목서버 (pnpm mock)
perf/                   # 렌더 수 · API 요청 수 측정 (pnpm perf)
scripts/                # 문서 연결 검사 · E2E 실행 스크립트
.github/workflows/      # CI · 배포 · E2E · Jira 연동 · 토큰 동기화
.husky/                 # pre-commit(lint-staged) · commit-msg 검사
src/
├── app/                # 라우트 전용 (screens 컴포넌트를 반환하는 얇은 껍데기)
│   ├── (tabs)/         # 홈 · 캘린더 · 관리 · 마이페이지 탭
│   ├── onboarding/     # 온보딩
│   ├── register/       # 구독 등록 (직접 · Gmail · 스크린샷)
│   ├── checkup/        # 구독 점검
│   ├── cancel/         # 해지 가이드
│   ├── manage/         # 구독 상세
│   ├── calendar/       # 날짜별 상세
│   ├── mypage/         # Gmail 연동 · 탈퇴
│   ├── login.tsx
│   └── notification.tsx
├── screens/            # 화면 본체 ({도메인}/XxxScreen.tsx)
├── components/
│   ├── common/         # 디자인 시스템 컴포넌트 + 여러 도메인에서 쓰는 컴포넌트
│   └── {도메인}/         # 한 도메인 안에서만 쓰는 컴포넌트
├── hooks/              # 커스텀 훅 (API 훅 useQuery · useMutation 포함)
├── constants/          # 상수
├── lib/                # 외부 라이브러리 설정 · 인스턴스 (request, queryClient 등)
├── utils/              # 순수 유틸 함수
├── types/              # 공유 타입
└── assets/             # 폰트 · Lottie · 그래픽 · 아이콘 · 이미지
```

## ⚡ 핵심 설계 포인트

**디자인 시스템**

- **토큰 자동 반영** — Figma 토큰 JSON을 Style Dictionary로 Tailwind 설정으로 변환해 NativeWind className으로 사용
- **공통 컴포넌트** — Button · BottomSheet · Modal · Skeleton 등 디자인 시스템 컴포넌트를 `components/common`에 모아 재사용

**API 통신**

- **TanStack Query** — API 훅 35개(useQuery 15 · useMutation 20)를 `hooks/`에서 관리
- **공통 요청 처리** — 401이면 토큰 재발급 후 한 번 재시도하고, 동시에 온 401은 재발급을 한 번만 수행. 4xx는 재시도하지 않고 5xx · 네트워크 오류는 최대 2회 재시도

**성능 최적화**

- **React Compiler** 활성화 — 컴파일 타임 자동 메모이제이션
- **`pnpm perf`로 측정** — 13개 동작 합계 렌더 수 6,695 → 2,327 → 1,475 (컴파일러 끔 → 켬 → 개선 후, −78%), 4개 동작의 중복 · 불필요 API 요청 15 → 4

**코드 품질 · 테스트**

- **`pnpm check` 하나로 CI와 같은 검사** — 문서 연결 · lint · typecheck · test · format
- **단위 테스트 81개 파일** (Jest + Testing Library), **Maestro E2E 8개 플로우** (MSW 목서버 사용)
- **Husky + lint-staged** — 커밋 시 변경 파일만 검사, commit-msg 훅으로 커밋 메시지 형식 검사

**AI 협업**

- [`AGENTS.md`](AGENTS.md)를 모든 AI 도구 공통 진입점으로 두고, 경로별 규칙(`.claude/rules`)과 작업 절차(`.claude/skills`)로 나눠 관리

## ☁️ CI/CD

> **PR 생성 → lint · format · typecheck · 문서 · test · Expo Doctor 6단계 검사 결과와 머지 시 iOS 빌드 여부를 PR 댓글로 안내** <br />
> **Push to `dev` → 테스터 빌드(staging) · E2E** / **Push to `main` → 출시 빌드(production)**

| 워크플로                | 트리거                     | 주요 작업                                                                                     |
| ----------------------- | -------------------------- | --------------------------------------------------------------------------------------------- |
| `pr-check.yml`          | PR                         | lint · format · typecheck · 문서 연결 · test · Expo Doctor 6단계 검사 → 결과를 PR 댓글 하나로 |
| `ci.yml`                | PR                         | 디자인 토큰 생성 결과 최신 여부 · lint · typecheck                                            |
| `deploy.yml`            | PR · Push → `dev` · `main` | 네이티브 지문 비교로 OTA 업데이트 또는 EAS 빌드 선택 → TestFlight 자동 제출 → Discord 알림    |
| `e2e.yml`               | Push → `dev`               | 앱 빌드 1회 + 3개 샤드로 Maestro E2E 병렬 실행, 실패 플로우 최대 2회 재시도                   |
| `design-token.yml`      | Push → `design-token`      | Figma 토큰 JSON → Tailwind 토큰 생성 후 `dev` 대상 PR 자동 생성                               |
| `design-token-sync.yml` | Push → `dev` · 브랜치 삭제 | `design-token` 브랜치를 `dev` 기준으로 유지 · 재생성                                          |
| `jira-to-issue.yml` 외  | Jira · 이슈 · PR           | Jira 서브태스크 → GitHub 이슈 → 브랜치 자동 생성, PR 열림 · 머지 시 Jira 상태 전환            |

- **OTA · 빌드 자동 분기** — 머지마다 네이티브 지문을 비교해 JS만 바뀌면 빌드 0회로 OTA 배포(앱이 다음 실행 때 받음), 네이티브가 바뀌면 iOS 빌드 후 TestFlight 자동 제출
- **E2E 실행 시간 단축** — 한 번 실행 75분 → 20\~35분(네이티브 변경 시 약 38분), 앱 빌드는 .app 캐시로 18\~23분 → 1\~3분
- **빌드 한도 관리** — 무료 iOS 빌드 월 15회 중 12회까지만 자동 빌드, 3회는 비상용

## 💻 로컬 실행

요구사항: **Node 22.18 이상** (`pnpm mock`이 `.ts`를 바로 실행), **pnpm 10**, **Xcode** (iOS 개발 빌드)

```bash
# 1. 의존성 설치
pnpm install

# 2. 환경 변수 설정
cp .env.example .env.local
# .env.local에 아래 값 입력

# 3. 개발 빌드 실행 (네이티브 모듈 · Pretendard는 Expo Go에서 안 보임)
npx expo run:ios
```

### 주요 명령어

```bash
pnpm start          # Expo 개발 서버
pnpm check          # 문서 연결 · lint · typecheck · test · format (CI와 같음)
pnpm test           # Jest 단위 테스트
pnpm mock           # E2E용 로컬 목서버
pnpm perf           # 렌더 수 · API 요청 수 측정
pnpm tokens:build   # 디자인 토큰 → Tailwind 토큰 생성
```

### 환경 변수 (`.env.example` 참고)

| 변수                               | 설명                        |
| ---------------------------------- | --------------------------- |
| `EXPO_PUBLIC_API_URL`              | 백엔드 API 서버 URL         |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google 로그인 Web Client ID |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google 로그인 iOS Client ID |

## 🤝 협업 가이드

|        |                                                                     |
| ------ | ------------------------------------------------------------------- |
| 브랜치 | `{접두사}/#{이슈번호}-{티켓}-{작업명}` (이슈 생성 시 자동 생성)     |
| 커밋   | `#이슈번호 [타입] 작업내용` (예: `#7 [FEAT] 로그인 페이지 구현`)    |
| 타입   | `FEAT` · `FIX` · `REFACTOR` · `TEST` · `DOCS` · `CHORE` · `SETTING` |
| PR     | `dev` 대상, [PR 템플릿](.github/pull_request_template.md) 양식      |

- 패키지 추가는 `pnpm expo install <pkg>` (`pnpm add` 대신)
- `ios/` · `android/`는 직접 수정하지 않고 `app.json` · config plugin으로 관리

<img width="1920" height="1080" alt="outro" src="https://github.com/user-attachments/assets/64b69622-53b7-494a-b461-cd0ae1d5759c" />
