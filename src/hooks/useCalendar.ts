import { useQuery } from '@tanstack/react-query';

import type { CalendarDaySubscription } from '@/components/calendar/CalendarDay';
import { type PaidAt, serviceLogo } from '@/constants/services';
import { useIsLoggedIn } from '@/hooks/useSession';
import { request } from '@/lib/request';
import type { HomeSubscription } from '@/types/subscription';
import { type ApiCycleUnit, type ApiPaymentMethod, CYCLE_UNIT, PAID_AT_OF } from '@/utils/apiCodes';

interface CalendarResponse {
  currentMonthTotal: number;
  days: {
    date: string;
    totalAmount: number;
    payments: {
      subscriptionId: string;
      serviceName: string;
      logoUrl: string | null;
      amount: number;
      billingCycleValue: number;
      billingCycleUnit: ApiCycleUnit;
      paymentMethod: ApiPaymentMethod;
    }[];
  }[];
}

// 날짜 칸·목록 한 줄 (C-01·C-02)
export interface CalendarItem
  extends CalendarDaySubscription, Pick<HomeSubscription, 'amount' | 'cycle' | 'unit'> {
  paidAt: PaidAt;
}

export const calendarKeys = {
  all: ['calendar'] as const,
  month: (year: number, month: number) => [...calendarKeys.all, { year, month }] as const,
};

// 게스트(로그인 전)는 API 없이 결제 일정 없는 달로
const GUEST_MONTH: CalendarResponse = { currentMonthTotal: 0, days: [] };

// month는 1~12
export const useCalendar = (year: number, month: number) => {
  const loggedIn = useIsLoggedIn();
  return useQuery({
    queryKey: calendarKeys.month(year, month),
    // 달을 넘길 때 이전·현재·다음 달 키가 한 칸씩 밀려 이미 받은 달도 다시 요청함 → 5분 동안 재사용
    // 구독을 바꾸면 invalidateSubscriptionData가 무효화
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) =>
      request<CalendarResponse>(`/api/v1/calendar?year=${year}&month=${month}`, { signal }),
    enabled: loggedIn,
    placeholderData: loggedIn ? undefined : GUEST_MONTH,
    select: (data) => ({
      currentMonthTotal: data.currentMonthTotal,
      // 날짜(yyyy-MM-dd)별 결제
      byDate: new Map(
        data.days.map((d): [string, CalendarItem[]] => [
          d.date,
          d.payments.map((p) => ({
            id: p.subscriptionId,
            name: p.serviceName,
            // shortcut: 명세 캘린더 응답에 카테고리가 없어 기타, 서비스명 표시(display='name') 색은 카테고리 오면 반영
            category: 'etc',
            // 직접 입력한 구독은 로고가 없어 기본 이미지 (명세)
            logo: serviceLogo(p.logoUrl ?? undefined),
            amount: p.amount,
            cycle: p.billingCycleValue,
            unit: CYCLE_UNIT[p.billingCycleUnit],
            paidAt: PAID_AT_OF[p.paymentMethod],
          })),
        ]),
      ),
    }),
  });
};
