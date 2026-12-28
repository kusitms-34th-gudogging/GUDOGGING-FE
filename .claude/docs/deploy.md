# iOS 빌드·배포 (EAS · TestFlight · App Store)

`dev` 머지 = 테스터 배포, `main` 머지 = 출시본 배포. 자동화는 `.github/workflows/deploy.yml`

## 브랜치·채널

| 브랜치 | EAS 프로필 = OTA 채널 | 받는 사람                                  |
| ------ | --------------------- | ------------------------------------------ |
| `dev`  | `staging`             | 내부 테스터 (TestFlight `Team (Expo)`)     |
| `main` | `production`          | 실사용자 (App Store) + 출시 전 최종 확인용 |

- 서버: staging은 EAS 환경 `preview`(개발 서버), production은 EAS 환경 `production`(운영 서버) → `.claude/docs/api-mocking.md`
- 기능 PR은 `dev`로. 출시할 때만 `dev` → `main` 릴리스 PR. `main`에 직접 커밋하지 않음 (핫픽스도 `dev`를 거침)
- 두 프로필 빌드 모두 같은 앱으로 TestFlight에 올라감. 실사용자에게 가는 건 App Store Connect "배포" 탭에서 골라 심사 제출한 빌드뿐
- TestFlight 앱과 App Store 앱은 번들 ID가 같아 한 기기에 하나만 설치됨 (나중에 설치한 쪽이 덮어씀)

## 머지 시 자동으로 일어나는 일

`app.json`의 `runtimeVersion`이 `fingerprint`라 네이티브 지문(hash)으로 빌드가 필요한지 판단. 빌드 여부는 그 브랜치 프로필의 빌드만 보고 판단

| 머지 내용                                    | 동작                                                                                                                                                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JS만 바뀜 (화면·로직)                        | 그 브랜치 채널로 OTA(`eas update --channel staging\|production`). 앱을 새로 켤 때 받아서 바로 적용 (`updates.fallbackToCacheTimeout` 3초 안에 못 받으면 그다음 실행에 적용) |
| 네이티브가 바뀜                              | 그 브랜치 프로필로 EAS 빌드 → TestFlight 자동 제출 → 내부 그룹 `Team (Expo)`에 자동 배포                                                                                    |
| 네이티브가 바뀜 + 이번 달 iOS 빌드 12회 이상 | 빌드 건너뜀 (무료 15회 중 3회는 비상용). Actions에 경고만. 직접 빌드하기 전까지는 이후 JS만 바뀐 머지도 OTA 안 됨                                                           |

- OTA는 지문이 같은 빌드에만 감. 네이티브가 바뀌면 새 빌드를 설치해야 그 뒤 OTA를 받음
- 네이티브 변경 하나가 출시되기까지 staging·production 빌드 2회. 한도 12회를 두 브랜치가 같이 씀
- PR(`dev`·`main` 대상)에 네이티브 변경이 있으면 github-actions가 "머지하면 빌드 1회" 댓글을 남김. 머지 = 빌드 승인
- 급하지 않은 네이티브 변경은 다른 네이티브 변경과 모아서 머지 (빌드 1회로 끝남)
- 빌드는 Actions가 TestFlight 제출 완료까지 기다린 뒤 성공·실패를 디스코드로 알림 (GitHub Secret `DISCORD_WEBHOOK_URL`, 없으면 건너뜀). 제출 완료 후 Apple 처리가 끝나야 TestFlight에 뜸

## 출시 절차

1. `dev`(staging 빌드)에서 QA
2. 네이티브 변경이 있는 출시면 `app.json` `version`을 올리는 PR을 `dev`에 머지 (예: 1.0.0 → 1.0.1. 빌드 번호는 `autoIncrement`가 올림). `version`은 지문에 안 들어가 OTA만 나감
3. `dev` → `main` 릴리스 PR 머지 → 네이티브가 바뀌었으면 production 빌드(2단계 버전이 들어감), 아니면 production OTA로 출시 끝 (스토어 출시 불필요)
4. 테스터가 TestFlight에서 그 production 빌드를 설치해 운영 서버로 최종 확인 (로그인·등록·점검·푸시·탈퇴). 첫 출시와 네이티브가 바뀐 출시는 꼭
5. App Store Connect "배포" 탭에서 그 production 빌드를 골라 심사 제출·출시

