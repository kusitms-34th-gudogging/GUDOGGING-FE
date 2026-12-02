import { router } from 'expo-router';
import { useEffect } from 'react';
import { Image, Linking, ScrollView, View } from 'react-native';

import { RecommendCard } from '@/components/checkup/RecommendCard';
import { UsageBreath } from '@/components/checkup/UsageBreath';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { ListItem } from '@/components/common/ListItem';
import { QueryState } from '@/components/common/QueryState';
import { Text } from '@/components/common/Text';
import { ToastOutlet } from '@/components/common/ToastProvider';
import { TopBar } from '@/components/common/TopBar';
import { serviceLogo } from '@/constants/services';
import { useCheckupResult } from '@/hooks/useCheckups';
import { useDecideCheckup } from '@/hooks/useDecideCheckup';
import { useToast } from '@/hooks/useToast';
import { recommendationOf, track } from '@/lib/analytics';
import { formatWon } from '@/utils/formatPayment';

interface CheckupResultScreenProps {
  checkupId: string;
}

// K-80 점검 결과
export const CheckupResultScreen = ({ checkupId }: CheckupResultScreenProps) => {
  const { data, isError, refetch } = useCheckupResult(checkupId);
  const decide = useDecideCheckup(checkupId);
  const { show } = useToast();
  const serviceName = data?.subscription.name;
  const category = data?.subscription.category;
  const score = data?.usage;
  // 결과를 받아 처음 그릴 때 한 번
  useEffect(() => {
    if (serviceName === undefined || category === undefined || score === undefined) return;
    track('check_result_view', {
      service_name: serviceName,
      category,
      score,
      recommendation: recommendationOf(score),
    });
  }, [serviceName, category, score]);

  if (!data) {
    return (
      <View className="pt-safe flex-1 bg-bg-default">
        <QueryState isError={isError} onRetry={refetch} />
        <ToastOutlet placement="bottom" />
      </View>
    );
  }

  // 활용도(%)·같은 카테고리 지출·더 싸게(번들 추천, 없으면 영역 숨김)는 서버가 계산
  const { subscription, title, reason, usage, spending, recommendations } = data;
  const { name } = subscription;
  const trackDecision = (decision: 'keep' | 'cancel') =>
    track('check_decision', {
      service_name: subscription.name,
      category: subscription.category,
      decision,
      recommendation: recommendationOf(usage),
    });

  return (
    <View className="pt-safe flex-1 bg-bg-default">
      <TopBar
        variant="detail"
        title="점검 결과"
        onBack={() => router.back()}
        showAction1={false}
        showAction2={false}
      />
      {/* 스크롤 내용이 아래 버튼에 바로 붙어 잘려 보이지 않게 버튼 위로 간격 */}
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        className="mb-s12 flex-1"
        contentContainerClassName="px-screen-x pb-section pt-stack-md"
      >
        <UsageBreath usage={usage} name={name}>
          <View className="flex-row items-center gap-inline-sm">
            <View className="size-logo-card overflow-hidden rounded-full">
              <Image source={serviceLogo(subscription.logoUrl)} className="size-full" />
            </View>
            <View className="flex-1">
              <Text className="text-text-primary text-body1-bold">{title}</Text>
              <Text className="text-text-primary text-caption1-regular">{reason}</Text>
            </View>
          </View>
        </UsageBreath>
        {/* shortcut: 블러 아래 유형명 + 안내 문구(본전 뽑는 중 등, 이용도·만족도 사분면 기준) 없음.
            점수 계산(백엔드 확인)이 정해지면 유형·보정 여부를 props로 받아 추가 */}

        <View className="mt-s40 gap-section">
          <View className="gap-stack-md">
            <View className="flex-row items-center gap-stack-xs">
              <Text className="px-s2 text-text-primary text-body1-semibold">
                {subscription.category ?? '기타'} 구독
              </Text>
              <Badge variant="tonal" label={`매달 ${formatWon(spending.total)} 지출`} />
            </View>
            <View className="gap-stack-xs">
              {spending.items.map((s) => {
                const { current } = s;
                return (
                  <ListItem
                    key={s.name}
                    title={current ? name : s.name}
                    subtitle="현재 점검 중"
                    showSubtitle={current}
                    cost={formatWon(s.monthly)}
                    showCost
                    logo={serviceLogo(s.logoUrl)}
                    showLogo
                  />
                );
              })}
            </View>
          </View>

          {recommendations.length > 0 && (
            <View className="gap-stack-md">
              <Text className="px-s2 text-text-primary text-body1-semibold">
                같은 {name}, 더 싸게
              </Text>
              {/* 화면 끝까지 스크롤되게 좌우 여백을 상쇄하고 안쪽에서 다시 줌 */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="-mx-screen-x"
                contentContainerClassName="gap-stack-sm px-screen-x"
              >
                {recommendations.map((r) => {
                  const { url } = r;
                  return (
                    <RecommendCard
                      key={r.id}
                      recommendation={r}
                      onPress={
                        url
                          ? () =>
                              Linking.openURL(url).catch(() =>
                                show({ type: 'error', message: '페이지를 열지 못했어요' }),
                              )
                          : undefined
                      }
                    />
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>
      </ScrollView>

      <ToastOutlet placement="aboveCta" />
      <View className="pb-safe px-screen-x">
        <View className="mb-[14px] flex-row gap-inline-sm">
          <Button
            variant="tonal"
            testID="checkup-result-cancel"
            label="해지하기"
            onPress={() => {
              trackDecision('cancel');
              router.push(`/checkup/${subscription.id}/cancel?checkupId=${checkupId}`);
            }}
            className="flex-1"
          />
          {/* 유지 결정을 저장하면 홈 사용 현황에서 빠짐. D-1 알림은 서버가 모든 구독에 보냄 (명세)
              shortcut: 저장 실패 안내는 디자인에 없어 화면에 남음, 디자인 나오면 안내 추가 */}
          <Button
            label="유지하기"
            disabled={decide.isPending}
            onPress={() => {
              trackDecision('keep');
              decide.mutate({ decision: 'KEEP' }, { onSuccess: () => router.dismissTo('/') });
            }}
            className="flex-1"
          />
        </View>
      </View>
    </View>
  );
};
