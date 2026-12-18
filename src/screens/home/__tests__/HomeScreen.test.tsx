import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAnalytics } from '@react-native-firebase/analytics';
import { act, userEvent, waitFor } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Notifications from 'expo-notifications';
import { renderRouter, screen } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';

import type { Home } from '@/hooks/useHome';
import { apiError, createQueryWrapper, mockApi } from '@/lib/testing';
import { HomeScreen } from '@/screens/home/HomeScreen';

jest.mock('expo-notifications');
jest.mock('expo-apple-authentication', () => ({
  ...jest.requireActual('expo-apple-authentication'),
  signInAsync: jest.fn(),
}));

const payment = (id: string, name: string, date: string, dDay: number, needsCheckup = true) => ({
  subscriptionId: id,
  serviceName: name,
  logoUrl: null,
  amount: 10000,
  nextBillingDate: date,
  dDay,
  needsCheckup,
});
const unused = (id: string, name: string, scorePercent: number) => ({
  subscriptionId: id,
  serviceName: name,
  logoUrl: null,
  amount: 10000,
  scorePercent,
});

const home = (over: Partial<Home> = {}): Home => ({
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
  ...over,
});
const subscribed = { expectedAmount: 20000, yearlyAmount: 240000, subscriptionCount: 2, logos: [] };

