import { act, userEvent } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { renderRouter, screen } from 'expo-router/testing-library';

import LoginRoute from '@/app/login';
import { ToastProvider } from '@/components/common/ToastProvider';
import { apiError, createQueryWrapper, mockApi } from '@/lib/testing';

// 로그인 배경은 Skia 네이티브 렌더링이라 그리지 않음 (장식이라 결과와 무관)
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
// 네이티브 로그인 창은 테스트에서 못 띄움 → SDK 응답만 흉내
jest.mock('expo-apple-authentication', () => ({
  ...jest.requireActual('expo-apple-authentication'),
  signInAsync: jest.fn(),
}));

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const renderLogin = (initialUrl = '/login') =>
  renderRouter(
    {
      index: () => null,
      mypage: () => null,
      login: () => (
        <ToastProvider>
          <LoginRoute />
        </ToastProvider>
      ),
    },
    { initialUrl, wrapper: createQueryWrapper({ loggedIn: false }) },
  );

const mockAppleSuccess = () =>
  jest.mocked(AppleAuthentication.signInAsync).mockResolvedValue({
    user: 'apple-user',
    identityToken: 'identity',
    authorizationCode: 'code',
    fullName: null,
    email: null,
    realUserStatus: 1,
    state: null,
  });

const pressApple = async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(await screen.findByTestId('login-apple'));
};

it('로그인 요청이 실패하면 실패 토스트를 띄우고 로그인 화면에 머문다', async () => {
  jest.mocked(AppleAuthentication.signInAsync).mockResolvedValue({
    user: 'apple-user',
    identityToken: 'identity',
    authorizationCode: 'code',
    fullName: null,
    email: null,
    realUserStatus: 1,
    state: null,
  });
  mockApi({ 'POST /api/v1/auth/apple': apiError(500) });
  await renderLogin();

  await pressApple();

  expect(await screen.findByText('로그인에 실패했어요')).toBeOnTheScreen();
  expect(screen).toHavePathname('/login');
});

it('로그인 창을 닫으면 토스트 없이 로그인 화면에 머문다', async () => {
  jest
    .mocked(AppleAuthentication.signInAsync)
    .mockRejectedValue(Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }));
  await renderLogin();

  await pressApple();

  expect(screen.queryByText('로그인에 실패했어요')).not.toBeOnTheScreen();
  expect(screen).toHavePathname('/login');
});

it('로그인하면 로그인을 요청한 화면(next)으로 간다', async () => {
  mockAppleSuccess();
  mockApi({ 'POST /api/v1/auth/apple': { accessToken: 'a', refreshToken: 'r', isNewUser: false } });
  await renderLogin('/login?next=%2Fmypage');

  await pressApple();
  // 전환·페이드 애니메이션이 끝나야 이동
  await act(() => jest.runAllTimersAsync());

  expect(screen).toHavePathname('/mypage');
});

it('닫기를 누르면 로그인 화면을 나간다', async () => {
  await renderLogin();
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  await user.press(screen.getByRole('button', { name: '닫기' }));

  expect(screen).toHavePathname('/');
});
