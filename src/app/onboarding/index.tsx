import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { markOnboardingSeen, onboardingQuery } from '@/lib/onboarding';
import { OnboardingScreen } from '@/screens/onboarding/OnboardingScreen';

// 첫 실행 소개 → 홈(게스트). 다시 보이지 않게 본 것으로 기록
export default function OnboardingRoute() {
  const router = useRouter();
  const client = useQueryClient();

  return (
    <OnboardingScreen
      onComplete={() => {
        void markOnboardingSeen();
        client.setQueryData(onboardingQuery.queryKey, true);
        router.replace('/');
      }}
    />
  );
}
