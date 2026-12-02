# Safe area (노치 · 하단 홈 인디케이터)

화면 최상위 레이아웃이나 화면 맨 아래 붙는 요소(하단 CTA·바텀시트·토스트)를 만들 때

- 여백은 NativeWind 내장 `pt-safe`·`pb-safe` 사용 (토큰 아님. `src/app/_layout.tsx`의 `SafeAreaProvider` 인셋 값). 여백용으로 `SafeAreaView`는 쓰지 않음
- `useSafeAreaInsets`는 인셋 값으로 계산이 필요할 때만 (예: `src/screens/onboarding/OnboardingScreen.tsx`가 남는 높이로 비주얼 크기 계산)
- 진입점(`_layout`)에 넣지 않고 화면마다 넣음. 배경(그라데이션 등)은 노치 뒤까지 칠하고 내용만 안전 영역 안에 두기 위해서
- 화면 최상위 `View`에 `pt-safe`. 화면 맨 아래 붙는 요소는 그 요소에 `pb-safe`
- 상태바·홈 인디케이터는 Figma에 그려져 있어도 그리지 않음. Figma 수치는 상태바(위 44)·하단 안전 영역(아래 34)을 뺀 영역 기준으로 옮김
- safe area에서 띄우는 거리는 감싸는 `View`에 `pb-safe`, 안쪽 요소에 `mb-*`. `-offset-*` 클래스는 쓰지 않음 (`pb-safe-offset-[14px]`가 시뮬레이터에서 약 14pt 더 띄워짐을 확인)
- `pb-safe`와 `pb-*`를 한 요소에 같이 쓰지 않음
- 하단 CTA는 하단 안전 영역 위 14px: `<View className="pb-safe px-screen-x"><Cta className="mb-[14px]" /></View>` (Figma CTA 컴포넌트 설명의 "home indicator 위 8px"는 무시)
