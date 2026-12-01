import { userEvent } from '@testing-library/react-native';
import { Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { useContext } from 'react';
import { Pressable, Text } from 'react-native';

import { ToastContext, ToastProvider } from '@/components/common/ToastProvider';
import { createQueryWrapper } from '@/lib/testing';
import { ManageScreen } from '@/screens/manage/ManageScreen';

import { measure } from './measure';

// 구독 10개
const item = (i: number, ended: boolean) => ({
  subscriptionId: `${ended ? 'e' : 'a'}${i}`,
  serviceName: `구독 ${i}`,
  logoUrl: null,
  amount: 10000 + i,
  monthlyAmount: 10000 + i,
  billingCycleValue: 1,
  billingCycleUnit: 'MONTH',
  nextBillingDate: ended ? null : `2026-11-${String(13 + i).padStart(2, '0')}`,
  dDay: ended ? null : i + 1,
  canceledAt: ended ? '2026-10-10' : null,
  totalPaidAmount: ended ? 50000 : null,
});
const list = (ended: boolean) => ({
  count: 10,
  activeCount: 10,
  endedCount: 10,
  monthlyTotal: 100045,
  subscriptions: Array.from({ length: 10 }, (_, i) => item(i, ended)),
});

// 토스트만 띄우는 버튼 (다른 상태 변화가 섞이지 않게)
const ShowToast = () => {
  const toast = useContext(ToastContext);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => toast?.show({ type: 'success', message: '삭제했어요' })}
    >
      <Text>토스트 띄우기</Text>
    </Pressable>
  );
};
const ToastLayout = () => (
  <ToastProvider>
    <ShowToast />
    <Slot />
  </ToastProvider>
);

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 10, 12));
  jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(
      async (input) =>
        new Response(
          JSON.stringify({ code: 200, data: list(String(input).includes('status=ENDED')) }),
        ),
    );
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const renderManage = async () => {
  await renderRouter(
    { _layout: ToastLayout, index: () => <ManageScreen /> },
    { initialUrl: '/', wrapper: createQueryWrapper() },
  );
  await screen.findByText('구독 0');
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
};

it('R-07 구독 중 → 구독 종료 탭 전환', async () => {
  const user = await renderManage();
  await measure('R-07', () => user.press(screen.getByRole('tab', { name: '구독 종료 10' })));
});

it('R-08 정렬 드롭다운 열기 → 정렬 변경', async () => {
  const user = await renderManage();
  await measure('R-08 열기', () => user.press(screen.getByRole('button', { name: /^정렬:/ })));
  await measure('R-08 변경', () =>
    user.press(screen.getByRole('menuitem', { name: '금액 높은 순' })),
  );
});

it('R-09 선택 모드에서 항목 1개 체크', async () => {
  const user = await renderManage();
  await user.press(screen.getByRole('button', { name: '더보기' }));
  await user.press(screen.getByRole('menuitem', { name: '삭제' }));
  await measure('R-09', () => user.press(screen.getByText('구독 3')));
});

it('R-16 토스트 1회 표시', async () => {
  await renderManage();
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await measure('R-16', () => user.press(screen.getByRole('button', { name: '토스트 띄우기' })));
});