const renderHome = async (response: unknown) => {
  mockApi({ 'GET /api/v1/home': response });
  await renderRouter(
    {
      index: () => <HomeScreen />,
      'register/index': () => null,
      'checkup/[id]': () => null,
      'manage/detail/[id]': () => null,
      manage: () => null,
      calendar: () => null,
      notification: () => null,
    },
    { initialUrl: '/', wrapper: createQueryWrapper() },
  );
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('HomeScreen', () => {
  it('불러오는 동안 로딩을 보여 준다', async () => {
    await renderHome(home());

    expect(screen.getByLabelText('불러오는 중')).toBeOnTheScreen();
    expect(await screen.findByText('아직 등록된 구독이 없어요')).toBeOnTheScreen();
  });

  it('불러오지 못하면 다시 시도로 다시 요청한다', async () => {
    const user = await renderHome(apiError(500));

    await user.press(await screen.findByRole('button', { name: '다시 시도' }));

    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  it('구독 수와 결제 예정액은 응답 값 그대로 보여 준다', async () => {
    await renderHome(home({ summary: subscribed }));

    expect(await screen.findByText('2개 구독 중이에요')).toBeOnTheScreen();
    expect(screen.getByText('20,000원')).toBeOnTheScreen();
    expect(screen.getByText('연 240,000원')).toBeOnTheScreen();
  });

  it('등록된 구독이 없으면 빈 상태를 보여 주고, 구독 등록하기로 구독 추가에 간다', async () => {
    const user = await renderHome(home());

    await user.press(await screen.findByRole('button', { name: '구독 등록하기' }));

    expect(screen.queryByText('구독 점검하기')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '구독 추가' })).not.toBeOnTheScreen();
    expect(screen).toHavePathname('/register');
  });

  it('점검할 구독은 결제일·D-n과 함께 보이고, 행을 누르면 그 구독 점검에 간다', async () => {
    const user = await renderHome(
      home({
        summary: subscribed,
        upcomingPayments: [payment('netflix', '넷플릭스', '2026-10-30', 14)],
      }),
    );

    expect(await screen.findByText('10월 30일 결제 · D-14')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: '넷플릭스 점검하기' }));
    expect(screen).toHavePathname('/checkup/netflix');
    expect(screen).toHaveSearchParams({ id: 'netflix', from: 'home' });
  });

  it('점검할 구독이 없으면 점검 완료 카드를 보여 주고, 캘린더 확인하기로 캘린더에 간다', async () => {
    const user = await renderHome(home({ summary: subscribed }));

    expect(
      await screen.findByText('구독 점검 완료!\n이번 달 결제 일정을 확인해요'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '구독 점검하기' })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: '캘린더 확인하기' }));
    expect(screen).toHavePathname('/calendar');
  });

  it('점검할 구독이 있으면 점검 완료 카드를 보여 주지 않는다', async () => {
    await renderHome(
      home({
        summary: subscribed,
        upcomingPayments: [payment('netflix', '넷플릭스', '2026-10-30', 14)],
      }),
    );

    expect(await screen.findByText('넷플릭스')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '캘린더 확인하기' })).not.toBeOnTheScreen();
  });

  it('이번 주기 점검을 마친 구독(needsCheckup false)은 점검으로 갈 수 없다', async () => {
    await renderHome(
      home({
        summary: subscribed,
        upcomingPayments: [payment('netflix', '넷플릭스', '2026-10-30', 14, false)],
      }),
    );

    expect(await screen.findByText('10월 30일 결제 · D-14')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '넷플릭스 점검하기' })).not.toBeOnTheScreen();
  });

  it('점검 기록이 없으면 점검 유도 카드로, 응답이 고른 구독의 점검에 간다', async () => {
    const user = await renderHome(
      home({ summary: subscribed, usage: { ...home().usage, nudgeSubscriptionId: 'soon' } }),
    );

    await user.press(await screen.findByRole('button', { name: '점검하러 가기' }));
    expect(screen).toHavePathname('/checkup/soon');
  });

  it('구독이 있으면 로고 URL이 없는 구독까지 구독 개수만큼 로고를 띄운다', async () => {
    await renderHome(
      home({ summary: { ...subscribed, subscriptionCount: 3, logos: ['https://a.png'] } }),
    );
    // 로고 묶음은 스크린 리더에서 숨긴 장식이라 숨긴 요소까지 찾음
    expect(
      await screen.findAllByTestId('floating-logo', { includeHiddenElements: true }),
    ).toHaveLength(3);
  });

  it('점검 기록이 있어도 잘 안 쓰는 구독이 없고 점검할 구독이 남았으면 점검 유도 카드를 보여 준다', async () => {
    await renderHome(
      home({
        summary: subscribed,
        usage: { ...home().usage, hasCheckup: true, nudgeSubscriptionId: 'soon', items: [] },
      }),
    );

    expect(await screen.findByRole('button', { name: '점검하러 가기' })).toBeOnTheScreen();
    expect(screen.queryByText(/원 결제$/)).not.toBeOnTheScreen();
  });

  it('점검할 구독도 잘 안 쓰는 구독도 없으면 내 구독 보러 가기 카드로 구독 관리에 간다', async () => {
    const user = await renderHome(
      home({ summary: subscribed, usage: { ...home().usage, hasCheckup: true } }),
    );

    const card = await screen.findByRole('button', { name: '내 구독 보러 가기' });
    expect(screen.queryByRole('button', { name: '점검하러 가기' })).not.toBeOnTheScreen();
    await user.press(card);
    expect(screen).toHavePathname('/manage');
  });

  it('잘 안 쓰는 구독이 없으면 제목은 화살표 없이 눌리지도 않는다', async () => {
    await renderHome(home({ summary: subscribed }));

    expect(await screen.findByRole('header', { name: '잘 안 쓰는 구독' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '잘 안 쓰는 구독' })).not.toBeOnTheScreen();
  });

  it('점검 기록이 있으면 잘 안 쓰는 구독과 월 합계를 보여 준다', async () => {
    await renderHome(
      home({
        summary: subscribed,
        usage: {
          ...home().usage,
          hasCheckup: true,
          monthlyAmount: 13500,
          items: [unused('netflix', '넷플릭스', 39), unused('tving', '티빙', 40)],
        },
      }),
    );

    expect(await screen.findByText('월 13,500원 결제')).toBeOnTheScreen();
    expect(screen.getByText('넷플릭스')).toBeOnTheScreen();
    // 활용도 구간: 40% 미만 해지 추천, 40–59% 해지 고려
    expect(screen.getByText('39% 해지 추천')).toBeOnTheScreen();
    expect(screen.getByText('40% 해지 고려')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '점검하러 가기' })).not.toBeOnTheScreen();
  });

  it('잘 안 쓰는 구독 행을 누르면 그 구독 상세로 간다', async () => {
    const user = await renderHome(
      home({
        summary: subscribed,
        usage: {
          ...home().usage,
          hasCheckup: true,
          items: [unused('netflix', '넷플릭스', 45)],
        },
      }),
    );

    await user.press(await screen.findByRole('button', { name: '넷플릭스 상세' }));
    expect(screen).toHavePathname('/manage/detail/netflix');
  });

  it('점검할 구독이 있으면 구독 점검하기 화살표를 누르면 캘린더로 간다', async () => {
    const user = await renderHome(
      home({
        summary: subscribed,
        upcomingPayments: [payment('netflix', '넷플릭스', '2026-10-30', 14)],
      }),
    );

    await user.press(await screen.findByRole('button', { name: '구독 점검하기' }));
    expect(screen).toHavePathname('/calendar');
  });

  it('+ 버튼을 누르면 구독 추가로 간다', async () => {
    const user = await renderHome(home({ summary: subscribed }));

    await user.press(await screen.findByRole('button', { name: '구독 추가' }));
    expect(screen).toHavePathname('/register');
  });

  it('종 아이콘을 누르면 알림 목록으로 간다', async () => {
    const user = await renderHome(home());

    await user.press(await screen.findByRole('button', { name: '알림' }));
    expect(screen).toHavePathname('/notification');
  });

  it('설정 앱에서 알림을 허용하고 앱으로 돌아오면 푸시 토큰을 등록한다', async () => {
    await AsyncStorage.clear();
    const permission = (granted: boolean) =>
      jest
        .mocked(Notifications.getPermissionsAsync)
        .mockResolvedValue({ granted } as Notifications.NotificationPermissionsStatus);
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      listeners.push(listener);
      return { remove: jest.fn() };
    });
    permission(false);
    await renderHome(home());
    await screen.findByRole('button', { name: '알림' });
    const fetchSpy = mockApi({
      'POST /api/v1/notifications/tokens': null,
      'PATCH /api/v1/notifications/settings': { paymentReminderEnabled: true },
    });

    permission(true);
    listeners.forEach((listener) => listener('active'));

    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.test/api/v1/notifications/tokens',
        expect.anything(),
      ),
    );
    // 꺼져 있던 권한을 새로 허용했으니 점검 알림도 켬
    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.test/api/v1/notifications/settings',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ paymentReminderEnabled: true }),
        }),
      ),
    );
  });

  it('설정 앱에서 알림을 끄고 앱으로 돌아오면 점검 알림을 끈다', async () => {
    await AsyncStorage.clear();
    const permission = (granted: boolean) =>
      jest
        .mocked(Notifications.getPermissionsAsync)
        .mockResolvedValue({ granted } as Notifications.NotificationPermissionsStatus);
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      listeners.push(listener);
      return { remove: jest.fn() };
    });
    permission(true);
    await renderHome(home());
    await screen.findByRole('button', { name: '알림' });
    const fetchSpy = mockApi({
      'PATCH /api/v1/notifications/settings': { paymentReminderEnabled: false },
    });

    permission(false);
    listeners.forEach((listener) => listener('active'));

    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://api.test/api/v1/notifications/settings',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ paymentReminderEnabled: false }),
        }),
      ),
    );
  });

  it('권한 변경을 서버에 저장하지 못했으면 다음에 앱으로 돌아올 때 다시 저장한다', async () => {
    await AsyncStorage.clear();
    const permission = (granted: boolean) =>
      jest
        .mocked(Notifications.getPermissionsAsync)
        .mockResolvedValue({ granted } as Notifications.NotificationPermissionsStatus);
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      listeners.push(listener);
      return { remove: jest.fn() };
    });
    permission(false);
    await renderHome(home());
    await screen.findByRole('button', { name: '알림' });
    const failed = mockApi({ 'PATCH /api/v1/notifications/settings': apiError(500) });
    permission(true);
    listeners.forEach((listener) => listener('active'));
    await waitFor(() =>
      expect(failed).toHaveBeenCalledWith(
        'https://api.test/api/v1/notifications/settings',
        expect.anything(),
      ),
    );

    // mockApi는 같은 fetch 스파이를 돌려줘서, 실패한 첫 요청 기록을 지워야 재시도만 셈
    failed.mockClear();
    const retried = mockApi({
      'PATCH /api/v1/notifications/settings': { paymentReminderEnabled: true },
    });
    listeners.forEach((listener) => listener('active'));

    await waitFor(() =>
      expect(retried).toHaveBeenCalledWith(
        'https://api.test/api/v1/notifications/settings',
        expect.objectContaining({ body: JSON.stringify({ paymentReminderEnabled: true }) }),
      ),
    );
  });
});

