import { focusManager } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';

// RN엔 브라우저 포커스 이벤트가 없어 TanStack이 앱 복귀를 모름 → AppState로 알려 줌 (TanStack React Native 문서)
// 앱으로 돌아오면 오래된(staleTime이 지난) 쿼리를 다시 불러옴. 백그라운드에서 날짜가 바뀌어도 D-n·결제 예정이 맞게
const onAppStateChange = (status: AppStateStatus) => {
  if (Platform.OS !== 'web') focusManager.setFocused(status === 'active');
};

export const useAppStateFocus = () => {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', onAppStateChange);
    return () => subscription.remove();
  }, []);
};
