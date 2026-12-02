import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import type { ActiveSubscriptionDetail } from '@/constants/manage';
import { apiError, createQueryWrapper, mockApi } from '@/lib/testing';
import { SubscriptionDetailScreen } from '@/screens/manage/SubscriptionDetailScreen';

const netflix: ActiveSubscriptionDetail = {
  status: 'active',
  id: 'netflix',
  name: 'Netflix',
  amount: 13500,
  cycle: 1,
  unit: '개월',
  nextDate: new Date(2026, 9, 17),
  category: '영상·OTT',
  paidAt: 'appstore',
  startedAt: new Date(2026, 6, 17),
  yearlyAmount: 162000,
  steady: false,
};

const renderDetail = async (
  confirmCancel = false,
  routes: Record<string, unknown> = {},
  subscription = netflix,
) => {
  mockApi(routes);
  await renderRouter(
    {
      index: () => (
        <SubscriptionDetailScreen subscription={subscription} confirmCancel={confirmCancel} />
      ),
      'checkup/[id]/index': () => null,
      'checkup/[id]/result': () => null,
      'checkup/[id]/cancel': () => null,
      'register/input': () => null,
      manage: () => null,
      'manage/detail/[id]': () => null,
    },
    { initialUrl: '/', wrapper: createQueryWrapper() },
  );
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
};

const bodyOf = (method: string) => {
  const call = jest.mocked(globalThis.fetch).mock.calls.find(([, init]) => init?.method === method);
  return call && { url: String(call[0]), body: call[1]?.body };
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('SubscriptionDetailScreen', () => {
  it('월 구독료를 연으로 환산해 보여 준다', async () => {
    await renderDetail();

    expect(screen.getByText('연 환산 162,000원')).toBeOnTheScreen();
  });

  it('더보기 → 편집은 이 구독의 정보 수정 화면으로 간다', async () => {
    const user = await renderDetail();

    await user.press(screen.getByRole('button', { name: '더보기' }));
    await user.press(screen.getByRole('menuitem', { name: '편집' }));
    expect(screen).toHavePathname('/register/input');
    expect(screen).toHaveSearchParams({ edit: 'netflix' });
  });

  it('더보기 → 삭제는 확인 모달을 거쳐 이 구독을 삭제하고 이전 화면으로 돌아간다', async () => {
    const user = await renderDetail(false, { 'DELETE /api/v1/subscriptions': { deletedCount: 1 } });
    await act(() => router.push('/register/input'));
    await act(() => router.back());

    await user.press(screen.getByRole('button', { name: '더보기' }));
    await user.press(screen.getByRole('menuitem', { name: '삭제' }));
    expect(screen.getByText('Netflix를 삭제할까요?')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: '삭제하기' }));

    await waitFor(() => expect(bodyOf('DELETE')?.body).toBe('{"subscriptionIds":["netflix"]}'));
  });

  it('삭제에 실패하면 상세에 남고 삭제 실패 토스트를 띄운다', async () => {
    const user = await renderDetail(false, { 'DELETE /api/v1/subscriptions': apiError(500) });

    await user.press(screen.getByRole('button', { name: '더보기' }));
    await user.press(screen.getByRole('menuitem', { name: '삭제' }));
    await user.press(screen.getByRole('button', { name: '삭제하기' }));

    expect(await screen.findByText('삭제하지 못했어요')).toBeOnTheScreen();
  });

  it('구독 점검은 점검 화면으로 간다', async () => {
    const user = await renderDetail();

    await user.press(screen.getByRole('button', { name: '구독 점검' }));
    expect(screen).toHavePathname('/checkup/netflix');
  });

  it('이번 주기에 점검했으면 점검 결과 버튼으로 그 점검 결과 화면에 간다', async () => {
    const user = await renderDetail(false, {}, { ...netflix, cycleCheckupId: 'c1' });

    expect(screen.queryByRole('button', { name: '구독 점검' })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: '점검 결과' }));
    expect(screen).toHavePathname('/checkup/netflix/result');
    expect(screen).toHaveSearchParams({ id: 'netflix', checkupId: 'c1' });
  });

  it('해지하기는 해지 이유 화면으로 간다', async () => {
    const user = await renderDetail();

    await user.press(screen.getByRole('button', { name: '해지하기' }));
    expect(screen).toHavePathname('/checkup/netflix/cancel');
  });

  it('해지 확인 알림으로 들어오면 해지 완료 확인 모달을 띄우고, 취소하면 상세에 남는다', async () => {
    const user = await renderDetail(true);

    expect(screen.getByText(/해지했나요\?/)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: '취소' }));
    expect(screen.queryByText(/해지했나요\?/)).not.toBeOnTheScreen();
    expect(screen).toHavePathname('/');
  });

  it('해지 완료를 누르면 이 구독을 해지 완료 처리하고, 구독 관리 위 구독 상세로 간다', async () => {
    const user = await renderDetail(true, {
      'PATCH /api/v1/subscriptions/netflix/cancel': null,
    });

    await user.press(screen.getByRole('button', { name: '해지 완료' }));

    expect(bodyOf('PATCH')?.url).toBe('https://api.test/api/v1/subscriptions/netflix/cancel');
    await waitFor(() => expect(screen).toHavePathname('/manage/detail/netflix'));
    await act(() => router.back());
    expect(screen).toHavePathname('/manage');
  });

  it('해지 완료 처리에 실패하면 저장 실패 토스트를 띄운다', async () => {
    const user = await renderDetail(true, {
      'PATCH /api/v1/subscriptions/netflix/cancel': apiError(500),
    });

    await user.press(screen.getByRole('button', { name: '해지 완료' }));

    expect(await screen.findByText('저장하지 못했어요')).toBeOnTheScreen();
  });

  it('꾸준히 쓰는 구독을 켜면 바로 켜지고 서버에 저장한다', async () => {
    const user = await renderDetail(false, {
      'PATCH /api/v1/subscriptions/netflix/steady': { subscriptionId: 'netflix', isSteady: true },
    });

    await user.press(screen.getByRole('switch', { name: '꾸준히 쓰는 구독' }));

    expect(screen.getByRole('switch', { name: '꾸준히 쓰는 구독' })).toBeChecked();
    expect(JSON.parse(String(bodyOf('PATCH')?.body))).toEqual({ isSteady: true });
  });

  it('꾸준히 쓰는 구독 저장에 실패하면 토글을 되돌린다', async () => {
    const user = await renderDetail(false, {
      'PATCH /api/v1/subscriptions/netflix/steady': apiError(500),
    });

    await user.press(screen.getByRole('switch', { name: '꾸준히 쓰는 구독' }));

    await waitFor(() =>
      expect(screen.getByRole('switch', { name: '꾸준히 쓰는 구독' })).not.toBeChecked(),
    );
  });

  it('그냥 들어오면 해지 완료 확인 모달이 없다', async () => {
    await renderDetail();

    expect(screen.queryByText(/해지했나요\?/)).not.toBeOnTheScreen();
  });
});
