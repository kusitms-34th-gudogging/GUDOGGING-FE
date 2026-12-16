import { queryOptions, useQuery } from '@tanstack/react-query';

import { identifyUser } from '@/lib/analytics';
import { authToken } from '@/lib/authToken';
import { markOnboardingSeen } from '@/lib/onboarding';
import { restoreSession } from '@/lib/request';

export const sessionKeys = { all: ['session'] as const };

// 로그인 여부의 기준. 앱 실행 때 한 번 리프레시 토큰으로 재발급해 확인하고 (S-01)
// 로그인하면 useLogin이 true로, 로그아웃·탈퇴하면 false로 바꿈
// retry false: 오프라인이면 재시도 대기 동안 빈 화면이 길어짐 → 바로 결과를 냄
// 푸시 탭 처리(usePushNotifications)도 같은 확인 결과를 기다림 → 재발급은 한 번만
export const sessionQuery = queryOptions({
  queryKey: sessionKeys.all,
  queryFn: async () => {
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
