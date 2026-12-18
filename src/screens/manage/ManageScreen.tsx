import {
  type NativeStackNavigationProp,
  router,
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
  useScrollToTop,
} from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { ChevronDownIcon, MoreIcon, TrashIcon } from '@/assets/icons';
import { Button } from '@/components/common/Button';
import { FloatingButton } from '@/components/common/FloatingButton';
import { ListItem } from '@/components/common/ListItem';
import { Modal } from '@/components/common/Modal';
import { MoreMenu } from '@/components/common/MoreMenu';
import { QueryState } from '@/components/common/QueryState';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Text } from '@/components/common/Text';
import { TextButton } from '@/components/common/TextButton';
import { ToastOutlet } from '@/components/common/ToastProvider';
import { TopBar } from '@/components/common/TopBar';
import {
  ManageListSkeleton,
  ManageSkeleton,
  ManageSummarySkeleton,
} from '@/components/manage/ManageSkeleton';
import { serviceLogo } from '@/constants/services';
import { useDeleteSubscriptions } from '@/hooks/useDeleteSubscriptions';
import { useRequireLogin } from '@/hooks/useRequireLogin';
import { useRowSnap } from '@/hooks/useRowSnap';
import { type SubscriptionSort, useSubscriptions } from '@/hooks/useSubscriptions';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';
import { dDayLabel } from '@/utils/date';
import { formatWon } from '@/utils/formatPayment';

type Tab = 'ACTIVE' | 'ENDED';

