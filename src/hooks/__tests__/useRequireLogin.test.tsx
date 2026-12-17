import { userEvent } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/common/Text';
import { ToastOutlet } from '@/components/common/ToastProvider';
import { useRequireLogin } from '@/hooks/useRequireLogin';
import { apiError, createQueryWrapper, mockApi } from '@/lib/testing';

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

// 계정이 필요한 버튼 하나만 있는 화면
const Screen = () => {
  const { requireLogin, loginSheet } = useRequireLogin();
  return (
    <View>
      <Pressable accessibilityRole="button" onPress={() => requireLogin('/register', 'register')}>
        <Text>구독 등록하기</Text>
      </Pressable>
      <ToastOutlet />
      {loginSheet}
    </View>
  );
};

const render = (loggedIn: boolean) =>
  renderRouter(
    { index: Screen, register: () => null },
    { initialUrl: '/', wrapper: createQueryWrapper({ loggedIn }) },
  );

const pressRegisterThenApple = async () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(screen.getByRole('button', { name: '구독 등록하기' }));
  await user.press(await screen.findByTestId('login-apple'));
};

it('로그인했으면 시트 없이 바로 이동한다', async () => {
  await render(true);
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  await user.press(screen.getByRole('button', { name: '구독 등록하기' }));

  expect(screen).toHavePathname('/register');
  expect(screen.queryByTestId('login-apple')).not.toBeOnTheScreen();
});

it('로그인 요청이 실패하면 실패 토스트를 띄우고 지금 화면에 머문다', async () => {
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
  await render(false);

  await pressRegisterThenApple();

  expect(await screen.findByText('로그인에 실패했어요')).toBeOnTheScreen();
  expect(screen).toHavePathname('/');
});

it('로그인 창을 닫으면 토스트 없이 지금 화면에 머문다', async () => {
  jest
    .mocked(AppleAuthentication.signInAsync)
    .mockRejectedValue(Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }));
  await render(false);

  await pressRegisterThenApple();

  expect(screen.queryByText('로그인에 실패했어요')).not.toBeOnTheScreen();
  expect(screen).toHavePathname('/');
});
