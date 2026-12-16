import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';

import { TabBar, type TabBarMenu } from '@/components/common/TabBar';
import { useRequireLogin } from '@/hooks/useRequireLogin';
import { useIsLoggedIn } from '@/hooks/useSession';

// name = 탭 라우트 파일명. 홈은 '/' 유지를 위해 index
const TAB_ROUTES = [
  { menu: 'home', name: 'index', href: '/' },
  { menu: 'calendar', name: 'calendar', href: '/calendar' },
  { menu: 'manage', name: 'manage', href: '/manage' },
  { menu: 'mypage', name: 'mypage', href: '/mypage' },
] as const satisfies { menu: TabBarMenu; name: string; href: string }[];

export default function TabsLayout() {
  const loggedIn = useIsLoggedIn();
  const requireLogin = useRequireLogin();
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, emitter }) => (
        // 화면 위에 떠 있는 탭바 (좌우 20, 하단 Safe Area + 4)
        <View
          pointerEvents="box-none"
          className="pb-safe absolute inset-x-0 bottom-0 items-center px-screen-x"
        >
          <TabBar
            selected={TAB_ROUTES[state.index].menu}
            onSelect={(menu) => {
              // 마이페이지는 계정 정보·설정이라 게스트면 탭을 바꾸지 않고 로그인 요청 (로그인하면 마이페이지로)
              if (menu === 'mypage' && !loggedIn) return requireLogin('/mypage', 'mypage');
              const index = TAB_ROUTES.findIndex((tab) => tab.menu === menu);
              // 현재 탭을 다시 누르면 화면의 useScrollToTop이 이 이벤트로 맨 위로 스크롤
              emitter.emit({
                type: 'tabPress',
                target: state.routes[index].key,
                canPreventDefault: true,
              });
              router.navigate(TAB_ROUTES[index].href);
            }}
            className="mb-s4"
          />
        </View>
      )}
    >
      {TAB_ROUTES.map(({ name }) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
