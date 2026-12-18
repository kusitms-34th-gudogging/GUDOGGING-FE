import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  CheckColorAsset,
  CheckMonoAsset,
  ImageColorAsset,
  ImageMonoAsset,
} from '@/assets/graphics';
import { Modal } from '@/components/common/Modal';
import { OptionCard } from '@/components/common/OptionCard';
import { ScreenTitle } from '@/components/common/ScreenTitle';
import { ToastOutlet } from '@/components/common/ToastProvider';
import { TopBar } from '@/components/common/TopBar';
import { useDeleteSubscriptionDraft } from '@/hooks/useDeleteSubscriptionDraft';
import { hasRegisterDraft, useRegisterDraft } from '@/hooks/useRegisterDraft';
import { fromDraft, useSubscriptionDraft } from '@/hooks/useSubscriptionDraft';
import { track } from '@/lib/analytics';

export type RegisterMethod = 'screenshot' | 'gmail' | 'manual';

const METHODS = [
  {
    method: 'screenshot',
    title: '스크린샷으로 등록',
    description: '구독 목록을 캡처해 한 번에 불러와요.',
    asset: ImageColorAsset,
    monoAsset: ImageMonoAsset,
  },
  // shortcut: Gmail 등록은 임시로 숨김 (Figma A-01 지메일 등록 없음), 다시 열 때 주석 해제
  // {
  //   method: 'gmail',
  //   title: 'Gmail에서 불러오기',
  //   description: '결제 메일에서 구독 정보를 찾아요.',
  //   asset: MailColorAsset,
  //   monoAsset: MailMonoAsset,
  // },
  {
    method: 'manual',
    title: '직접 등록하기',
    description: '서비스와 결제 정보를 직접 입력해요.',
    asset: CheckColorAsset,
    monoAsset: CheckMonoAsset,
  },
] as const;

const FIRST_SCREEN = {
  screenshot: '/register/screenshot',
  gmail: '/register/gmail',
  manual: '/register/select',
} as const satisfies Record<RegisterMethod, string>;

const hasDraft = () => hasRegisterDraft(useRegisterDraft.getState());

// 등록 중이던 화면으로 이어감. 스크린샷·Gmail은 분석 결과(A-09), 직접 등록은 머문 화면(lastStep)
// 정보 입력 중이었으면 입력하던 항목은 선택한 구독(A-04) 위에, 새 직접 입력은 서비스 선택(A-02) 위에 (명세)
const resume = () => {
  const { foundChecked, lastStep, editingId } = useRegisterDraft.getState();
  if (foundChecked) return router.push('/register/found');
  if (lastStep === 'SELECT_SERVICES') return router.push('/register/select');
  if (lastStep !== 'INPUT_SUBSCRIPTION') return router.push('/register/selected');
  router.push(editingId ? '/register/selected' : '/register/select');
  router.push({ pathname: '/register/input', params: editingId ? { id: editingId } : {} });
};

interface RegisterSubscriptionScreenProps {
  // 들어온 곳 (GA reg_start entry_point). 홈·구독 관리에서 ?from=으로 넘김
  from?: 'home' | 'list';
}

export const RegisterSubscriptionScreen = ({ from = 'home' }: RegisterSubscriptionScreenProps) => {
  const [selected, setSelected] = useState<RegisterMethod>();
  // 선택 표시는 누른 순간 반응용. 다음 화면에서 돌아오면 풀어 둠
  useFocusEffect(useCallback(() => setSelected(undefined), []));
  // 들어올 때 등록 중이던 구독이 있으면 불러오기 팝업(A-01s). 저장소를 다 읽은 뒤에 판단
  const [askResume, setAskResume] = useState(
    () => useRegisterDraft.persist.hasHydrated() && hasDraft(),
  );
  useEffect(() => useRegisterDraft.persist.onFinishHydration(() => setAskResume(hasDraft())), []);
  // 기기에 없어도 서버에 임시저장이 있으면 (다른 기기에서 등록하던 것) 불러오기 팝업
  const { data: serverDraft } = useSubscriptionDraft();
  const deleteDraft = useDeleteSubscriptionDraft();
  const [dismissed, setDismissed] = useState(false);
  const askServer =
    !!serverDraft && !dismissed && useRegisterDraft.persist.hasHydrated() && !hasDraft();

  return (
    <View className="pt-safe flex-1 bg-bg-default">
      <TopBar
        variant="detail"
        title="구독 추가"
        onBack={() => router.back()}
        showAction1={false}
        showAction2={false}
      />
      <View className="gap-section px-screen-x pt-stack-md">
        {/* A-01 head 프레임만 좌우 2, 높이 108(내용 106)이라 설명 아래 2 */}
        <View className="px-s2 pb-s2">
          <ScreenTitle
            title={'어떤 방법으로\n구독을 등록할까요?'}
            description="편한 방법을 선택해 주세요."
          />
        </View>
        <View className="gap-stack-md">
          {METHODS.map(({ method, ...card }) => (
            <OptionCard
              key={method}
              testID={`register-method-${method}`}
              {...card}
              selected={selected === method}
              onSelect={() => {
                setSelected(method);
                track('reg_start', { method, entry_point: from });
                router.push(FIRST_SCREEN[method]);
              }}
            />
          ))}
        </View>
      </View>
      <Modal
        visible={askResume || askServer}
        onClose={() => {
          setAskResume(false);
          setDismissed(true);
        }}
        buttons="both"
        title="등록 중이던 구독을 불러올까요?"
        cancelLabel="새로 등록하기"
        onCancel={() => {
          useRegisterDraft.getState().reset();
          deleteDraft.mutate();
        }}
        confirmLabel="불러오기"
        onConfirm={() => {
          // 기기에 없으면 서버 임시저장으로 채움
          if (!hasDraft() && serverDraft)
            useRegisterDraft.getState().restore(fromDraft(serverDraft));
          resume();
        }}
      />
      <ToastOutlet placement="bottom" />
    </View>
  );
};
