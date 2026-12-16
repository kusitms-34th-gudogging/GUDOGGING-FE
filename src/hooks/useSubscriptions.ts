import {
  type PlaceholderDataFunction,
  type QueryClient,
  queryOptions,
  useQuery,
} from '@tanstack/react-query';

import { CHECKUP_CATEGORIES, toCheckupCategory } from '@/constants/checkup';
import type { SubscriptionDetail } from '@/constants/manage';
import { calendarKeys } from '@/hooks/useCalendar';
import { CANCEL_REASON_CODES } from '@/hooks/useDecideCheckup';
import { homeKeys } from '@/hooks/useHome';
import { useIsLoggedIn } from '@/hooks/useSession';
import { request } from '@/lib/request';
import {
  type ApiCategory,
  type ApiCycleUnit,
  type ApiPaymentMethod,
  type ApiStage,
  CATEGORY_LABEL,
  CYCLE_UNIT,
  formatStage,
  PAID_AT_OF,
} from '@/utils/apiCodes';
import { formatDate, parseDate } from '@/utils/date';
import type { HomeSubscription } from '@/utils/homeSummary';

type CancelReasonCode = (typeof CANCEL_REASON_CODES)[number];

export type SubscriptionStatus = 'ACTIVE' | 'ENDED';
// 없으면 서버 기본(구독 중 결제일 순 · 구독 종료 해지일 순), 금액 높은 순은 두 탭 모두 (명세)
export type SubscriptionSort = 'AMOUNT_DESC';

interface SubscriptionListResponse {
  count: number;
  activeCount: number;
  endedCount: number;
  monthlyTotal: number;
  subscriptions: {
    subscriptionId: string;
    serviceName: string;
    logoUrl: string | null;
    amount: number;
    // 월 환산 금액 (구독 종료 탭 우측 금액)
    monthlyAmount: number;
    billingCycleValue: number;
    billingCycleUnit: ApiCycleUnit;
    // 구독 종료면 null
    nextBillingDate: string | null;
    dDay: number | null;
    canceledAt: string | null;
    totalPaidAmount: number | null;
  }[];
}

interface CheckupAnswers {
  usageAnswer: string;
  satisfactionAnswer: string;
  planAnswer: string;
}

interface SubscriptionDetailResponse {
  subscriptionId: string;
  status: SubscriptionStatus;
  serviceName: string;
  logoUrl: string | null;
  category: ApiCategory;
  amount: number;
  billingCycleValue: number;
  billingCycleUnit: ApiCycleUnit;
  // 구독 종료면 null
  nextBillingDate: string | null;
  startedAt: string;
  paymentMethod: ApiPaymentMethod;
  isSteady: boolean;
  yearlyAmount: number;
  canceledAt: string | null;
  totalPaidAmount: number;
  // 이번 결제 주기에 점검했는지 (구독 종료는 false)
  checkedThisCycle: boolean;
  latestCheckup:
    | (CheckupAnswers & {
        checkupId: string;
        checkedAt: string;
        stage: ApiStage;
        score: number;
        memo: string | null;
        decision: 'KEEP' | 'CANCEL' | null;
        cancelReasons: (CancelReasonCode | 'CUSTOM')[];
        cancelReasonText: string | null;
      })
    | null;
  pastCheckupAverage:
    | (CheckupAnswers & { periodFrom: string; periodTo: string; stage: ApiStage; score: number })
    | null;
}

export const subscriptionKeys = {
  all: ['subscriptions'] as const,
  list: (status: SubscriptionStatus, sort?: SubscriptionSort) =>
    [...subscriptionKeys.all, 'list', { status, sort }] as const,
  detail: (id: string) => [...subscriptionKeys.all, 'detail', id] as const,
  detailAt: (id: string, baseDate: string) =>
    [...subscriptionKeys.detail(id), { baseDate }] as const,
};

// 구독을 바꾸면 목록·상세·홈 요약·캘린더가 모두 달라짐
export const invalidateSubscriptionData = (client: QueryClient) =>
  Promise.all([
    client.invalidateQueries({ queryKey: subscriptionKeys.all }),
    client.invalidateQueries({ queryKey: homeKeys.all }),
    client.invalidateQueries({ queryKey: calendarKeys.all }),
  ]);

// 게스트(로그인 전)는 API 없이 등록된 구독 없음(M-01 빈 상태)으로
const GUEST_LIST: SubscriptionListResponse = {
  count: 0,
  activeCount: 0,
  endedCount: 0,
  monthlyTotal: 0,
  subscriptions: [],
};

