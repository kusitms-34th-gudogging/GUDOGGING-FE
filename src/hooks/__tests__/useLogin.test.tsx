import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';

import { LoginCanceledError, useLogin } from '@/hooks/useLogin';
import { createQueryWrapper, mockApi } from '@/lib/testing';

// 네이티브 로그인 창은 테스트에서 못 띄움 → SDK 응답만 흉내 (mock은 jest-setup.ts)
beforeEach(() => {
  jest.mocked(GoogleSignin.signIn).mockResolvedValue({
    type: 'success',
    data: {
      idToken: 'google-id-token',
      serverAuthCode: null,
      scopes: [],
      user: { id: '1', email: 'a@b.c', name: null, givenName: null, familyName: null, photo: null },
    },
  });
});

jest.mock('expo-notifications');
jest.mock('expo-apple-authentication', () => ({
  ...jest.requireActual('expo-apple-authentication'),
  signInAsync: jest.fn(),
  formatFullName: jest.fn(),
}));
afterEach(() => jest.restoreAllMocks());

const mockAppleSignIn = (fullName: AppleAuthentication.AppleAuthenticationFullName | null) =>
  jest.mocked(AppleAuthentication.signInAsync).mockResolvedValue({
    user: 'apple-user',
    identityToken: 'identity',
    authorizationCode: 'code',
    fullName,
    email: null,
    realUserStatus: 1,
    state: null,
  });

it('고른 소셜 계정으로 로그인해 토큰을 저장한다', async () => {
  mockApi({
    'POST /api/v1/auth/google': { accessToken: 'access', refreshToken: 'refresh', isNewUser: true },
  });
  const { result } = await renderHook(() => useLogin(), { wrapper: createQueryWrapper() });

  await act(() => result.current.mutateAsync('google'));

  expect(await SecureStore.getItemAsync('accessToken')).toBe('access');
  expect(await SecureStore.getItemAsync('refreshToken')).toBe('refresh');
});

it.each([
  ['google', ['idToken']],
  ['apple', ['identityToken', 'authorizationCode']],
] as const)('%s 로그인은 명세 요청 바디 필드를 보낸다', async (provider, fields) => {
  mockAppleSignIn(null);
  const fetchSpy = mockApi({
    [`POST /api/v1/auth/${provider}`]: { accessToken: 'a', refreshToken: 'r', isNewUser: false },
  });
  const { result } = await renderHook(() => useLogin(), { wrapper: createQueryWrapper() });

  await act(() => result.current.mutateAsync(provider));

  expect(Object.keys(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)))).toEqual(fields);
});

it('Google 로그인은 SDK가 준 idToken을 보낸다', async () => {
  const fetchSpy = mockApi({
    'POST /api/v1/auth/google': { accessToken: 'a', refreshToken: 'r', isNewUser: false },
  });
  const { result } = await renderHook(() => useLogin(), { wrapper: createQueryWrapper() });

  await act(() => result.current.mutateAsync('google'));

  expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body))).toEqual({
    idToken: 'google-id-token',
  });
});

it('Google 로그인 창을 닫으면 서버에 요청하지 않고 취소로 끝난다', async () => {
  jest.mocked(GoogleSignin.signIn).mockResolvedValue({ type: 'cancelled', data: null });
  const fetchSpy = mockApi({});
  const { result } = await renderHook(() => useLogin(), { wrapper: createQueryWrapper() });

  const error = await result.current.mutateAsync('google').catch((e: unknown) => e);

  expect(error).toBeInstanceOf(LoginCanceledError);
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('Apple이 이름을 주면(첫 인가) SDK 값과 이름을 함께 보낸다', async () => {
  mockAppleSignIn({
    givenName: '구독',
    familyName: '김',
    middleName: null,
    namePrefix: null,
    nameSuffix: null,
    nickname: null,
  });
  jest.mocked(AppleAuthentication.formatFullName).mockReturnValue('김구독');
  const fetchSpy = mockApi({
    'POST /api/v1/auth/apple': { accessToken: 'a', refreshToken: 'r', isNewUser: true },
  });
  const { result } = await renderHook(() => useLogin(), { wrapper: createQueryWrapper() });

  await act(() => result.current.mutateAsync('apple'));

  expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body))).toEqual({
    identityToken: 'identity',
    authorizationCode: 'code',
    name: '김구독',
  });
});

it('Apple 로그인 창을 닫으면 서버에 요청하지 않고 취소로 끝난다', async () => {
  jest
    .mocked(AppleAuthentication.signInAsync)
    .mockRejectedValue(Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }));
  const fetchSpy = mockApi({});
  const { result } = await renderHook(() => useLogin(), { wrapper: createQueryWrapper() });

  const error = await result.current.mutateAsync('apple').catch((e: unknown) => e);

  expect(error).toBeInstanceOf(LoginCanceledError);
  expect(fetchSpy).not.toHaveBeenCalled();
});

// 이 기기에서 이미 알림을 허용했으면 첫 등록 뒤 권한 요청이 건너뛰어짐 → 새 계정의 점검 알림(서버 기본 OFF)을 로그인 때 켬
it.each([
  ['새 계정이고 알림이 허용돼 있으면 점검 알림을 켠다', true, true, 1],
  ['기존 계정이면 사용자가 고른 알림 설정을 건드리지 않는다', false, true, 0],
  ['새 계정이어도 알림이 허용돼 있지 않으면 켜지 않는다', true, false, 0],
])('%s', async (_, isNewUser, granted, saves) => {
  jest
    .mocked(Notifications.getPermissionsAsync)
    .mockResolvedValue({ granted } as Notifications.NotificationPermissionsStatus);
  const fetchSpy = mockApi({
    'POST /api/v1/auth/google': { accessToken: 'a', refreshToken: 'r', isNewUser },
    'POST /api/v1/notifications/tokens': null,
    'PATCH /api/v1/notifications/settings': { paymentReminderEnabled: true },
  });
  const { result } = await renderHook(() => useLogin(), { wrapper: createQueryWrapper() });

  await act(() => result.current.mutateAsync('google'));

  const settingsCalls = () =>
    fetchSpy.mock.calls.filter(([url]) => String(url).endsWith('/notifications/settings'));
  await waitFor(() => expect(settingsCalls()).toHaveLength(saves));
  if (saves) {
    expect(settingsCalls()[0][1]?.body).toBe(JSON.stringify({ paymentReminderEnabled: true }));
  }
});
