import { type Href, useLocalSearchParams, useRouter } from 'expo-router';

import { LoginCanceledError, useLogin } from '@/hooks/useLogin';
import { useToast } from '@/hooks/useToast';
import { LoginScreen } from '@/screens/login/LoginScreen';

// 게스트가 계정이 필요한 행동을 누르면 열림 (useRequireLogin). next = 로그인 후 이어서 갈 화면
export default function LoginRoute() {
  const router = useRouter();
  const login = useLogin();
  const { show } = useToast();
  const { next } = useLocalSearchParams<{ next?: string }>();

  // 로그인 화면을 닫고 원래 보던 화면으로. 앞 화면이 없으면(딥링크 등) 홈
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <LoginScreen
      onClose={close}
      onLogin={async (provider) => {
        try {
          await login.mutateAsync(provider);
        } catch (error) {
          // 취소는 조용히 L-01로, 그 외 실패는 안내 후 다시 시도할 수 있게 L-01로
          if (!(error instanceof LoginCanceledError)) {
            show({ type: 'error', message: '로그인에 실패했어요' });
          }
          throw error;
        }
      }}
      // 처음 가입이든 아니든 하려던 화면으로 (구독 등록·알림·마이페이지). 앱 안 경로만
      onLoggedIn={() => {
        close();
        if (next?.startsWith('/')) router.navigate(next as Href);
      }}
    />
  );
}
