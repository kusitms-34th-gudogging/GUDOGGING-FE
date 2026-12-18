import { useRef } from 'react';
import { View } from 'react-native';

import { BottomSheet } from '@/components/common/BottomSheet';
import { SocialLoginButton } from '@/components/common/SocialLoginButton';
import { Text } from '@/components/common/Text';
import { openPolicy } from '@/constants/policy';
import type { LoginProvider } from '@/types/auth';

interface LoginSheetProps {
  visible: boolean;
  title: string;
  description: string;
  onClose: () => void;
  /** 로그인 요청. 끝날 때까지 다시 누르는 건 무시 */
  onLogin: (provider: LoginProvider) => Promise<void>;
}

// 게스트가 계정이 필요한 행동을 누르면 뜨는 로그인 바텀시트 (useRequireLogin)
export const LoginSheet = ({ visible, title, description, onClose, onLogin }: LoginSheetProps) => {
  const locked = useRef(false);

  const handleLogin = async (provider: LoginProvider) => {
    if (locked.current) return;
    locked.current = true;
    try {
      await onLogin(provider);
    } finally {
      locked.current = false;
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} description={description}>
      <View className="items-center gap-stack-md pt-inset-xs">
        <SocialLoginButton
          provider="apple"
          testID="login-apple"
          onPress={() => handleLogin('apple')}
        />
        <SocialLoginButton provider="google" onPress={() => handleLogin('google')} />
        <Text
          accessibilityRole="link"
          onPress={openPolicy}
          className="px-inset-lg py-inset-md text-center text-text-tertiary underline text-caption2-regular"
        >
          이용약관 및 개인정보 처리방침
        </Text>
      </View>
    </BottomSheet>
  );
};
