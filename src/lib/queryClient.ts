import { MutationCache, onlineManager, QueryCache, QueryClient } from '@tanstack/react-query';
import * as Network from 'expo-network';

import { LoginCanceledError } from '@/hooks/useLogin';
import { endSession } from '@/hooks/useSession';
import { clearAccountData } from '@/lib/account';
import { reportError } from '@/lib/errorTracking';
import { ApiError, TimeoutError } from '@/lib/request';

// request()가 401을 던지면 재발급까지 실패한 것 (리프레시 토큰 만료 → request가 토큰은 이미 지움) → 게스트로
// 로그아웃처럼 기기에 남은 계정 데이터(작성 중이던 등록·점검)도 비움 → 다음에 다른 계정으로 로그인해도 이전 초안이 안 뜸
const onError = (error: Error) => {
  reportError(error);
  if (!(error instanceof ApiError && error.status === 401)) return;
  void clearAccountData();
  endSession(queryClient);
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({
    // 로그인 창을 닫은 건 실패가 아님
    onError: (error) => {
      if (!(error instanceof LoginCanceledError)) onError(error);
    },
  }),
  defaultOptions: {
    queries: {
      // 시간 초과는 이미 오래 기다린 뒤라 다시 시도하지 않음
      retry: (failureCount, error) =>
        !(error instanceof TimeoutError) &&
        !(error instanceof ApiError && error.status < 500) &&
        failureCount < 2,
    },
  },
});

// RN은 연결 상태를 TanStack이 모름 → expo-network로 알려 줌 (TanStack React Native 문서 예시)
// 끊기면 요청을 멈추고 다시 연결되면 다시 불러옴. 끊김 안내 토스트(TST-001 E-2)도 이 상태를 씀
onlineManager.setEventListener((setOnline) => {
  let initialized = false;
  const subscription = Network.addNetworkStateListener((state) => {
    initialized = true;
    setOnline(!!state.isConnected);
  });
  // 첫 이벤트 전 상태. 일부 플랫폼에서 실패할 수 있어 무시 (문서)
  Network.getNetworkStateAsync()
    .then((state) => {
      if (!initialized) setOnline(!!state.isConnected);
    })
    .catch(() => {});
  return subscription.remove;
});
