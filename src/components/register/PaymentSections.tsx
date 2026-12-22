import { View } from 'react-native';

import { Text } from '@/components/common/Text';
import { AddServiceRow } from '@/components/register/AddServiceRow';
import { FadeScrollView } from '@/components/register/FadeScrollView';
import { PaymentListItem } from '@/components/register/PaymentListItem';
import type { PaymentInfo } from '@/constants/services';

interface PaymentSectionItem {
  id: string;
  name: string;
  logoUrl?: string;
}

interface PaymentSectionsProps<T extends PaymentSectionItem> {
  // 결제 정보가 없어 입력해야 하는 구독. 없으면 섹션과 구분선을 숨김
  needCheck: T[];
  // 결제 정보가 다 있어 체크해서 등록할 수 있는 구독
  ready: T[];
  paymentOf: (item: T) => PaymentInfo | undefined;
  needCheckSubtitle: string;
  isChecked: (id: string) => boolean;
  onToggle: (id: string, next: boolean) => void;
  onEdit: (id: string) => void;
  onAdd: () => void;
  // 있으면 항목마다 `${testIDPrefix}${id}`
  testIDPrefix?: string;
}

// 선택한 구독과 불러온 구독 확인이 같이 쓰는 확인 필요 / 등록 가능 목록
// 목록은 최대 402, 넘치면 내부 스크롤 + 하단 페이드. 구분선이 화면 끝까지 가게 스크롤 영역은 화면 폭, 좌우 여백은 내용에
export const PaymentSections = <T extends PaymentSectionItem>({
  needCheck,
  ready,
  paymentOf,
  needCheckSubtitle,
  isChecked,
  onToggle,
  onEdit,
  onAdd,
  testIDPrefix,
}: PaymentSectionsProps<T>) => (
  <FadeScrollView
    className="-mx-screen-x max-h-[402px] shrink"
    contentContainerClassName="gap-inset-lg px-screen-x"
  >
    {needCheck.length > 0 && (
      <>
        <View className="gap-stack-md">
          <Text className="px-s2 text-text-primary text-body3-semibold">
            확인 필요 <Text className="text-text-error text-body3-bold">{needCheck.length}</Text>
          </Text>
          <View className="gap-inline-sm">
            {needCheck.map((s) => (
              <PaymentListItem
                key={s.id}
                testID={testIDPrefix && `${testIDPrefix}${s.id}`}
                name={s.name}
                logoUrl={s.logoUrl}
                emptySubtitle={needCheckSubtitle}
                onEdit={() => onEdit(s.id)}
                showChevron
              />
            ))}
          </View>
        </View>
        {/* 구분선 0.5는 토큰 없음 (border 최소 1) */}
        <View className="-mx-screen-x h-[0.5px] bg-bg-muted" />
      </>
    )}
    <View className="gap-stack-md">
      <Text className="text-text-primary text-body3-semibold">
        등록 가능 <Text className="text-body3-bold">{ready.length}</Text>
      </Text>
      <View className="gap-stack-sm">
        {ready.map((s) => (
          <PaymentListItem
            key={s.id}
            testID={testIDPrefix && `${testIDPrefix}${s.id}`}
            name={s.name}
            logoUrl={s.logoUrl}
            payment={paymentOf(s)}
            emptySubtitle=""
            onEdit={() => onEdit(s.id)}
            showCheckBox
            checked={isChecked(s.id)}
            onCheckedChange={(next) => onToggle(s.id, next)}
          />
        ))}
        <AddServiceRow label="구독 추가하기" onPress={onAdd} />
      </View>
    </View>
  </FadeScrollView>
);
