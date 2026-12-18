import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';

import { useSession } from '@/hooks/useSession';
import { onboardingQuery } from '@/lib/onboarding';
import { HomeScreen } from '@/screens/home/HomeScreen';

// 앱을 홈으로 열면 세션 확인(S-01): 로그인이 살아 있으면 홈, 아니면 게스트 홈
// 게스트이고 소개를 본 적 없는 첫 실행이면 소개(온보딩)부터
export default function HomeRoute() {
  const session = useSession();
  const onboarded = useQuery(onboardingQuery);
  // shortcut: 확인까지 빈 화면, 스플래시를 그동안 붙잡아야 하면 expo-splash-screen preventAutoHideAsync
  if (session.isPending || onboarded.isPending) return null;
  if (!session.data && !onboarded.data) return <Redirect href="/onboarding" />;
  return <HomeScreen />;
}