const guestList: PlaceholderDataFunction<SubscriptionListResponse> = () => GUEST_LIST;
const keepList: PlaceholderDataFunction<SubscriptionListResponse> = (previous) => previous;

export const useSubscriptions = (status: SubscriptionStatus, sort?: SubscriptionSort) => {
  const loggedIn = useIsLoggedIn();
  return useQuery({
    queryKey: subscriptionKeys.list(status, sort),
    // 앱 안에서 구독을 바꾸면 invalidateSubscriptionData가 무효화. 그 외엔 5분 동안 다시 들어와도 재요청 안 함
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) =>
      request<SubscriptionListResponse>(
        `/api/v1/subscriptions?status=${status}${sort ? `&sort=${sort}` : ''}`,
        { signal },
      ),
    // 탭을 바꿔 처음 부를 때 화면 전체가 로딩으로 바뀌지 않게 이전 탭 데이터를 유지 (화면은 isPlaceholderData면 목록을 숨김)
    // 게스트는 빈 목록 (isEmpty라 화면은 빈 상태를 그림). 렌더마다 새 함수면 select가 다시 돌아 무한 렌더 → 모듈 상수
    placeholderData: loggedIn ? keepList : guestList,
    enabled: loggedIn,
    select: (data) => ({
      ...data,
      subscriptions: data.subscriptions.map((s) => ({
        id: s.subscriptionId,
        name: s.serviceName,
        // null이면 기본 이미지 (명세)
        logoUrl: s.logoUrl ?? undefined,
        amount: s.amount,
        monthlyAmount: s.monthlyAmount,
        cycle: s.billingCycleValue,
        unit: CYCLE_UNIT[s.billingCycleUnit],
        nextDate: s.nextBillingDate ? parseDate(s.nextBillingDate) : undefined,
        dDay: s.dDay,
        cancelledAt: s.canceledAt ? parseDate(s.canceledAt) : undefined,
        totalSpent: s.totalPaidAmount,
      })),
    }),
  });
};

const monthOf = (date: string) => parseDate(date).getMonth() + 1;
// 예: 3월~6월 결과 (한 달이면 6월 결과)
const periodLabel = (from: string, to: string) =>
  monthOf(from) === monthOf(to)
    ? `${monthOf(to)}월 결과`
    : `${monthOf(from)}월~${monthOf(to)}월 결과`;

// 해지 이유 코드 → K-90에서 본 카테고리별 선택지 문구, 직접 입력(CUSTOM)은 입력한 문장. 한 줄에 하나씩 (명세: 문구는 앱에서 카테고리별로)
const cancelReasonLines = (
  codes: (CancelReasonCode | 'CUSTOM')[],
  text: string | null,
  category: string,
) => {
  const labels = CHECKUP_CATEGORIES[toCheckupCategory(category)].cancelReasons;
  const lines = [
    ...codes.flatMap((code) =>
      code === 'CUSTOM' ? [] : [labels[CANCEL_REASON_CODES.indexOf(code)]],
    ),
    ...(text ? [text] : []),
  ];
  return lines.length > 0 ? lines.join('\n') : undefined;
};

// 이번 결제 주기에 점검했으면 그 점검 id (결과 화면으로 감)
const cycleCheckupIdOf = (s: SubscriptionDetailResponse) =>
  s.checkedThisCycle ? s.latestCheckup?.checkupId : undefined;

