import { useCallback, useState } from 'react';
import { Modal } from 'react-native';

import { NotificationSheet } from '@/components/register/NotificationSheet';
import { useRegisterPushToken } from '@/hooks/useRegisterPushToken';
import { useUpdateNotificationSettings } from '@/hooks/useUpdateNotificationSettings';
import {
  rememberNotificationPermission,
  requestNotificationPermission,
  shouldAskNotificationPermission,
  skipNotificationPermission,
} from '@/lib/notifications';

// 알림 안내 시트(O-03) → 알림 받기를 누르면 OS 권한 요청. 첫 구독 등록 뒤(등록 완료), 재설치한 기존 사용자(홈)
// 허용하면 토큰 등록 + 점검 알림 ON, 거부·다음에 설정하기면 OFF (재설치 전 ON이 남아 켜진 것처럼 보이는데 알림이 안 오는 상태 방지)
// ask()로 띄울지 확인, 시트는 화면이 notificationSheet를 그려야 보임. 홈의 떠 있는 탭바보다 위에 오게 Modal로 올림
export const useNotificationPrompt = () => {
  const registerPushToken = useRegisterPushToken().mutate;
  const saveSettings = useUpdateNotificationSettings().mutateAsync;
  const [open, setOpen] = useState(false);

  const ask = useCallback(() => {
    void shouldAskNotificationPermission().then(setOpen);
  }, []);

  const save = (on: boolean) =>
    saveSettings({ paymentReminderEnabled: on }).catch(() =>
      // ON 저장에 실패하면 권한을 반영 안 한 것으로 기록 → 홈에서 다시 ON 저장 시도
      on ? rememberNotificationPermission(false) : undefined,
    );

  const allow = async () => {
    const granted = (await requestNotificationPermission()) === 'granted';
    setOpen(false);
    if (granted) registerPushToken();
    void save(granted);
  };

  const later = () => {
    void skipNotificationPermission();
    setOpen(false);
    void save(false);
  };

  const notificationSheet = open && (
    <Modal transparent visible statusBarTranslucent animationType="none">
      <NotificationSheet onAllow={allow} onLater={later} />
    </Modal>
  );
  return { ask, notificationSheet };
};