- staging 빌드는 심사에 내지 않음 (`main` OTA를 못 받음)
- 운영 서버 주소로 바꾸기 전에 만든 production 빌드(13~23)는 개발 서버 주소가 내장돼 있어 심사에 내지 않음. 주소가 지문에 들어가 있어 그 빌드들은 이후 production OTA도 받지 않고, 주소를 바꾼 뒤 첫 `main` 머지에서 새 production 빌드가 돎
- 출시된 버전과 같은 `version`으로는 심사에 못 냄 → 네이티브 변경을 `main`에 머지하기 전에 2단계로 버전을 먼저 올림
- 출시 대기 중에는 `main`에 네이티브 변경을 넣지 않음. 넣으면 출시된 앱이 새 버전 출시 전까지 OTA를 못 받음

## 네이티브 변경으로 잡히는 것 (빌드 1회 소모)

- 네이티브 모듈 패키지 추가·버전 변경 (patch 포함, `pnpm expo install --fix` 포함). JS 전용·개발용 패키지는 해당 없음
- `app.json` 변경, 아이콘·스플래시·폰트 파일 변경
- 그 환경의 EAS 환경 변수 `EXPO_PUBLIC_API_URL` (`fingerprint.config.js`. 빌드 때 내장 번들에 들어가서 바꾸면 OTA가 아니라 새 빌드)
- `app.json` `version`은 지문에 안 들어감 → 네이티브 변경 없이 스토어 버전만 낼 때는 `main`에서 production 빌드를 직접 실행
- `package.json`의 `scripts` 변경 → `npx expo prebuild`가 `ios`·`android` 스크립트를 `expo run:*`으로 바꿈. 커밋하지 말고 `scripts` 줄만 되돌림 (`git checkout package.json`은 커밋 안 한 의존성 변경까지 지우니 의존성은 먼저 커밋)

## 직접 빌드할 때

한도에 닿았거나 자동 빌드가 실패했을 때만. `npx expo run:ios`(개발 빌드)는 EAS 횟수와 무관

```sh
npx eas-cli@latest build -p ios --profile staging --auto-submit-with-profile production      # dev
npx eas-cli@latest build -p ios --profile production --auto-submit-with-profile production   # main
npx eas-cli@latest account:usage kusitms-34th-gudogging   # 이번 달 사용량 (매달 1일 초기화)
npx eas-cli@latest submit -p ios --id <빌드ID>             # 빌드는 됐는데 TestFlight 제출만 실패했을 때
```

- 자동 빌드가 실패·취소되면 그 지문으로 성공한 빌드가 없는 상태 → Actions의 해당 실행을 Re-run하면 다시 빌드 (그사이 나간 OTA는 받을 앱이 없어 무해)

- 인증서·프로비저닝 프로파일·푸시 키·App Store Connect API 키는 EAS에 저장됨 → Apple 로그인 불필요
- Apple 개발자 계정이 개인(Individual)이라 인증서 재발급(만료 1년)·Apple 기능 추가(푸시 외 capability)는 계정 주인만 가능

## 빌드에서만 생기는 문제

- `EXPO_PUBLIC_*`는 `.env.local`이 아니라 EAS 환경 변수(staging은 preview, production은 production)에서 들어감. 새 변수는 **두 환경 모두** 추가 `npx eas-cli@latest env:create --environment <preview|production> --name <이름> --value <값> --visibility plaintext`
- 소스맵 업로드 키 `HOG_PERSONAL_API_KEY`가 EAS preview·production 환경에 없으면 빌드가 실패함 → `.claude/docs/error-tracking.md`
- `GoogleService-Info.plist`(Firebase)는 공개 레포라 커밋하지 않음. 로컬은 루트에 두고(gitignore), EAS 빌드는 파일 환경변수 `GOOGLE_SERVICES_PLIST`(`app.config.ts`가 경로를 읽음), CI는 GitHub Secret `GOOGLE_SERVICES_PLIST`(base64)에서 복원. 지문이 파일 내용을 해시하므로 plist를 바꾸면 **둘 다** 갱신. EAS는 preview·production 두 환경 모두 (`npx eas-cli@latest env:create --environment <preview|production> --name GOOGLE_SERVICES_PLIST --type file --value ./GoogleService-Info.plist --visibility secret` · `base64 -i GoogleService-Info.plist | gh secret set GOOGLE_SERVICES_PLIST`)
- `babel.config.js`·babel preset이 문자열로 부르는 패키지는 `package.json`에 직접 있어야 함. pnpm이라 로컬은 우연히 찾아도 EAS의 expo-updates 빌드 단계(`createUpdatesResources.js`)는 못 찾음 (`babel-preset-expo`, `@babel/plugin-transform-react-jsx`가 이 이유로 devDependencies에 있음)
- 테스터 화면에서 애니메이션이 멈춰 보이면 기기의 "동작 줄이기"(`useReducedMotion`) 확인