describe('HomeScreen 게스트', () => {
  const { logEvent } = getAnalytics();
  const renderGuestHome = async () => {
    const fetchSpy = mockApi({
      'POST /api/v1/auth/apple': { accessToken: 'a', refreshToken: 'r', isNewUser: false },
    });
    await renderRouter(
      { index: () => <HomeScreen />, register: () => null, notification: () => null },
      { initialUrl: '/', wrapper: createQueryWrapper({ loggedIn: false }) },
    );
    return { fetchSpy, user: userEvent.setup({ advanceTimers: jest.advanceTimersByTime }) };
  };
  afterEach(() => jest.clearAllMocks());

  it('API를 부르지 않고 빈 상태를 보여 주며 게스트 홈 조회를 기록한다', async () => {
    const { fetchSpy } = await renderGuestHome();

    expect(await screen.findByText('아직 등록된 구독이 없어요')).toBeOnTheScreen();
    await waitFor(() => expect(logEvent).toHaveBeenCalledWith('guest_home_view', {}));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([
    ['구독 등록하기', '/register', 'register'],
    ['알림', '/notification', 'notification'],
  ])(
    '%s를 누르면 화면은 그대로 두고 로그인 시트를 띄우며, 로그인하면 하려던 화면으로 간다',
    async (name, next, from) => {
      jest.mocked(AppleAuthentication.signInAsync).mockResolvedValue({
        user: 'u',
        identityToken: 'i',
        authorizationCode: 'c',
        fullName: null,
        email: null,
        realUserStatus: 1,
        state: null,
      });
      const { user } = await renderGuestHome();

      await user.press(await screen.findByRole('button', { name }));

      expect(screen).toHavePathname('/');
      expect(screen.getByText('로그인하고 구독을 관리해요')).toBeOnTheScreen();
      await waitFor(() =>
        expect(logEvent).toHaveBeenCalledWith('login_prompt', { prompt_from: from }),
      );

      await user.press(screen.getByTestId('login-apple'));
      await act(() => jest.runAllTimersAsync());

      expect(screen).toHavePathname(next);
    },
  );
});

// 앱을 다시 설치한 기존 사용자: 로그인은 남고 기기 알림 권한은 '아직 묻지 않음'으로 초기화됨
describe('HomeScreen 알림 권한 다시 묻기', () => {
  const setup = async (reminderOn: boolean, answer: boolean) => {
    await AsyncStorage.clear();
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
      status: Notifications.PermissionStatus.UNDETERMINED,
      granted: false,
      canAskAgain: true,
    } as Notifications.NotificationPermissionsStatus);
    // 답하면 기기 권한도 그 답으로 바뀜
    jest.mocked(Notifications.requestPermissionsAsync).mockImplementation(async () => {
      const answered = {
        status: answer
          ? Notifications.PermissionStatus.GRANTED
          : Notifications.PermissionStatus.DENIED,
        granted: answer,
        canAskAgain: false,
      } as Notifications.NotificationPermissionsStatus;
      jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(answered);
      return answered;
    });
    const fetchSpy = mockApi({
      'GET /api/v1/home': home(),
      'GET /api/v1/notifications/settings': { paymentReminderEnabled: reminderOn },
      'PATCH /api/v1/notifications/settings': { paymentReminderEnabled: false },
    });
    await renderRouter(
      { index: () => <HomeScreen />, notification: () => null },
      { initialUrl: '/', wrapper: createQueryWrapper() },
    );
    await screen.findByRole('button', { name: '알림' });
    return fetchSpy;
  };
  const patches = (fetchSpy: jest.SpyInstance) =>
    fetchSpy.mock.calls.filter(([, init]) => init?.method === 'PATCH');
  afterEach(() => jest.mocked(Notifications.requestPermissionsAsync).mockReset());

  it('서버 점검 알림이 켜져 있는데 기기 권한을 묻지 않았으면 묻고, 거부하면 점검 알림을 끈다', async () => {
    const fetchSpy = await setup(true, false);

    await waitFor(() => expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(patches(fetchSpy)).toHaveLength(1));
    expect(patches(fetchSpy)[0][1]?.body).toBe(JSON.stringify({ paymentReminderEnabled: false }));
  });

  it('허용하면 점검 알림은 켜진 그대로 둔다', async () => {
    const fetchSpy = await setup(true, true);

    await waitFor(() => expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1));
    expect(patches(fetchSpy)).toHaveLength(0);
  });

  it('서버 점검 알림이 꺼져 있으면 묻지 않는다 (사용자가 끈 설정 존중)', async () => {
    const fetchSpy = await setup(false, true);

    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([url]) => String(url).endsWith('/notifications/settings')),
      ).toBe(true),
    );
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('기기 권한이 이미 정해졌으면 알림 설정을 조회하지 않는다 (홈에 올 때마다 요청하지 않게)', async () => {
    await AsyncStorage.clear();
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
      status: Notifications.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: false,
    } as Notifications.NotificationPermissionsStatus);
    const fetchSpy = mockApi({
      'GET /api/v1/home': home(),
      'POST /api/v1/notifications/tokens': null,
    });
    await renderRouter(
      { index: () => <HomeScreen /> },
      { initialUrl: '/', wrapper: createQueryWrapper() },
    );
    await screen.findByRole('button', { name: '알림' });

    // 권한이 있으면 토큰 등록까지 감 → 그 뒤에 설정 조회가 없었는지 확인
    await waitFor(() =>
      expect(
        fetchSpy.mock.calls.some(([url]) => String(url).endsWith('/notifications/tokens')),
      ).toBe(true),
    );
    expect(
      fetchSpy.mock.calls.some(([url]) => String(url).endsWith('/notifications/settings')),
    ).toBe(false);
  });
});
