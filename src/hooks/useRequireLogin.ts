import { type Href, router } from 'expo-router';

import { useIsLoggedIn } from '@/hooks/useSession';
import { type LoginPromptFrom, track } from '@/lib/analytics';

// 계정이 필요한 화면으로 이동. 게스트면 로그인 화면으로 보내고, 로그인이 끝나면 그 화면으로 이어서 감 (login.tsx의 next)
export const useRequireLogin = () => {
  const loggedIn = useIsLoggedIn();
  return (href: string, from: LoginPromptFrom) => {
    if (loggedIn) return router.push(href as Href);
    track('login_prompt', { prompt_from: from });
    router.push({ pathname: '/login', params: { next: href } });
  };
};
