import { userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import TabsLayout from '@/app/(tabs)/_layout';
import { createQueryWrapper } from '@/lib/testing';
import { CalendarScreen } from '@/screens/calendar/CalendarScreen';
import { HomeScreen } from '@/screens/home/HomeScreen';
import { ManageScreen } from '@/screens/manage/ManageScreen';
import { MypageScreen } from '@/screens/mypage/MypageScreen';

import { measure } from './measure';

jest.mock('expo-notifications');
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@gorhom/bottom-sheet/mock'));

const NAMES = ['넷플릭스', '유튜브 프리미엄', '스포티파이', '쿠팡 와우', '디즈니+'];
const HOME = {
  summary: { expectedAmount: 62000, yearlyAmount: 744000, subscriptionCount: 5, logos: [] },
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
    hasCheckup: true,
    nudgeSubscriptionId: null,
    unusedCount: 2,
    monthlyAmount: 20000,
    yearlyAmount: 240000,
    items: NAMES.slice(0, 2).map((name, i) => ({
      subscriptionId: `s${i}`,
      serviceName: name,
      logoUrl: null,
      amount: 10000,
      scorePercent: 30,
    })),
  },
  hasUnreadNotification: false,
};
const SUBSCRIPTIONS = {
  count: 5,
  activeCount: 5,
  endedCount: 0,
  monthlyTotal: 50000,
  subscriptions: HOME.upcomingPayments.map((p) => ({
    ...p,
    monthlyAmount: p.amount,
    billingCycleValue: 1,
    billingCycleUnit: 'MONTH',
    canceledAt: null,
    totalPaidAmount: null,
  })),
};
const DATA: Record<string, unknown> = {
  '/api/v1/home': HOME,
  '/api/v1/subscriptions': SUBSCRIPTIONS,
  '/api/v1/calendar': { currentMonthTotal: 50000, days: [] },
  '/api/v1/users/me': {
    userId: 'u',
    provider: 'APPLE',
    email: 'a@b.c',
    gmailLinked: false,
    gmailEmail: null,
  },
};

const Providers = () => {
  const QueryWrapper = createQueryWrapper();
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryWrapper>
      <GestureHandlerRootView>{children}</GestureHandlerRootView>
    </QueryWrapper>
  );
  return Wrapper;
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 10, 12));
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const data = DATA[new URL(String(input)).pathname];
    return data
      ? new Response(JSON.stringify({ code: 200, data }))
      : new Response(null, { status: 404 });
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const renderTabs = async () => {
  await renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': () => <HomeScreen />,
      '(tabs)/calendar': () => <CalendarScreen />,
      '(tabs)/manage': () => <ManageScreen />,
      '(tabs)/mypage/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
      '(tabs)/mypage/index': () => <MypageScreen />,
    },
    { initialUrl: '/', wrapper: Providers() },
  );
  await screen.findByText('5개 구독 중이에요');
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
};
const tab = (name: string) => screen.getByRole('tab', { name });

it('R-01 다른 탭에서 홈 탭으로 돌아오기 (데이터 캐시됨)', async () => {
  const user = await renderTabs();
  await user.press(tab('구독 관리'));
  await measure('R-01', () => user.press(tab('홈')));
});

it('R-03 홈 → 캘린더 → 구독 관리 → 마이페이지 탭 전환', async () => {
  const user = await renderTabs();
  await measure('R-03', async () => {
    await user.press(tab('캘린더'));
    await user.press(tab('구독 관리'));
    await user.press(tab('마이페이지'));
  });
});