const toDetail = (s: SubscriptionDetailResponse): SubscriptionDetail => {
  const base = {
    id: s.subscriptionId,
    name: s.serviceName,
    logoUrl: s.logoUrl ?? undefined,
    amount: s.amount,
    cycle: s.billingCycleValue,
    unit: CYCLE_UNIT[s.billingCycleUnit],
    nextDate: s.nextBillingDate ? parseDate(s.nextBillingDate) : undefined,
    category: CATEGORY_LABEL[s.category],
    paidAt: PAID_AT_OF[s.paymentMethod],
    startedAt: parseDate(s.startedAt),
    yearlyAmount: s.yearlyAmount,
  };
  const answers = (c: CheckupAnswers) => ({
    usage: c.usageAnswer,
    satisfaction: c.satisfactionAnswer,
    plan: c.planAnswer,
  });
  if (s.status === 'ENDED') {
    const c = s.latestCheckup;
    return {
      ...base,
      status: 'ended',
      cancelledAt: parseDate(s.canceledAt!),
      totalSpent: s.totalPaidAmount,
      lastCheckup: c
        ? {
            checkedAt: parseDate(c.checkedAt),
            result: formatStage(c.stage, c.score),
            ...answers(c),
            decision: c.decision ?? undefined,
            cancelReason: cancelReasonLines(c.cancelReasons, c.cancelReasonText, base.category),
          }
        : undefined,
    };
  }
  const avg = s.pastCheckupAverage;
  return {
    ...base,
    status: 'active',
    steady: s.isSteady,
    cycleCheckupId: cycleCheckupIdOf(s),
    lastCheckup: avg
      ? {
          period: periodLabel(avg.periodFrom, avg.periodTo),
          result: formatStage(avg.stage, avg.score),
          ...answers(avg),
        }
      : undefined,
  };
};

// id가 없으면 부르지 않음 (재등록이 아닌 구독 정보 입력)
const subscriptionDetailQuery = (id: string) =>
  queryOptions({
    queryKey: subscriptionKeys.detail(id),
    // 앱 안에서 구독을 바꾸면 invalidateSubscriptionData가 무효화. 그 외엔 5분 동안 다시 들어와도 재요청 안 함
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) =>
      request<SubscriptionDetailResponse>(`/api/v1/subscriptions/${id}`, { signal }),
  });

export const useSubscription = (id?: string) =>
  useQuery({ ...subscriptionDetailQuery(id ?? ''), enabled: !!id, select: toDetail });

// 알림 목록은 점검 정보가 없어 상세를 조회해 이번 주기 점검 id를 확인 (상세 화면과 캐시 공유)
export const fetchCycleCheckupId = (client: QueryClient, id: string) =>
  client.fetchQuery(subscriptionDetailQuery(id)).then(cycleCheckupIdOf);

// 캘린더 결제 일정 상세 (C-03): 고른 날짜 다음 결제일 + 최근 점검 1건과 메모
export interface CalendarPaymentDetail extends Pick<
  HomeSubscription,
  'id' | 'name' | 'amount' | 'cycle' | 'unit'
> {
  logoUrl?: string;
  yearlyAmount: number;
  categoryLabel: string;
  paidAt: SubscriptionDetail['paidAt'];
  startedAt: Date;
  // 구독 종료면 없음
  nextDate?: Date;
  // 선택한 날짜와 상관없이 이미 해지했는지
  canceled: boolean;
  lastCheckup?: {
    checkedAt: Date;
    result: string;
    usage: string;
    satisfaction: string;
    plan: string;
    memo?: string;
  };
}

export const useCalendarPaymentDetail = (id: string, date: Date) => {
  const baseDate = formatDate(date);
  return useQuery({
    queryKey: subscriptionKeys.detailAt(id, baseDate),
    queryFn: ({ signal }) =>
      request<SubscriptionDetailResponse>(`/api/v1/subscriptions/${id}?baseDate=${baseDate}`, {
        signal,
      }),
    select: (s): CalendarPaymentDetail => {
      const c = s.latestCheckup;
      // 서버는 해지일 당일도 구독 중으로 주지만, 해지한 날을 눌렀을 때 구독 중으로 보이면 안 돼서 해지일부터 종료로 봄
      const endedOnDate = s.canceledAt !== null && s.canceledAt <= baseDate;
      return {
        id: s.subscriptionId,
        name: s.serviceName,
        logoUrl: s.logoUrl ?? undefined,
        yearlyAmount: s.yearlyAmount,
        amount: s.amount,
        cycle: s.billingCycleValue,
        unit: CYCLE_UNIT[s.billingCycleUnit],
        categoryLabel: CATEGORY_LABEL[s.category],
        paidAt: PAID_AT_OF[s.paymentMethod],
        startedAt: parseDate(s.startedAt),
        nextDate: s.nextBillingDate && !endedOnDate ? parseDate(s.nextBillingDate) : undefined,
        canceled: s.canceledAt !== null,
        lastCheckup: c
          ? {
              checkedAt: parseDate(c.checkedAt),
              result: formatStage(c.stage, c.score),
              usage: c.usageAnswer,
              satisfaction: c.satisfactionAnswer,
              plan: c.planAnswer,
              memo: c.memo ?? undefined,
            }
          : undefined,
      };
    },
  });
};
