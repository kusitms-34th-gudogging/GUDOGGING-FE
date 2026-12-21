import { router } from 'expo-router';
import { useState } from 'react';

import { Modal } from '@/components/common/Modal';
import { useDeleteSubscriptions } from '@/hooks/useDeleteSubscriptions';
import { useToast } from '@/hooks/useToast';
import { fillName } from '@/utils/josa';

// 구독 삭제 확인(C-04) 모달. 구독 상세(M-03·M-05)와 캘린더 상세(C-03)가 같이 씀
// 삭제하면 이전 화면으로 돌아가 완료 토스트, 실패하면 이 화면에 실패 토스트
export const useDeleteConfirm = (id: string, name = '') => {
  const [open, setOpen] = useState(false);
  const deleteSubscriptions = useDeleteSubscriptions();
  const { show } = useToast();

  const modal = (
    <Modal
      visible={open}
      onClose={() => setOpen(false)}
      buttons="both"
      title={fillName('{name}을 삭제할까요?', name)}
      description="삭제하면 모든 정보가 사라져요."
      cancelLabel="취소"
      confirmLabel="삭제하기"
      onConfirm={() =>
        deleteSubscriptions.mutate([id], {
          onSuccess: () => {
            router.back();
            show(
              { type: 'success', message: fillName('{name}을 삭제했어요', name) },
              { nextScreen: true },
            );
          },
          onError: () => show({ type: 'error', message: '삭제하지 못했어요' }),
        })
      }
    />
  );

  return { modal, open: () => setOpen(true) };
};
