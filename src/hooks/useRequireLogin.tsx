import { type Href, router } from 'expo-router';
import { useState } from 'react';

import { LoginSheet } from '@/components/login/LoginSheet';
import { LoginCanceledError, useLogin } from '@/hooks/useLogin';
import { useIsLoggedIn } from '@/hooks/useSession';
import { useToast } from '@/hooks/useToast';
import { type LoginPromptFrom, track } from '@/lib/analytics';
import type { LoginProvider } from '@/types/auth';

// 마이페이지(회원가입하기)는 가입 안내, 그 외(구독 등록·알림)는 구독 관리 안내
const COPY = {
  mypage: {
    title: '구도깅과 함께 시작해요',
    description: '간편하게 로그인하고 나만의 구독을 관리해 보세요.',
  },
  default: {
    title: '로그인하고 구독을 관리해요',
    description: '내 구독을 등록하고 결제 일정과 구독료를 관리해 보세요.',
  },
};

// 계정이 필요한 행동. 게스트면 로그인 바텀시트를 띄우고, 로그인이 끝나면 href로 이어서 감 (href 없으면 지금 화면에 머묾)
// 시트는 화면이 loginSheet를 그려야 보임
export const useRequireLogin = () => {
  const loggedIn = useIsLoggedIn();
  const login = useLogin();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  // 닫히는 동안에도 문구가 바뀌지 않게 닫아도 마지막 요청을 남겨 둠. 처음 요청 전엔 시트를 그리지 않음
  const [prompt, setPrompt] = useState<{ href?: string; from: LoginPromptFrom } | null>(null);

  const requireLogin = (href: string | undefined, nextFrom: LoginPromptFrom) => {
    if (loggedIn) return href && router.push(href as Href);
    track('login_prompt', { prompt_from: nextFrom });
    setPrompt({ href, from: nextFrom });
    setOpen(true);
  };

  const onLogin = async (provider: LoginProvider) => {
    const href = prompt?.href;
    try {
      await login.mutateAsync(provider);
    } catch (error) {
      // 취소는 시트에 그대로. 그 외 실패는 시트를 닫고 화면에 안내 (시트가 열려 있으면 딤에 가려 안 보임)
      if (error instanceof LoginCanceledError) return;
      setOpen(false);
      show({ type: 'error', message: '로그인에 실패했어요' });
      return;
    }
    setOpen(false);
    // 처음 가입이든 아니든 하려던 화면으로 (구독 등록·알림). 앱 안 경로만
    if (href?.startsWith('/')) router.push(href as Href);
  };

  const loginSheet = prompt && (
    <LoginSheet
      visible={open}
      {...COPY[prompt.from === 'mypage' ? 'mypage' : 'default']}
      onClose={() => setOpen(false)}
      onLogin={onLogin}
    />
  );

  return { requireLogin, loginSheet };
};
