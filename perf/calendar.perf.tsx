import { act, screen, userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  createGestureController,
  getByGestureTestId,
} from 'react-native-gesture-handler/jest-utils';

import { createQueryWrapper } from '@/lib/testing';
import { CalendarScreen } from '@/screens/calendar/CalendarScreen';

import { measure } from './measure';

jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@gorhom/bottom-sheet/mock'));

const pay = (id: string, name: string, amount: number) => ({
  subscriptionId: id,
  serviceName: name,
  logoUrl: null,
  amount,
  billingCycleValue: 1,
  billingCycleUnit: 'MONTH',
  paymentMethod: 'APP_STORE',
});
// 매달 같은 날짜에 결제 4건
const days = (ym: string) =>
  ['05', '12', '17', '25'].map((d, i) => ({
    date: `${ym}-${d}`,
    totalAmount: 10000,
    payments: [pay(`s${i}`, `구독${i}`, 10000)],
  }));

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
    const params = new URL(String(input)).searchParams;
    const ym = `${params.get('year')}-${params.get('month')?.padStart(2, '0')}`;
    return new Response(
      JSON.stringify({ code: 200, data: { currentMonthTotal: 40000, days: days(ym) } }),
    );
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const renderCalendar = async () => {
  await renderRouter({ index: CalendarScreen }, { initialUrl: '/', wrapper: Providers() });
  await screen.findByText(/이번 달 결제 합계/);
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
};

it('R-04 다음 달로 1회 이동', async () => {
  await renderCalendar();
  await measure('R-04', () =>
    act(() => {
      const pan = createGestureController(getByGestureTestId('calendar-swipe'));
      pan.begin();
      pan.activate({ translationX: -80 });
      pan.end({ translationX: -80 });
      jest.advanceTimersByTime(1000);
    }),
  );
});

it('R-05 다른 날짜 1개 선택', async () => {
  const user = await renderCalendar();
  await measure('R-05', () => user.press(screen.getByRole('button', { name: '20' })));
});
