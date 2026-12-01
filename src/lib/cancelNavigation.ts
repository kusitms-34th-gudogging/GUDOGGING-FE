import { router } from 'expo-router';

// 해지 완료 후 히스토리를 '구독 관리(구독 중 탭) → 구독 상세(M-05)'로 다시 쌓음
// 어디서 해지를 시작했든(점검·알림·상세) 상세에서 뒤로 가면 구독 관리 첫 화면, 점검·해지 화면은 남지 않음
export const openCanceledDetail = (id: string) => {
  router.dismissTo('/');
  router.navigate('/manage?tab=ACTIVE');
  router.push(`/manage/detail/${id}`);
};
