import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  createGestureController,
  getByGestureTestId,
} from 'react-native-gesture-handler/jest-utils';

import TabsLayout from '@/app/(tabs)/_layout';
import SubscriptionDetailRoute from '@/app/manage/detail/[id]';
import { ToastProvider } from '@/components/common/ToastProvider';
import { useAppStateFocus } from '@/hooks/useAppStateFocus';
import { useRegisterDraft } from '@/hooks/useRegisterDraft';
import { invalidateSubscriptionData } from '@/hooks/useSubscriptions';
import { TEST_SERVICES } from '@/lib/testing';
import { CalendarScreen } from '@/screens/calendar/CalendarScreen';
import { HomeScreen } from '@/screens/home/HomeScreen';
import { ManageScreen } from '@/screens/manage/ManageScreen';
import { MypageScreen } from '@/screens/mypage/MypageScreen';
import { RegisterServiceSelectScreen } from '@/screens/register/RegisterServiceSelectScreen';

import { measureRequests } from './measure';

jest.mock('expo-notifications');
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@gorhom/bottom-sheet/mock'));

const NAMES = ['넷플릭스', '유튜브 프리미엄', '스포티파이', '쿠팡 와우', '디즈니+'];
const HOME = {
  summary: { expectedAmount: 50000, yearlyAmount: 600000, subscriptionCount: 5, logos: [] },
  upcomingPayments: NAMES.map((name, i) => ({
    subscriptionId: `s${i}`,
    serviceName: name,
    logoUrl: null,
    amount: 10000,
    nextBillingDate: `2026-11-${20 + i}`,
    dDay: 8 + i,
    needsCheckup: true,
  })),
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
const list = (ended: boolean) => ({
  count: 5,
  activeCount: 5,
  endedCount: 5,
  monthlyTotal: 50000,
  subscriptions: HOME.upcomingPayments.map((p) => ({
    ...p,
    monthlyAmount: p.amount,
    billingCycleValue: 1,
    billingCycleUnit: 'MONTH',
    nextBillingDate: ended ? null : p.nextBillingDate,
    dDay: ended ? null : p.dDay,
    canceledAt: ended ? '2026-10-10' : null,
    totalPaidAmount: ended ? 50000 : null,
  })),
});
const DETAIL = {
  subscriptionId: 's0',
  status: 'ACTIVE',
  serviceName: '넷플릭스',
  category: 'VIDEO_OTT',
  amount: 10000,
  billingCycleValue: 1,
  billingCycleUnit: 'MONTH',
  nextBillingDate: '2026-11-20',
  startedAt: '2026-01-20',
  paymentMethod: 'APP_STORE',
  isSteady: false,
  canceledAt: null,
  totalPaidAmount: 100000,
  latestCheckup: null,
  pastCheckupAverage: null,
};

// 경로별 고정 응답. 검색은 이름이 검색어로 시작하는 서비스
const respond = (input: string, method = 'GET') => {
  const url = new URL(input);
  const path = url.pathname;
  if (method !== 'GET') return null;
  if (path === '/api/v1/home') return HOME;
  if (path === '/api/v1/subscriptions') return list(url.search.includes('status=ENDED'));
  if (path === '/api/v1/subscriptions/s0') return DETAIL;
  if (path === '/api/v1/calendar') return { currentMonthTotal: 50000, days: [] };
  if (path === '/api/v1/users/me') {
    return { userId: 'u', provider: 'APPLE', email: 'a@b.c', gmailLinked: false, gmailEmail: null };
  }
  if (path === '/api/v1/services') {
    const keyword = url.searchParams.get('keyword')?.toLowerCase();
    return {
      services: keyword
        ? TEST_SERVICES.filter((s) => String(s.serviceName).toLowerCase().startsWith(keyword))
        : TEST_SERVICES,
    };
  }
  return undefined;
};

// 앱과 같은 기본값(staleTime 0)으로 새 QueryClient. N-08에서 직접 무효화하려고 꺼내 둠
let client: QueryClient;
// 앱처럼 루트에서 앱 복귀 감지 (src/app/_layout.tsx)
const AppStateFocus = () => {
  useAppStateFocus();
  return null;
};
const Providers = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <AppStateFocus />
    <ToastProvider>
      <GestureHandlerRootView>{children}</GestureHandlerRootView>
    </ToastProvider>
  </QueryClientProvider>
);

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 10, 12));
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  useRegisterDraft.getState().reset();
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const data = respond(String(input), init?.method);
    return data === undefined
      ? new Response(null, { status: 404 })
      : new Response(JSON.stringify({ code: 200, data }));
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// 앱 구조: 탭(홈·캘린더·구독 관리·마이) 위에 상세 화면이 쌓임
const renderApp = () =>
  renderRouter(
    {
      _layout: () => <Stack screenOptions={{ headerShown: false }} />,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': () => <HomeScreen />,
      '(tabs)/calendar': () => <CalendarScreen />,
      '(tabs)/manage': () => <ManageScreen />,
      '(tabs)/mypage/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
      '(tabs)/mypage/index': () => <MypageScreen />,
      'manage/detail/[id]': SubscriptionDetailRoute,
    },
    { initialUrl: '/', wrapper: Providers },
  );
