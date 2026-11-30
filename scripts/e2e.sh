#!/bin/sh
# E2E 실행: maestro를 한 번만 띄워 플로우를 이어서 돌림. 목서버 초기화는 플로우마다 onFlowStart (.maestro/subflows/reset-mock.js)
# 사용: sh scripts/e2e.sh [플로우.yml ...]  (없으면 .maestro/ 루트의 플로우 전부)
# 먼저 다른 터미널에서 `E2E=1 pnpm mock` (package.json scripts에 넣으면 네이티브 지문이 바뀌어 EAS 빌드가 돌아서 여기 둠)
# 실패해도 남은 플로우를 끝까지 돌리고, 하나라도 실패하면 exit 1 (maestro 기본 동작)

# 앱(E2E 빌드의 EXPO_PUBLIC_API_URL)과 플로우별 초기화(.maestro/subflows/reset-mock.js)도 이 주소 고정
MOCK=http://localhost:9090
[ "$#" -eq 0 ] && set -- .maestro

curl -sf -o /dev/null -X POST "$MOCK/e2e/reset" ||
  { echo "목서버 초기화 실패: E2E=1 pnpm mock 으로 띄웠는지 확인 ($MOCK)"; exit 1; }
# 사진 보관함에 테스트 이미지 (register-screenshot이 맨 앞 사진을 고름)
# maestro addMedia는 runner에서 가끔 응답 없이 멈춰 5분 뒤 실패함 (2026-11-29 CI) → 여기서 60초 넘으면 끊고 최대 3번
OK=
for TRY in 1 2 3; do
  xcrun simctl addmedia "${UDID:-booted}" .maestro/assets/subscription-list.png & PID=$!
  for S in $(seq 60); do kill -0 "$PID" 2>/dev/null || break; sleep 1; done
  if kill -0 "$PID" 2>/dev/null; then kill "$PID"; echo "addmedia 멈춤, 다시 시도 ($TRY)"; continue; fi
  if wait "$PID"; then OK=1; break; fi
done
[ -n "$OK" ] || echo "사진 보관함 준비 실패 (register-screenshot이 실패할 수 있음)"

maestro test "$@"
