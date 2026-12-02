import { useQueryClient } from '@tanstack/react-query';
import { router, useNavigation } from 'expo-router';
import { useRef } from 'react';
import { ScrollView, View } from 'react-native';

import { BellColorAsset } from '@/assets/graphics';
import { QueryState } from '@/components/common/QueryState';
import { Text } from '@/components/common/Text';
import { ToastOutlet } from '@/components/common/ToastProvider';
import { TopBar } from '@/components/common/TopBar';
import { NotificationItem } from '@/components/home/NotificationItem';
import { NotificationSkeleton } from '@/components/home/NotificationSkeleton';
import type { AppNotification } from '@/constants/notification';
import { useNotifications } from '@/hooks/useNotifications';
import { useReadNotification } from '@/hooks/useReadNotification';
import { fetchCycleCheckupId } from '@/hooks/useSubscriptions';
import { track } from '@/lib/analytics';
import { formatReceivedAt, groupNotifications, notificationTarget } from '@/utils/notification';

// H-04 알림 목록 · H-05 알림 없음
export const HomeNotificationScreen = () => {
  const { data: notifications, isError, refetch } = useNotifications();
  const readNotification = useReadNotification();
  const queryClient = useQueryClient();
  const navigation = useNavigation();
  // 마지막으로 누른 점검 알림 번호. 응답 전에 다른 알림을 누르면 이전 조회는 이동하지 않음
  const lastTap = useRef(0);
  const { today, previous } = groupNotifications(notifications ?? [], new Date());
  const sections = [
    { title: '오늘', items: today, isToday: true },
    { title: '이전 알림', items: previous, isToday: false },
  ].filter((s) => s.items.length > 0);

  const open = (n: AppNotification) => {
    track('push_open', { open_from: 'inbox' });
    if (!n.read) readNotification.mutate(n.id);
    const target = notificationTarget(n.kind, n.subscriptionId);
    if (n.kind !== 'checkup') return router.push(target);
    const tap = ++lastTap.current;
    // 응답 전에 화면을 떠났거나 다시 눌렀으면 이동하지 않음
    const go = (href: typeof target) => {
      if (tap === lastTap.current && navigation.isFocused()) router.push(href);
    };
    // 이번 주기에 이미 점검했으면 결과 화면, 조회 실패하면 원래대로 점검 화면
    fetchCycleCheckupId(queryClient, n.subscriptionId).then(
      (checkupId) =>
        go(checkupId ? `/checkup/${n.subscriptionId}/result?checkupId=${checkupId}` : target),
      () => go(target),
    );
  };

  return (
    <View className="pt-safe flex-1 bg-bg-default">
      <TopBar
        variant="detail"
        title="알림"
        onBack={() => router.back()}
        showAction1={false}
        showAction2={false}
      />
      {!notifications ? (
        isError ? (
          <QueryState isError onRetry={refetch} />
        ) : (
          <NotificationSkeleton />
        )
      ) : sections.length === 0 ? (
        // H-05 알림 없음: Figma처럼 상단 바 아래가 아니라 화면 전체 기준 가운데. 뒤로가기 터치는 통과
        <View
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center gap-screen-x"
        >
          <BellColorAsset className="size-[104px]" />
          <Text className="text-center text-text-primary text-head3-bold">
            아직 받은 알림이 없어요
          </Text>
        </View>
      ) : (
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="pb-safe gap-screen-x pt-stack-md"
        >
          {sections.map((section) => (
            <View key={section.title} className="gap-inset-xs">
              <View className="px-screen-x">
                <Text
                  accessibilityRole="header"
                  className="pl-s2 text-text-primary text-body2-semibold"
                >
                  {section.title}
                </Text>
              </View>
              <View>
                {section.items.map((n) => (
                  <NotificationItem
                    key={n.id}
                    state={n.read ? (section.isToday ? 'read' : 'previous') : 'unread'}
                    title={n.title}
                    description={n.description}
                    time={formatReceivedAt(n.receivedAt, new Date())}
                    logo={n.logo}
                    onPress={() => open(n)}
                  />
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      {/* 알림에서 들어간 상세에서 삭제(S-2) 후 돌아오면 토스트. 하단 버튼이 없어 하단 안전 영역 위 68 (TST-001) */}
      <ToastOutlet placement="bottom" />
    </View>
  );
};