const monthDay = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일`;

type ManageItem = NonNullable<ReturnType<typeof useSubscriptions>['data']>['subscriptions'][number];

interface ManageRowProps {
  item: ManageItem;
  tab: Tab;
  selecting: boolean;
  checked: boolean;
  onToggle: (id: string) => void;
}

// 목록 한 줄. .map 안 요소는 React Compiler가 메모하지 못해 memo로 바뀐 줄만 다시 그림
// (화면이 다시 그려질 때·한 줄을 체크할 때 나머지 줄은 그대로)
const ManageRow = memo(function ManageRow({
  item: s,
  tab,
  selecting,
  checked,
  onToggle,
}: ManageRowProps) {
  const cost = formatWon(tab === 'ACTIVE' ? s.amount : s.monthlyAmount);
  const subtitle =
    tab === 'ACTIVE'
      ? // 주기와 관계없이 다음 결제일 (연·주 결제에 '매월'이 틀려서). 주기는 구독 상세에서 확인
        `${monthDay(s.nextDate!)} · ${dDayLabel(s.dDay!)}`
      : `${monthDay(s.cancelledAt!)} 해지 · 총 지출 ${formatWon(s.totalSpent!)}`;
  return selecting ? (
    // 삭제 선택 중엔 행 어디를 눌러도 체크 (상세 이동 없음)
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={s.name}
      accessibilityState={{ checked }}
      onPress={() => onToggle(s.id)}
    >
      <ListItem
        title={s.name}
        subtitle={subtitle}
        showSubtitle
        logo={serviceLogo(s.logoUrl)}
        showLogo
        cost={cost}
        showCost
        showCheckBox
        checked={checked}
        onCheckedChange={() => onToggle(s.id)}
      />
    </Pressable>
  ) : (
    // 행 전체가 터치 영역 → 구독 상세 (상태에 따라 M-03 · M-05)
    <ListItem
      title={s.name}
      subtitle={subtitle}
      showSubtitle
      logo={serviceLogo(s.logoUrl)}
      showLogo
      cost={cost}
      showCost
      iconRightAction={{
        accessibilityLabel: `${s.name} 상세`,
        onPress: () => router.push(`/manage/detail/${s.id}`),
      }}
    />
  );
});

// M-01 등록된 구독 없음 · M-02 구독 중 탭(.1 더보기 · .2 삭제 선택 · .3 삭제 모달) · M-04 구독 종료 탭
export const ManageScreen = () => {
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);
  // 해지 완료 후(openCanceledDetail) ?tab=ACTIVE로 오면 구독 중 탭으로. 같은 값으로 다시 와도 바뀌게 받은 뒤 지움
  const { tab: tabParam } = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(tabParam ?? 'ACTIVE');
  const [sort, setSort] = useState<SubscriptionSort>();
  const [seenTabParam, setSeenTabParam] = useState(tabParam);
  if (tabParam !== seenTabParam) {
    setSeenTabParam(tabParam);
    if (tabParam) {
      setTab(tabParam);
      setSort(undefined);
    }
  }
  // 탭 화면이지만 setParams 타입만 빌려 씀 (RegisterDoneScreen과 같음)
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, { tab?: Tab }>>>();
  useEffect(() => {
    if (tabParam) navigation.setParams({ tab: undefined });
  }, [tabParam, navigation]);
  const [sortOpen, setSortOpen] = useState(false);
  // 정렬 메뉴가 열리면 화살표가 위로 돌아감 (SVG에 rotate 클래스를 주면 NativeWind가 렌더 에러를 내서 감싼 View를 회전)
  const chevronStyle = useAnimatedStyle(
    () => ({
      transform: [{ rotate: withTiming(sortOpen ? '180deg' : '0deg', { duration: 200 }) }],
    }),
    [sortOpen],
  );
  const { data, isError, refetch, isPlaceholderData } = useSubscriptions(tab, sort);
  // 게스트는 빈 상태라 구독 등록에서 로그인 요청
  const { requireLogin, loginSheet } = useRequireLogin();
  const deleteSubscriptions = useDeleteSubscriptions();
  const { show } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const isEmpty = data?.activeCount === 0 && data.endedCount === 0;
  // 탭을 막 바꿔 이전 탭 데이터(placeholder)면 금액·목록 자리는 스켈레톤
  const listLoading = isPlaceholderData;

  const stopSelecting = () => {
    setSelecting(false);
    setPicked([]);
  };
  // 하단 탭 이동·화면 이탈 시에도 선택 해제 후 선택 모드 종료 (설계서 M-02.2)
  useFocusEffect(
    useCallback(
      () => () => {
        setSelecting(false);
        setPicked([]);
      },
      [],
    ),
  );
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const deletePicked = () =>
    deleteSubscriptions.mutate(picked, {
      onSuccess: () => {
        show({ type: 'success', message: `구독 ${picked.length}개를 삭제했어요` });
        stopSelecting();
      },
      // TST-001 E-6
      onError: () => show({ type: 'error', message: '삭제하지 못했어요' }),
    });

  // 정렬 (M-02.4): 기본은 탭마다 결제일 순 · 해지일 순(서버 기본값), 금액 높은 순은 두 탭 모두
  const defaultSortLabel = tab === 'ACTIVE' ? '결제일 순' : '해지일 순';
  const sortLabel = sort ? '금액 높은 순' : defaultSortLabel;
  // 탭을 막 바꿔 이전 탭 데이터(placeholder)면 형식이 안 맞아 그리지 않음 (구독 중엔 해지일이 없음)
  // 캐시의 항목 객체를 그대로 넘겨야 화면이 다시 그려져도 줄(memo)은 건너뜀
  const items = isPlaceholderData ? [] : (data?.subscriptions ?? []);
  const snap = useRowSnap(items.length);

  return (
    <View className="pt-safe pb-safe flex-1 bg-bg-default">
      <TopBar
        title="구독 관리"
        showAction2={false}
        showAction1={!isEmpty}
        action1={{ icon: MoreIcon, accessibilityLabel: '더보기', onPress: () => setMenuOpen(true) }}
        // 삭제 선택 중엔 더보기 자리에 취소 (Figma M-02.2). 바깥 여백 4 + mr 8 + 버튼 안쪽 8 = 글자 끝이 화면 여백 20
        trailing={
          selecting ? (
            <TextButton
              label="취소"
              showChevron={false}
              destructive
              onPress={stopSelecting}
              className="mr-inset-xs"
            />
          ) : undefined
        }
      />
      <MoreMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        options={[{ label: '삭제', destructive: true, onSelect: () => setSelecting(true) }]}
      />
      {/* 정렬 줄 바로 아래 오른쪽 (Figma M-02.4: 안전 영역 아래 166, 화면 오른쪽 20) */}
      <MoreMenu
        visible={sortOpen}
        onClose={() => setSortOpen(false)}
        selected={sortLabel}
        size="sm"
        className="mr-s4 mt-[166px]"
        options={[
          { label: defaultSortLabel, onSelect: () => setSort(undefined) },
          { label: '금액 높은 순', onSelect: () => setSort('AMOUNT_DESC') },
        ]}
      />
      {!data ? (
        isError ? (
          <QueryState isError onRetry={refetch} />
        ) : (
          <ManageSkeleton />
        )
      ) : isEmpty ? (
        // 떠 있는 탭바(52 + 하단 4)를 빼고 남은 영역에서 세로 중앙
        <View className="flex-1 items-center justify-center gap-stack-md px-screen-x pb-[56px]">
          <View className="items-center gap-s2">
            <Text className="text-center text-text-primary text-head3-bold">
              관리 중인 구독이 없어요
            </Text>
            <Text className="text-center text-text-secondary text-body3-regular">
              {'스크린샷, Gmail, 직접 입력으로\n구독을 등록할 수 있어요'}
            </Text>
          </View>
          <Button
            size="sm"
            label="구독 등록하기"
            onPress={() => requireLogin('/register?from=list', 'register')}
          />
        </View>
      ) : (
        // 탭·금액 줄은 고정하고 목록만 스크롤
        <>
          <View className="gap-inset-lg px-screen-x pt-stack-md">
            <View className="w-[164px]">
              <SegmentedControl
                options={[
                  { value: 'ACTIVE', label: '구독 중', count: data.activeCount },
                  { value: 'ENDED', label: '구독 종료', count: data.endedCount },
                ]}
                selected={tab}
                onSelect={(next) => {
                  setTab(next);
                  // 탭마다 기본 정렬이 달라 바꾸면 기본으로
                  setSort(undefined);
                  stopSelecting();
                }}
              />
            </View>
            {/* 탭을 바꿔 새 목록이 오기 전엔 이전 탭 데이터라 금액·목록 대신 스켈레톤, 탭·개수는 둠 */}
            {listLoading ? (
              <ManageSummarySkeleton />
            ) : (
              // Figma M-02.2: 삭제 선택 중엔 삭제 버튼이 오른쪽 끝에서 6 안쪽 (체크박스 박스 오른쪽 끝 근처)
              <View
                className={cn(
                  'flex-row items-center justify-between pl-s2',
                  selecting && 'pr-[6px]',
                )}
              >
                {selecting ? (
                  <>
                    <Text className="text-text-primary text-body2-semibold">
                      {`${picked.length}개 선택`}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="선택한 구독 삭제"
                      disabled={picked.length === 0}
                      onPress={() => setConfirmOpen(true)}
                      className={cn(
                        'flex-row items-center gap-s2 py-inline-xs active:opacity-pressed',
                        picked.length === 0 && 'opacity-disabled',
                      )}
                    >
                      <Text className="text-text-error text-caption1-regular">삭제</Text>
                      <TrashIcon className="size-icon-xs text-icon-error" />
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Text className="text-text-primary text-body2-semibold">
                      {tab === 'ACTIVE'
                        ? `월 ${formatWon(data.monthlyTotal)}`
                        : `월 ${formatWon(data.monthlyTotal)} 절약`}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`정렬: ${sortLabel}`}
                      onPress={() => setSortOpen(true)}
                      className="flex-row items-center gap-s2 py-inline-xs active:opacity-pressed"
                    >
                      <Text className="text-text-secondary text-caption1-regular">{sortLabel}</Text>
                      <Animated.View style={chevronStyle}>
                        <ChevronDownIcon className="size-icon-xs text-icon-secondary" />
                      </Animated.View>
                    </Pressable>
                  </>
                )}
              </View>
            )}
          </View>
          {/* 캘린더와 같이 스크롤 영역을 떠 있는 탭바(52 + 아래 4) + 간격 12 위에서 끝내고, 아래 끝에 반쯤 걸린 행은 숨김
              맨 아래까지 내리면 마지막 행이 + 버튼(탭바 위 18 + 48) 위로 올라오게 여백 */}
          {listLoading ? (
            <ManageListSkeleton />
          ) : (
            <Animated.View
              onLayout={snap.onViewportLayout}
              className="mb-[68px] mt-stack-md flex-1"
              style={snap.hiddenStyle}
            >
              <ScrollView
                ref={scrollRef}
                bounces={false}
                showsVerticalScrollIndicator={false}
                contentContainerClassName="gap-stack-sm px-screen-x pb-[52px]"
                snapToOffsets={snap.snapOffsets}
              >
                {items.map((s, i) => (
                  <View key={s.id} onLayout={snap.onRowLayout(i)}>
                    <ManageRow
                      item={s}
                      tab={tab}
                      selecting={selecting}
                      checked={picked.includes(s.id)}
                      onToggle={toggle}
                    />
                  </View>
                ))}
              </ScrollView>
            </Animated.View>
          )}
        </>
      )}
      {/* 토스트는 탭바 위 12 (Figma M-02.2.1). + 버튼과 겹치면 토스트가 위 */}
      <ToastOutlet placement="aboveTabBar" />
      {loginSheet}
      {/* 탭바 위 18에 + 버튼. 구독이 없거나 삭제 선택 중이면 숨김 (설계서 M-02.2) */}
      <View pointerEvents="box-none" className="pb-safe absolute inset-x-0 bottom-0">
        <View pointerEvents="box-none" className="mb-[74px] items-end px-screen-x">
          {isEmpty || selecting ? (
            <View className="size-s48" />
          ) : (
            <FloatingButton
              accessibilityLabel="구독 추가"
              onPress={() => requireLogin('/register?from=list', 'register')}
            />
          )}
        </View>
      </View>
      <Modal
        visible={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        buttons="both"
        title={`구독 ${picked.length}개를 삭제할까요?`}
        description="삭제하면 모든 정보가 사라져요."
        cancelLabel="취소"
        confirmLabel="삭제하기"
        onConfirm={deletePicked}
      />
    </View>
  );
};
