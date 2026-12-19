import AsyncStorage from '@react-native-async-storage/async-storage';
import { userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import HomeRoute from '@/app/(tabs)/index';
import { authToken } from '@/lib/authToken';
import { createQueryWrapper, mockApi } from '@/lib/testing';

jest.mock('expo-notifications');

const HOME = {
  summary: { expectedAmount: 0, yearlyAmount: 0, subscriptionCount: 0, logos: [] },
  upcomingPayments: [],
  usage: {
    hasCheckup: false,
    nudgeSubscriptionId: null,
    unusedCount: 0,
    monthlyAmount: 0,
    yearlyAmount: 0,
    items: [],
  },
  hasUnreadNotification: false,
};

// 앱을 열면 세션 확인 (S-01). 로그인 여부는 종 버튼으로 구분: 로그인이면 알림 목록, 게스트면 로그인 요청
const openApp = async () => {
  await renderRouter(
    { index: HomeRoute, onboarding: () => null, notification: () => null },
    { initialUrl: '/', wrapper: createQueryWrapper({ loggedIn: null }) },
  );
};
// 이미 쓰던 기기에 로그인 토큰이 남아 있음 (설치 기록이 없으면 재설치로 보고 토큰을 지움)
const signedIn = async () => {
  await AsyncStorage.setItem('app-installed', 'true');
  await authToken.save({ accessToken: 'old', refreshToken: 'old' });
};
const pressBell = async () => userEvent.press(await screen.findByRole('button', { name: '알림' }));

beforeEach(() => mockApi({ 'GET /api/v1/home': HOME }));
afterEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  await authToken.clear();
});

it('첫 실행(토큰·소개 기록 없음)이면 소개로 간다', async () => {
  await openApp();

  await waitFor(() => expect(screen).toHavePathname('/onboarding'));
});

it('소개를 본 게스트는 홈에 머물고, 계정이 필요한 행동에서 로그인을 요청한다', async () => {
  await AsyncStorage.setItem('onboarding-seen', 'true');
  await openApp();

  await pressBell();

  expect(screen).toHavePathname('/');
  expect(screen.getByText('로그인하고 구독을 관리해요')).toBeOnTheScreen();
});

it('리프레시 토큰으로 재발급되면 로그인한 홈을 보여 주고 소개를 본 것으로 기록한다', async () => {
  await signedIn();
  mockApi({
    'GET /api/v1/home': HOME,
    'POST /api/v1/auth/reissue': { accessToken: 'new', refreshToken: 'new' },
  });
  await openApp();

  await pressBell();

  expect(screen).toHavePathname('/notification');
  expect(await AsyncStorage.getItem('onboarding-seen')).not.toBeNull();
});

it('재발급 요청이 네트워크 오류로 실패해도 토큰이 남아 있으면 로그인 상태로 연다', async () => {
  await signedIn();
  const fetchSpy = jest
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new TypeError('Network request failed'));
  await openApp();

  // 게스트는 홈 API를 부르지 않음 → 불렀으면 로그인 상태
  await waitFor(() =>
    expect(fetchSpy.mock.calls.some(([url]) => String(url).endsWith('/api/v1/home'))).toBe(true),
  );
  expect(screen).toHavePathname('/');
});

// 앱을 지워도 iOS 키체인에 토큰이 남음 → 다시 설치하면 로그아웃 (앱 삭제 = 초기화)
it('다시 설치해 키체인에 토큰만 남아 있으면 토큰을 지우고 소개로 간다', async () => {
  await authToken.save({ accessToken: 'old', refreshToken: 'old' });
  const fetchSpy = mockApi({ 'GET /api/v1/home': HOME });
  await openApp();

  await waitFor(() => expect(screen).toHavePathname('/onboarding'));
  expect(await authToken.getRefresh()).toBeNull();
  expect(fetchSpy.mock.calls.some(([url]) => String(url).endsWith('/auth/reissue'))).toBe(false);
});

it('업데이트 전부터 쓰던 기기는 설치 기록이 없어도 로그인을 유지한다', async () => {
  await AsyncStorage.setItem('notification-permission-granted', 'true');
  await authToken.save({ accessToken: 'old', refreshToken: 'old' });
  mockApi({
    'GET /api/v1/home': HOME,
    'POST /api/v1/auth/reissue': { accessToken: 'new', refreshToken: 'new' },
  });
  await openApp();

  await pressBell();

  expect(screen).toHavePathname('/notification');
});