const user = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const tab = (name: string) => screen.getByRole('tab', { name });
const openApp = async () => {
  await renderApp();
  await screen.findByText('5개 구독 중이에요');
  return user();
};

it('N-01 앱 시작 → 홈 표시', async () => {
  await measureRequests('N-01', async () => {
    await renderApp();
    await screen.findByText('5개 구독 중이에요');
  });
});

it('N-02 홈 → 구독 관리 → 홈 복귀', async () => {
  const u = await openApp();
  await measureRequests('N-02', async () => {
    await u.press(tab('구독 관리'));
    await screen.findByText('넷플릭스');
    await u.press(tab('홈'));
  });
});

it('N-03 구독 관리: 구독 중 → 구독 종료 → 구독 중', async () => {
  const u = await openApp();
  await u.press(tab('구독 관리'));
  await screen.findByText('넷플릭스');
  await measureRequests('N-03', async () => {
    await u.press(screen.getByRole('tab', { name: '구독 종료 5' }));
    await screen.findAllByText(/해지/);
    await u.press(screen.getByRole('tab', { name: '구독 중 5' }));
  });
});

it('N-04 구독 상세 진입 → 뒤로 → 같은 상세 재진입', async () => {
  const u = await openApp();
  await u.press(tab('구독 관리'));
  await measureRequests('N-04', async () => {
    await u.press(await screen.findByRole('button', { name: '넷플릭스 상세' }));
    await screen.findByRole('button', { name: '구독 점검' });
    await act(() => router.back());
    await u.press(await screen.findByRole('button', { name: '넷플릭스 상세' }));
    await screen.findByRole('button', { name: '구독 점검' });
  });
});

it('N-05 캘린더: 다음 달 → 이번 달 복귀', async () => {
  const u = await openApp();
  await u.press(tab('캘린더'));
  await screen.findByText(/이번 달 결제 합계/);
  const swipe = (translationX: number) =>
    act(() => {
      const pan = createGestureController(getByGestureTestId('calendar-swipe'));
      pan.begin();
      pan.activate({ translationX });
      pan.end({ translationX });
      jest.advanceTimersByTime(1000);
    });
  await measureRequests('N-05', async () => {
    await swipe(-80);
    await swipe(80);
  });
});

it('N-06 서비스 검색어 5글자 입력', async () => {
  await renderRouter(
    { index: () => <RegisterServiceSelectScreen /> },
    { initialUrl: '/', wrapper: Providers },
  );
  await screen.findByRole('checkbox', { name: 'Netflix' });
  const u = user();
  await measureRequests('N-06', () => u.type(screen.getByPlaceholderText('검색'), 'netfl'));
});

it('N-07 홈에서 앱 백그라운드 → 복귀', async () => {
  const listeners: ((state: AppStateStatus) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.push(listener);
    return { remove: () => {} };
  });
  await openApp();
  await measureRequests('N-07', async () => {
    await act(async () => listeners.forEach((l) => l('background')));
    await act(async () => listeners.forEach((l) => l('active')));
  });
});

// 구독 등록·수정·삭제 성공 뒤 공통으로 부르는 무효화 (invalidateSubscriptionData)
it('N-08 구독 변경 후 무효화 (홈·캘린더·구독 관리를 한 번씩 열어 둔 상태)', async () => {
  const u = await openApp();
  await u.press(tab('캘린더'));
  await screen.findByText(/이번 달 결제 합계/);
  await u.press(tab('구독 관리'));
  await screen.findByText('넷플릭스');
  await u.press(tab('홈'));
  await measureRequests('N-08', () => act(() => invalidateSubscriptionData(client)));
});
