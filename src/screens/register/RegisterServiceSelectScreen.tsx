import { router, useNavigation } from 'expo-router';
import { memo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { CloseIcon } from '@/assets/icons';
import { Chip } from '@/components/common/Chip';
import { Cta } from '@/components/common/Cta';
import { ListItem } from '@/components/common/ListItem';
import { QueryState } from '@/components/common/QueryState';
import { SearchBar } from '@/components/common/SearchBar';
import { Text } from '@/components/common/Text';
import { ToastOutlet } from '@/components/common/ToastProvider';
import { TopBar } from '@/components/common/TopBar';
import { AddServiceRow } from '@/components/register/AddServiceRow';
import { FadeScrollView } from '@/components/register/FadeScrollView';
import { type Service, serviceLogo } from '@/constants/services';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { getFoundServiceIds, useRegisterDraft, useRegisterStep } from '@/hooks/useRegisterDraft';
import { useServices } from '@/hooks/useServices';

const SEARCH_DEBOUNCE_MS = 200;

interface ServiceRowProps {
  service: Service;
  checked: boolean;
  locked: boolean;
  onToggle: (id: string) => void;
}

// 서비스 한 줄. .map 안 요소는 React Compiler가 메모하지 못해 memo로 바뀐 줄만 다시 그림
// 행 어디를 눌러도 체크. 접근성 역할은 안쪽 체크박스가 맡아서 행은 터치 영역만 (두 번 읽히지 않게)
const ServiceRow = memo(function ServiceRow({
  service: s,
  checked,
  locked,
  onToggle,
}: ServiceRowProps) {
  return (
    <Pressable accessible={false} disabled={locked} onPress={() => onToggle(s.id)}>
      <ListItem
        title={s.name}
        subtitle={s.category}
        showSubtitle
        logo={serviceLogo(s.logoUrl)}
        showLogo
        showCheckBox
        checked={checked || locked}
        onCheckedChange={() => onToggle(s.id)}
        checkBoxTestID={`register-service-${s.id}`}
        checkBoxLocked={locked}
      />
    </Pressable>
  );
});

interface RegisterServiceSelectScreenProps {
  // 불러온 구독 확인(A-09)의 구독 추가하기로 왔는지
  more?: boolean;
}

export const RegisterServiceSelectScreen = ({ more }: RegisterServiceSelectScreenProps) => {
  useRegisterStep('SELECT_SERVICES');
  const navigation = useNavigation();
  const [query, setQuery] = useState('');
  const stored = useRegisterDraft((s) => s.selectedIds);
  const setSelectedIds = useRegisterDraft((s) => s.setSelectedIds);
  // 구독 추가하기로 와서 고른 값. 선택 완료 전까진 저장소에 안 씀
  const [picked, setPicked] = useState<string[]>();
  const selectedIds = picked ?? stored;
  // 이번에 새로 고른 것만 체크해서, 불러온 구독 확인에서 체크를 푼 구독이 다시 체크되지 않게
  const [initialIds] = useState(stored);
  // 분석으로 불러온 서비스는 체크된 채로 잠금. 해제는 불러온 구독 확인에서만 (기획 답변)
  const payments = useRegisterDraft((s) => s.payments);
  const found = useRegisterDraft((s) => s.found);
  const lockedIds = more ? getFoundServiceIds(found, payments) : [];
  // 선택한 구독(A-04)의 구독 추가하기로 왔으면 선택 완료·뒤로가기 모두 그 화면으로
  // 누른 순간의 스택으로 판단 (렌더 중 getState는 예전 값일 수 있음)
  const adding = () => !!navigation.getState()?.routes.some((r) => r.name === 'selected');

  // 구독 추가하기로 왔으면 선택 완료 때만 저장소에 반영. 뒤로가기·스와이프는 취소라 원래 목록 유지 (QA)
  // 처음 고를 땐 불러오기 팝업으로 이어서 등록할 수 있게 바로 저장소에 둠
  // 누른 순간의 선택 목록으로 계산 (렌더 때 값에 기대지 않아 선택이 바뀌어도 같은 함수 → 목록 줄 memo가 동작)
  const toggle = (id: string) => {
    const flip = (ids: string[]) => (ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id]);
    if (more || adding()) setPicked((p) => flip(p ?? useRegisterDraft.getState().selectedIds));
    else setSelectedIds(flip(useRegisterDraft.getState().selectedIds));
  };
  const keyword = query.trim();
  // 입력이 멈춘 뒤에만 검색 (글자마다 요청하지 않게). 목록·제목은 검색한 값 기준
  const debounced = useDebouncedValue(keyword, SEARCH_DEBOUNCE_MS);
  // 다 지우면 기다리지 않고 바로 전체 목록 (이미 받아 둔 데이터라 요청 없음)
  const searched = keyword ? debounced : '';
  // 전체 목록(칩 이름 찾기용)과 검색 결과. 검색·순서·지금 구독 중인 서비스 제외는 서버가 정함 (명세·백엔드 확인)
  const all = useServices();
  const search = useServices(searched);
  const results = search.data ?? [];
  // 칩은 선택한 순서대로
  const selected = selectedIds.flatMap((id) => (all.data ?? []).filter((s) => s.id === id));
  const count = selected.length;

  return (
    <View className="pt-safe flex-1 bg-bg-default">
      <TopBar
        variant="detail"
        title="직접 등록"
        onBack={() => {
          // 추가 선택은 불러온 구독 확인에서 들어오므로 그 화면으로만 돌아감
          if (more || adding()) return router.back();
          // 온보딩은 구독 추가(A-01) 없이 들어오므로 등록 스택을 닫고 첫 등록 화면(O-04·O-05)으로. A-01이 없어 불러오기 팝업도 안 뜸
          if (!navigation.getState()?.routes.some((r) => r.name === 'index'))
            return navigation.getParent()?.goBack();
          router.dismissTo('/register');
        }}
        showAction1={false}
        showAction2={false}
      />
      {/* 목록 영역은 CTA 위 56까지 채움 (Figma 목록 주석) */}
      <View className="flex-1 gap-inset-lg px-screen-x pb-[56px] pt-stack-md">
        <View className="gap-stack-lg">
          <SearchBar
            testID="register-search"
            value={query}
            onChangeText={setQuery}
            placeholder="검색"
          />
          <View className="gap-stack-sm">
            <Text className="px-s2 text-text-primary text-head4-bold">
              등록할 서비스를 모두 선택해 주세요.
            </Text>
            {count > 0 && (
              // 화면 끝까지 스크롤되게 좌우 여백을 상쇄하고 안쪽에서 다시 줌
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="-mx-screen-x"
                contentContainerClassName="gap-stack-sm px-screen-x"
              >
                {selected.map((s) => (
                  <Chip
                    key={s.id}
                    label={s.name}
                    icon={CloseIcon}
                    selected={false}
                    onSelect={() => toggle(s.id)}
                  />
                ))}
              </ScrollView>
            )}
          </View>
        </View>
        <View className="flex-1 gap-inline-xs">
          <Text className="text-text-primary text-body3-semibold">
            {searched ? '검색 결과' : '전체'}
          </Text>
          {!search.data && (
            <QueryState isError={search.isError} onRetry={() => void search.refetch()} />
          )}
          {/* 검색 키보드가 떠 있어도 목록·직접 입력하기가 한 번에 눌리게 (기본값은 첫 탭이 키보드만 내림) */}
          <FadeScrollView
            className="flex-1"
            contentContainerClassName="gap-stack-sm"
            keyboardShouldPersistTaps="handled"
          >
            {results.map((s) => (
              <ServiceRow
                key={s.id}
                service={s}
                checked={selectedIds.includes(s.id)}
                locked={lockedIds.includes(s.id)}
                onToggle={toggle}
              />
            ))}
            {!!keyword && (
              <AddServiceRow
                testID="register-custom"
                label="직접 입력하기"
                // 선택 완료 전 체크는 넘겨서 직접 입력을 저장할 때 같이 반영. 저장 안 하고 돌아오면 여기 체크 그대로
                onPress={() =>
                  router.push({
                    pathname: '/register/input',
                    params: {
                      ...(more && { more: '1' }),
                      ...(picked && { picked: picked.join(',') }),
                    },
                  })
                }
              />
            )}
          </FadeScrollView>
        </View>
      </View>
      <ToastOutlet placement="aboveCta" />
      <View className="pb-safe px-screen-x">
        <Cta
          testID="register-select-done"
          label={`${count}개 선택 완료`}
          disabled={count === 0}
          onPress={() => {
            setSelectedIds(selectedIds);
            if (adding()) return router.back();
            if (!more) return router.push('/register/selected');
            // 결제 정보 입력 없이 불러온 구독 확인으로 돌아가 확인 필요에 보임
            useRegisterDraft
              .getState()
              .addFoundChecked(selectedIds.filter((id) => !initialIds.includes(id)));
            router.back();
          }}
          className="mb-[14px]"
        />
      </View>
    </View>
  );
};
