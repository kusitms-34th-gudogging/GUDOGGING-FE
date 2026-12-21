import { useMutation, useQueryClient } from '@tanstack/react-query';

import { invalidateSubscriptionData } from '@/hooks/useSubscriptions';
import { request } from '@/lib/request';
import { type SubscriptionInput, toSubscriptionBody } from '@/utils/apiCodes';

// 구독 정보 수정 (M-03 더보기 > 편집). 구독 중만 수정 가능 (명세)
export const useUpdateSubscription = (id: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (p: SubscriptionInput) =>
      request(`/api/v1/subscriptions/${id}`, { method: 'PATCH', body: toSubscriptionBody(p) }),
    onSuccess: () => invalidateSubscriptionData(client),
  });
};
