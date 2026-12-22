import type { ReactNode } from 'react';
import { Image, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { ListItem } from '@/components/common/ListItem';
import { Text } from '@/components/common/Text';
import { serviceLogo } from '@/constants/services';

// 구독 상세(M-03 구독 중 · M-05 지난 구독)와 캘린더 상세(C-03)가 같이 쓰는 조각

interface ServiceHeaderProps {
  name: string;
  // 없으면 기본 이미지 (직접 입력한 구독)
  logoUrl?: string;
  status: string;
  category: string;
  // 구독 중은 tonal, 지난 구독은 mono
  badgeVariant: 'tonal' | 'mono';
}

export const ServiceHeader = ({
  name,
  logoUrl,
  status,
  category,
  badgeVariant,
}: ServiceHeaderProps) => (
  <View className="flex-row items-center gap-inline-xs">
    <View className="shrink flex-row items-center gap-inline-sm">
      <View className="size-logo-card overflow-hidden rounded-full">
        <Image source={serviceLogo(logoUrl)} className="size-full" />
      </View>
      <Text numberOfLines={1} className="shrink text-text-primary text-body2-semibold">
        {name}
      </Text>
    </View>
    <Badge variant={badgeVariant} label={status} />
    <Badge variant={badgeVariant} label={category} />
  </View>
);

// Figma 구분선 0.6 (토큰 없음, border 최소 1)
export const Divider = () => <View className="h-[0.6px] bg-border-subtle" />;

// 왼쪽 항목 이름 + 오른쪽 값 한 줄
export const InfoRow = ({ title, value }: { title: string; value: string }) => (
  <ListItem title={title} cost={value} showCost costColor="text-text-secondary" costFullWidth />
);

interface CheckupAnswerRowsProps {
  checkup: { result: string; usage: string; satisfaction: string; plan: string };
  // 답변 아래에 붙는 해지 이유·메모
  children?: ReactNode;
}

// 지난·마지막·최근 점검의 결과와 답변 4줄
export const CheckupAnswerRows = ({ checkup, children }: CheckupAnswerRowsProps) => (
  <View className="gap-s2">
    <InfoRow title="점검 결과" value={checkup.result} />
    <InfoRow title="이용도" value={checkup.usage} />
    <InfoRow title="만족도" value={checkup.satisfaction} />
    <InfoRow title="다음 달" value={checkup.plan} />
    {children}
  </View>
);
