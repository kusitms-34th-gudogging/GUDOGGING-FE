import { act, userEvent } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useScrollToTop } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '@/app/(tabs)/_layout';
import MypageLayout from '@/app/(tabs)/mypage/_layout';
import MypageRoute from '@/app/(tabs)/mypage/index';
import LoginRoute from '@/app/login';
import { authToken } from '@/lib/authToken';
import { createQueryWrapper, mockApi } from '@/lib/testing';

jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Image: () => null,
  Path: () => null,
  Blur: () => null,
  LinearGradient: () => null,
  drawAsImage: () => new Promise(() => {}),
  Skia: { Path: { MakeFromSVGString: () => null } },
  vec: (x: number, y: number) => ({ x, y }),
}));
jest.mock('expo-apple-authentication', () => ({
  ...jest.requireActual('expo-apple-authentication'),
  signInAsync: jest.fn(),
}));

beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  await authToken.clear();
});

it('탭을 누르면 해당 탭 경로로 이동하고 선택 상태가 바뀐다', async () => {
  await renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': () => null,
      '(tabs)/calendar': () => null,
      '(tabs)/manage': () => null,
      '(tabs)/mypage': () => null,
    },
    { initialUrl: '/', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  await user.press(screen.getByRole('tab', { name: '구독 관리' }));
  expect(screen).toHavePathname('/manage');
  expect(screen.getByRole('tab', { name: '구독 관리' })).toBeSelected();

  await user.press(screen.getByRole('tab', { name: '홈' }));
  expect(screen).toHavePathname('/');
});

it('현재 탭을 다시 누를 때만 그 화면을 맨 위로 스크롤한다', async () => {
  const scrollTo = jest.fn();
  const HomeTab = () => {
    useScrollToTop({ current: { scrollTo } });
    return null;
  };
  await renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': HomeTab,
      '(tabs)/calendar': () => null,
      '(tabs)/manage': () => null,
      '(tabs)/mypage': () => null,
    },
    { initialUrl: '/', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  await user.press(screen.getByRole('tab', { name: '홈' }));
  jest.runOnlyPendingTimers();
  expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });

  scrollTo.mockClear();
  await user.press(screen.getByRole('tab', { name: '캘린더' }));
  jest.runOnlyPendingTimers();
  expect(scrollTo).not.toHaveBeenCalled();
});

it('로그아웃한 뒤 마이페이지 탭을 누르면 로그인을 요청한다', async () => {
  mockApi({ 'GET /api/v1/users/me': { userId: 'u1', provider: 'APPLE', email: 'a@b.c' } });
  await renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': () => null,
      '(tabs)/calendar': () => null,
      '(tabs)/manage': () => null,
      '(tabs)/mypage/_layout': MypageLayout,
      '(tabs)/mypage/index': MypageRoute,
      login: () => null,
    },
    { initialUrl: '/mypage', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  await user.press(screen.getByRole('button', { name: '로그아웃' }));
  await user.press(screen.getByRole('button', { name: '로그아웃 하기' }));
  expect(screen).toHavePathname('/');

  await user.press(screen.getByRole('tab', { name: '마이페이지' }));
  expect(screen).toHavePathname('/login');
});

it('로그아웃했다가 다시 로그인하면 마이페이지에 계정이 다시 보인다', async () => {
  await authToken.save({ accessToken: 'a', refreshToken: 'r' });
  // 서버처럼 토큰 없이 계정을 부르면 401
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const { pathname } = new URL(String(input));
    const authorized = !!(init?.headers as Record<string, string> | undefined)?.Authorization;
    const data =
      pathname === '/api/v1/auth/logout'
        ? {}
        : pathname === '/api/v1/auth/apple'
          ? { accessToken: 'a', refreshToken: 'r', isNewUser: false }
          : pathname === '/api/v1/users/me' && authorized
            ? { userId: 'u1', provider: 'APPLE', email: 'a@b.c' }
            : undefined;
    return data
      ? new Response(JSON.stringify({ code: 200, data }))
      : new Response(JSON.stringify({ code: 401, data: null }), { status: 401 });
  });
  jest.mocked(AppleAuthentication.signInAsync).mockResolvedValue({
    user: 'u',
    identityToken: 'i',
    authorizationCode: 'c',
    fullName: null,
    email: null,
    realUserStatus: 1,
    state: null,
  });
  await renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': () => null,
      '(tabs)/calendar': () => null,
      '(tabs)/manage': () => null,
      '(tabs)/mypage/_layout': MypageLayout,
      '(tabs)/mypage/index': MypageRoute,
      login: LoginRoute,
    },
    { initialUrl: '/mypage', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  expect(await screen.findByText('a@b.c')).toBeOnTheScreen();

  await user.press(screen.getByRole('button', { name: '로그아웃' }));
  await user.press(screen.getByRole('button', { name: '로그아웃 하기' }));
  await user.press(screen.getByRole('tab', { name: '마이페이지' }));
  await user.press(await screen.findByTestId('login-apple'));
  await act(() => jest.runAllTimersAsync());

  expect(screen).toHavePathname('/mypage');
  expect(await screen.findByText('a@b.c')).toBeOnTheScreen();
  // 게스트였던 동안 계정을 부르지 않음 (부르면 401로 남아 실기기에서 계정 칸이 비어 있음)
  const unauthorizedMe = jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(
      ([url, init]) =>
        String(url).endsWith('/api/v1/users/me') &&
        !(init?.headers as Record<string, string> | undefined)?.Authorization,
    );
  expect(unauthorizedMe).toHaveLength(0);
});
