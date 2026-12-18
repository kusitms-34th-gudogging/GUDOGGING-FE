import { router, useScrollToTop } from 'expo-router';
import { type ComponentType, Fragment, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';

import {
  AlertColorAsset,
  BellColorAsset,
  CheckColorAsset,
  CheckupColorAsset,
  ProfileColorAsset,
} from '@/assets/graphics';
import { ChevronRightIcon } from '@/assets/icons';
import { ListItem } from '@/components/common/ListItem';
import { Modal } from '@/components/common/Modal';
import { Text } from '@/components/common/Text';
import { ToastOutlet } from '@/components/common/ToastProvider';
import { TopBar } from '@/components/common/TopBar';
import { openPolicy } from '@/constants/policy';
import { useLogout } from '@/hooks/useLogout';
import { useMe } from '@/hooks/useMe';
import { useRequireLogin } from '@/hooks/useRequireLogin';
import { useIsLoggedIn } from '@/hooks/useSession';

// ListItem 왼쪽 아이콘 슬롯은 28, Figma는 그 안에 24 에셋을 가운데 둠
const assetSlot = (Asset: ComponentType<SvgProps>) =>
  function AssetSlot() {
    return (
      <View className="size-[28px] items-center justify-center">
        <Asset />
      </View>
    );
  };

interface MenuItem {
  title: string;
  icon: ComponentType<SvgProps>;
  onPress?: () => void;
  testID?: string;
}

// 로그아웃은 이 화면의 확인 팝업을 열어서 화면 안에서 만듦
const getSections = (openLogout: () => void): { title: string; items: MenuItem[] }[] => [
  {
    // shortcut: Gmail 연동은 임시로 숨김 (Figma E-01 지메일 연동x), 다시 열 때 행과 섹션 이름 '연동 및 알림' 되돌림
    title: '알림',
    items: [
      // {
      //   title: 'Gmail 연동',
      //   icon: assetSlot(MailColorAsset),
      //   onPress: () => router.push('/mypage/gmail'),
      // },
      {
        title: '알림 설정',
        icon: assetSlot(BellColorAsset),
        onPress: () => router.push('/mypage/notification'),
      },
    ],
  },
  {
    title: '약관 및 정책',
    items: [
      {
        title: '이용 약관 및 개인정보 처리방침',
        icon: assetSlot(CheckupColorAsset),
        onPress: openPolicy,
      },
    ],
  },
  {
    title: '계정 관리',
    items: [
      {
        title: '로그아웃',
        icon: assetSlot(CheckColorAsset),
        onPress: openLogout,
        testID: 'mypage-logout',
      },
      {
        title: '회원 탈퇴',
        icon: assetSlot(AlertColorAsset),
        onPress: () => router.push('/mypage/withdraw'),
        testID: 'mypage-withdraw',
      },
    ],
  },
];

// E-01.1 게스트: 회원가입하기만. 누르면 로그인 시트, 로그인하면 이 화면이 계정 메뉴로 바뀜
const GuestMypage = () => {
  const { requireLogin, loginSheet } = useRequireLogin();
  return (
    <View className="pt-safe flex-1 bg-bg-default">
      <TopBar title="마이페이지" showAction1={false} showAction2={false} />
      <Pressable
        testID="mypage-signup"
        accessibilityRole="button"
        onPress={() => requireLogin(undefined, 'mypage')}
        className="flex-row items-center justify-between px-screen-x py-inset-sm active:opacity-pressed"
      >
        <View className="flex-1 pl-inline-xs">
          <Text className="text-text-primary text-body1-semibold">회원가입하기</Text>
          <Text className="text-text-secondary text-caption1-regular">
            이미 계정이 있다면 로그인해 주세요.
          </Text>
        </View>
        <ChevronRightIcon className="size-icon-list text-icon-primary" />
      </Pressable>
      <ToastOutlet placement="aboveTabBar" />
      {loginSheet}
    </View>
  );
};

export const MypageScreen = () => (useIsLoggedIn() ? <AccountMypage /> : <GuestMypage />);

// 계정 정보를 못 불러와도 메뉴는 쓸 수 있게 계정 칸만 비워 둠
const AccountMypage = () => {
  const scrollRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(scrollRef);
  const { data: me } = useMe();
  const logoutMutation = useLogout();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const sections = getSections(() => setLogoutOpen(true));

  // 서버 세션을 끝내고 기기 토큰·계정 데이터 캐시를 비운 뒤 게스트 홈으로 (실패해도 기기에선 로그아웃)
  // 로그아웃되면 이 화면이 게스트 마이페이지로 바뀌어 사라짐 → mutate 콜백은 안 불릴 수 있어 Promise로 이동
  const logout = () =>
    void logoutMutation
      .mutateAsync()
      .catch(() => {})
      .finally(() => router.navigate('/'));

  return (
    <View className="pt-safe flex-1 bg-bg-default">
      <TopBar title="마이페이지" showAction1={false} showAction2={false} />
      <ScrollView
        ref={scrollRef}
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-inset-lg pb-[120px] pt-[12px]"
      >
        <View className="ml-screen-x w-[279px] flex-row items-center gap-inline-sm">
          <ProfileColorAsset className="size-logo-card" />
          <View className="flex-1">
            {me && <Text className="text-text-primary text-body1-semibold">{me.email}</Text>}
            <Text className="text-text-secondary text-caption1-regular">{me?.loginProvider}</Text>
          </View>
        </View>
        <View className="w-full gap-screen-x">
          {sections.map((section, index) => (
            <Fragment key={section.title}>
              {index > 0 && <View className="h-[0.6px] bg-border-subtle" />}
              <View className="gap-stack-sm px-screen-x">
                <Text className="px-[2px] text-text-primary text-body2-semibold">
                  {section.title}
                </Text>
                <View>
                  {section.items.map((item) => (
                    <ListItem
                      key={item.title}
                      title={item.title}
                      iconLeft={item.icon}
                      showIconLeft
                      iconRight={ChevronRightIcon}
                      showIconRight
                      iconRightAction={
                        item.onPress && {
                          accessibilityLabel: item.title,
                          onPress: item.onPress,
                          testID: item.testID,
                        }
                      }
                    />
                  ))}
                </View>
              </View>
            </Fragment>
          ))}
        </View>
      </ScrollView>
      <Modal
        visible={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        buttons="both"
        title="로그아웃 할까요?"
        description="다시 로그인해야 서비스를 이용할 수 있어요."
        cancelLabel="취소"
        confirmLabel="로그아웃 하기"
        confirmTestID="mypage-logout-confirm"
        onConfirm={logout}
      />
      <ToastOutlet placement="aboveTabBar" />
    </View>
  );
};
