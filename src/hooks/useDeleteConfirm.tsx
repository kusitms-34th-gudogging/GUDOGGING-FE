import { useState } from 'react';

import { Modal } from '@/components/common/Modal';
import { useDeleteSubscriptions } from '@/hooks/useDeleteSubscriptions';
import { fillName } from '@/utils/josa';

interface DeleteCallbacks {
  onDeleted: () => void;
  onError: () => void;
}

// 구독 삭제 확인(C-04) 모달. 구독 상세(M-03·M-05)와 캘린더 상세(C-03)가 같이 씀
// 삭제 뒤 이동·토스트는 화면이 콜백으로 처리
export const useDeleteConfirm = (
  id: string,
  name: string | undefined,
  { onDeleted, onError }: DeleteCallbacks,
) => {
  const [open, setOpen] = useState(false);
  const deleteSubscriptions = useDeleteSubscriptions();

  const modal = (
    <Modal
      visible={open}
      onClose={() => setOpen(false)}
      buttons="both"
      title={fillName('{name}을 삭제할까요?', name ?? '')}
      description="삭제하면 모든 정보가 사라져요."
      cancelLabel="취소"
      confirmLabel="삭제하기"
      onConfirm={() => deleteSubscriptions.mutate([id], { onSuccess: onDeleted, onError })}
    />
  );

  return { modal, open: () => setOpen(true) };
};
