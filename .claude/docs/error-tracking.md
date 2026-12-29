# 에러 수집 (PostHog)

앱에서 난 에러를 PostHog가 모으고, 새 종류의 에러면 디스코드로 알림. 에러 수집만 켜고 화면 자동 수집·세션 리플레이·설문은 끔

참고 코드: `src/lib/errorTracking.ts`

## 무엇을 보내나

| 에러                                     | 보내는 곳                                  |
| ---------------------------------------- | ------------------------------------------ |
| 잡히지 않은 JS 에러·Promise 거부         | PostHog 자동 수집                          |
| iOS 네이티브 크래시                      | PostHog 자동 수집, 앱을 다시 켤 때 전송    |
| API 5xx·시간 초과, 쿼리·뮤테이션 안 에러 | `src/lib/queryClient.ts` → `reportError()` |

- 보내지 않는 것: 4xx, 네트워크 끊김·취소(`NetworkError`), 로그인 창 닫기
- `try/catch`로 직접 처리한 에러는 안 잡힘 → 알아야 하는 실패면 `reportError(error)` 호출
- EAS 채널(`Updates.channel`)이 없는 로컬 개발·E2E 빌드는 아무것도 보내지 않음
- 이메일·토큰은 `beforeSend`가 에러 메시지에서 지움. **네이티브 크래시는 `beforeSend`를 거치지 않음**
- 에러 메시지에 구독·결제 정보를 넣지 않음 (디스코드에도 보임)

## 묶음과 알림

- 알림은 에러가 날 때마다가 아니라 **새 묶음이 생기거나 해결한 묶음에서 다시 났을 때** 옴 → 고친 에러는 PostHog에서 Resolve로 바꿔야 재발 알림이 옴
- API 에러는 환경 + 메서드·경로 + 상태 코드로 묶음. 경로의 id는 `:id`로 바꿈
- 디스코드 문구·채널은 코드가 아니라 PostHog 알림 설정에서 바꿈. 쓸 수 있는 값: `environment`, `screen`, `api_endpoint`, `api_status`, `$app_version`, `$os_version`

## 소스맵

없으면 에러 위치가 압축된 번들 기준으로 보임

- EAS 빌드: 빌드 중 `hog`가 업로드. EAS 환경 변수 `HOG_PERSONAL_API_KEY`(preview·production)가 없으면 **빌드가 실패함**
- OTA: `.github/workflows/deploy.yml`이 게시 뒤 업로드. GitHub Secret `HOG_PERSONAL_API_KEY`. 실패해도 OTA는 나감
- 키는 PostHog 개인 API 키(`phx_`, 권한 `error_tracking:write`). 비밀 값이라 `EXPO_PUBLIC_*`·코드에 넣지 않음
- 키는 만든 사람 계정에 묶임. 그 사람이 조직에서 나가거나 키를 지우기 전에 새 키로 먼저 교체 (안 하면 EAS 빌드 실패)
- 로컬 Release 빌드는 키가 없으므로 `HOG_DRY_RUN=1`을 붙임
