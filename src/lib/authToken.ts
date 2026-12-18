import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// 로그인 토큰은 기기 보안 저장소에 (api-client.md: AsyncStorage에 두지 않음)
const ACCESS = 'accessToken';
const REFRESH = 'refreshToken';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export const authToken = {
  getAccess: () => SecureStore.getItemAsync(ACCESS),
  getRefresh: () => SecureStore.getItemAsync(REFRESH),
  save: ({ accessToken, refreshToken }: AuthTokens) =>
    Promise.all([
      SecureStore.setItemAsync(ACCESS, accessToken),
      SecureStore.setItemAsync(REFRESH, refreshToken),
    ]),
  clear: () =>
    Promise.all([SecureStore.deleteItemAsync(ACCESS), SecureStore.deleteItemAsync(REFRESH)]),
};

// iOS 키체인(SecureStore)은 앱을 지워도 남아 다시 설치하면 로그인된 채로 시작함 → 재설치면 토큰을 지워 로그아웃 (앱 삭제 = 초기화)
// AsyncStorage는 앱과 함께 지워지므로, 설치 기록이 없으면 새 설치. 기록은 이 확인 때 남김
// 업데이트 전부터 쓰던 기기는 설치 기록이 없어도 홈이 남긴 알림 권한 기록이나 온보딩 기록이 있음 → 로그인 유지
const INSTALLED = 'app-installed';
const EXISTING_INSTALL_KEYS = [INSTALLED, 'notification-permission-granted', 'onboarding-seen'];
export const clearTokensIfReinstalled = async () => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    if (!EXISTING_INSTALL_KEYS.some((key) => keys.includes(key))) await authToken.clear();
    await AsyncStorage.setItem(INSTALLED, 'true');
  } catch {
    // 저장소를 못 읽으면 로그인 유지 (멀쩡한 사용자를 로그아웃시키는 것보다 나음)
  }
};
