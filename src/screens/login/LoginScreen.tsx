import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { CloseIcon } from '@/assets/icons';
import { IconButton } from '@/components/common/IconButton';
import { SocialLoginButton } from '@/components/common/SocialLoginButton';
import { Text } from '@/components/common/Text';
import { ToastOutlet } from '@/components/common/ToastProvider';
import { TopBar } from '@/components/common/TopBar';
import { LOGIN_TRANSITION_SEC, LoginBackdrop } from '@/components/login/LoginBackdrop';
import { openPolicy } from '@/constants/policy';
import type { LoginProvider } from '@/types/auth';

interface LoginScreenProps {
  /** 로그인 요청. reject되면 L-01로 되돌림 */
  onLogin?: (provider: LoginProvider) => Promise<void>;
  /** 로그인 성공 후 화면이 사라지고 나면 (온보딩 등 다음 화면으로 이동) */
  onLoggedIn?: (provider: LoginProvider) => void;
  /** 로그인하지 않고 닫기 (게스트로 계속 둘러보기). 로그인 중에는 숨김 */
  onClose?: () => void;
}

const EXIT_SEC = 0.3;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const LoginScreen = ({ onLogin, onLoggedIn, onClose }: LoginScreenProps) => {
  const progress = useSharedValue(0);
  const exit = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const locked = useRef(false);
  const mounted = useRef(true);
  const [loading, setLoading] = useState(false);

  // 화면이 사라진 뒤에는 대기 중이던 로그인 완료(페이드·이동)를 무효화
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const idleTextStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, progress.value / 0.2),
  }));
  const loadingTextStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, (progress.value - 0.15) / 0.25)),
  }));

  // 동작 줄이기: 위치 이동 없이 색·문구만 0.2초 크로스페이드 (이동은 Backdrop에서 제외)
  const transitionMs = reduceMotion ? 200 : LOGIN_TRANSITION_SEC * 1000;
  const animateTo = (value: number) => {
    progress.value = withTiming(value, { duration: transitionMs, easing: Easing.linear });
  };
  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));

  const handleLogin = async (provider: LoginProvider) => {
    if (locked.current) return;
    locked.current = true;
    setLoading(true);
    AccessibilityInfo.announceForAccessibility('로그인하고 있어요');
    animateTo(LOGIN_TRANSITION_SEC);
    const startedAt = Date.now();

    try {
      await onLogin?.(provider);
      // 응답이 전환보다 빨라도 전환을 끝까지 보여 준 뒤 사라짐
      await sleep(Math.max(0, transitionMs - (Date.now() - startedAt)));
      if (!mounted.current) return;
      // 갈 곳이 없으면 사라지지 않고 L-02에 머문다 (빈 화면 방지)
      if (!onLoggedIn) return;
      const complete = () => mounted.current && onLoggedIn(provider);
      exit.value = withTiming(
        1,
        { duration: EXIT_SEC * 1000, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) scheduleOnRN(complete);
        },
      );
    } catch {
      if (!mounted.current) return;
      animateTo(0);
      setLoading(false);
      locked.current = false;
    }
  };

  return (
    <Animated.View
      className="flex-1 justify-end overflow-hidden bg-bg-default pb-home-indicator"
      style={rootStyle}
    >
      <LoginBackdrop progress={progress} />
      {/* shortcut: 닫기 버튼은 디자인 없음, 디자인 나오면 교체 */}
      {onClose && !loading && (
        <View className="pt-safe absolute inset-x-0 top-0">
          <TopBar
            variant="detail"
            title=""
            showBack={false}
            trailing={
              <IconButton
                size="md"
                icon={CloseIcon}
                accessibilityLabel="닫기"
                onPress={onClose}
                testID="login-close"
              />
            }
          />
        </View>
      )}

      <View className="px-screen-x">
        <Animated.View
          accessibilityElementsHidden={loading}
          importantForAccessibility={loading ? 'no-hide-descendants' : 'auto'}
          className="gap-gutter"
          style={idleTextStyle}
        >
          <Text className="text-text-primary text-head2-bold">
            {'구독 사이에\n나를 돌아보는 시간'}
          </Text>
          <Text className="text-text-primary text-body1-regular">
            {'매달 이어지는 구독 속에서,\n내가 얼마나 이용하고 만족했는지 살펴보세요.'}
          </Text>
        </Animated.View>
        <Animated.View
          accessibilityElementsHidden={!loading}
          importantForAccessibility={loading ? 'auto' : 'no-hide-descendants'}
          className="absolute inset-x-screen-x bottom-0 gap-gutter"
          style={loadingTextStyle}
        >
          <Text className="text-text-primary text-head2-bold">로그인하고 있어요</Text>
          <Text className="text-text-primary text-body1-regular">잠시만 기다려 주세요.</Text>
        </Animated.View>
      </View>

      <View className="gap-inline-sm px-screen-x pb-s16 pt-[43px]">
        {/* 로그인 실패 토스트는 버튼 위 8. 버튼 윗변(pt와 같은 높이)에 높이 0 기준점 */}
        <View pointerEvents="box-none" className="absolute inset-x-0 top-[43px]">
          <ToastOutlet className="bottom-0 pb-stack-sm" />
        </View>
        <View className="gap-stack-md">
          <SocialLoginButton
            provider="apple"
            testID="login-apple"
            onPress={() => handleLogin('apple')}
          />
          <SocialLoginButton provider="google" onPress={() => handleLogin('google')} />
        </View>
        <Text
          accessibilityRole="link"
          onPress={openPolicy}
          className="text-center text-text-tertiary text-caption2-regular"
        >
          이용약관 및 개인정보 처리방침
        </Text>
      </View>
    </Animated.View>
  );
};
