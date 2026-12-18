import AsyncStorage from '@react-native-async-storage/async-storage';
import { queryOptions } from '@tanstack/react-query';

// 소개(온보딩)를 본 기기인지. 첫 실행에만 소개 → 홈(게스트). 로그인한 적 있는 기기도 본 것으로 (업데이트 전 가입자)
const KEY = 'onboarding-seen';

export const onboardingQuery = queryOptions({
  queryKey: ['onboarding-seen'],
  // 저장소를 못 읽으면 본 것으로 (소개가 반복해서 뜨는 것보다 나음)
  queryFn: () =>
    AsyncStorage.getItem(KEY)
      .then((v) => v !== null)
      .catch(() => true),
  staleTime: Infinity,
});

export const markOnboardingSeen = () => AsyncStorage.setItem(KEY, 'true').catch(() => {});
