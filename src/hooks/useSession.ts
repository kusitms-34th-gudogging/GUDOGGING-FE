import { type QueryClient, queryOptions, useQuery } from '@tanstack/react-query';

import { identifyUser } from '@/lib/analytics';
import { authToken, clearTokensIfReinstalled } from '@/lib/authToken';
import { markOnboardingSeen, onboardingQuery } from '@/lib/onboarding';
import { restoreSession } from '@/lib/request';

export const sessionKeys = { all: ['session'] as const };

// 로그인 여부의 기준. 앱 실행 때 한 번 리프레시 토큰으로 재발급해 확인하고 (S-01). 재설치면 먼저 토큰을 지움
// 로그인하면 useLogin이 true로, 로그아웃·탈퇴하면 false로 바꿈
// retry false: 오프라인이면 재시도 대기 동안 빈 화면이 길어짐 → 바로 결과를 냄
// 푸시 탭 처리(usePushNotifications)도 같은 확인 결과를 기다림 → 재발급은 한 번만
export const sessionQuery = queryOptions({
  queryKey: sessionKeys.all,
  queryFn: async () => {
    await clearTokensIfReinstalled();
    try {
      const ok = await restoreSession();
      // 로그인이 살아 있으면 GA user_id도 다시 설정 (업데이트 전부터 로그인해 있던 사용자)
      if (ok) {
        identifyUser();
        void markOnboardingSeen();
      }
      return ok;
    } catch {
      // 네트워크·5xx는 세션이 끝난 게 아니라 토큰이 남아 있음 → 로그인 상태로 두고 홈 API가 다시 시도
      return (await authToken.getRefresh()) !== null;
    }
  },
  retry: false,
  staleTime: Infinity,
});

export const useSession = () => useQuery(sessionQuery);

// 로그인했는지. 세션 확인 전에는 false (홈 라우트가 확인이 끝날 때까지 화면을 그리지 않음)
export const useIsLoggedIn = () => useSession().data === true;

// 로그아웃·탈퇴 뒤 게스트로: 계정 데이터 캐시는 지우고, 세션·온보딩 쿼리는 남겨 값만 바꿈
// client.clear()로 세션 쿼리까지 지우면 이미 그려진 화면(탭 레이아웃 등)의 useSession이 지워진 쿼리(true)를 계속 봄
const KEEP = [sessionKeys.all[0], onboardingQuery.queryKey[0]];
export const endSession = (client: QueryClient) => {
  client.removeQueries({ predicate: (query) => !KEEP.includes(String(query.queryKey[0])) });
  client.setQueryData(sessionKeys.all, false);
};
