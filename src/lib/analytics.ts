import { getAnalytics, setUserId } from '@react-native-firebase/analytics';

import { request } from '@/lib/request';

// GA4 이벤트 (노션 "GA 세팅"). 이름·파라미터는 snake_case, 값 100자 이내
type RegisterMethod = 'manual' | 'screenshot' | 'gmail';
type Recommendation = 'keep' | 'cancel';
export type GuideType = 'app_store' | 'google_play' | 'web' | 'no_link';
// 구독 관련 이벤트 공통 파라미터
interface SubscriptionParams {
  service_name: string;
  category: string;
}

interface AnalyticsEvents {
  // 'onboarding': 게스트 모드(#124)로 온보딩 구독 등록 단계를 안 써서 현재 보내는 곳 없음. 삭제 확정 시 함께 제거
  reg_start: { method: RegisterMethod; entry_point: 'onboarding' | 'home' | 'list' };
  reg_import_result: {
    method: Exclude<RegisterMethod, 'manual'>;
    result: 'success' | 'empty' | 'fail';
    found_count: number;
  };
  reg_complete: { method: RegisterMethod; registered_count: number };
  // ponytail: amount(결제 예정 금액)는 푸시 payload·알림 목록 응답에 없어 뺌, 서버가 주면 추가
  push_open: { open_from: 'push' | 'inbox' };
  check_start: SubscriptionParams & { entry_point: CheckEntry };
  // 4(메모)는 answer 없음
  check_answer: SubscriptionParams & { step: number; answer?: number };
  check_result_view: SubscriptionParams & { score: number; recommendation: Recommendation };
  check_decision: SubscriptionParams & { decision: Recommendation; recommendation: Recommendation };
  cancel_guide_view: SubscriptionParams & { guide_type: GuideType };
  cancel_complete: SubscriptionParams & {
    // 해지 확인 알림에서 바로 온 경우(push)는 안내를 거치지 않아 없음
    guide_type?: GuideType;
    amount: number;
    cancel_from: 'guide' | 'push';
  };
  // GA 맞춤 측정기준은 문자열로 보는 게 편해서 'true'·'false'
  steady_toggle: SubscriptionParams & { enabled: 'true' | 'false' };
  // 로그인 전(게스트)으로 홈을 봄. 탭으로 돌아올 때마다
  guest_home_view: Record<string, never>;
  // 게스트가 계정이 필요한 행동을 눌러 로그인 화면으로 감
  login_prompt: { prompt_from: LoginPromptFrom };
}

// 로그인을 요청한 행동. 점검은 등록한 구독이 있어야 들어갈 수 있어 게스트에겐 없음
export type LoginPromptFrom = 'register' | 'notification' | 'mypage';

// 점검 진입 경로. 화면 이동 때 ?from=으로 넘김
export type CheckEntry = 'push' | 'home' | 'detail';

// 활용도 60% 이상이면 유지 추천 (노션 파라미터 설명)
export const recommendationOf = (score: number): Recommendation =>
  score >= 60 ? 'keep' : 'cancel';

// 수집 실패가 앱 동작을 막지 않게 오류는 버림
export const track = <K extends keyof AnalyticsEvents>(name: K, params: AnalyticsEvents[K]) => {
  // 모듈형 logEvent()는 네이티브 Promise를 버려서 거부를 못 잡음 → Promise를 돌려주는 인스턴스 메서드로
  // then 안에서 불러 입력 검증 예외(동기)도 같이 catch
  Promise.resolve()
    .then(() => getAnalytics().logEvent(name, params))
    .catch(() => {});
};

// 로그인 상태면 회원 ID를 user_id로 (이메일 등 개인정보는 넣지 않음). 로그아웃·탈퇴는 null
export const identifyUser = () => {
  request<{ userId: string }>('/api/v1/users/me')
    .then(({ userId }) => setUserId(getAnalytics(), userId))
    .catch(() => {});
};
export const clearAnalyticsUser = () => {
  setUserId(getAnalytics(), null).catch(() => {});
};
