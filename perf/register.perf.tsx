import AsyncStorage from '@react-native-async-storage/async-storage';
import { userEvent } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';

import { useRegisterDraft } from '@/hooks/useRegisterDraft';
import { createQueryWrapper, TEST_SERVICES } from '@/lib/testing';
import { RegisterServiceInputScreen } from '@/screens/register/RegisterServiceInputScreen';
import { RegisterServiceSelectScreen } from '@/screens/register/RegisterServiceSelectScreen';

import { measure } from './measure';

jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@gorhom/bottom-sheet/mock'));

// 검색어로 시작하는 서비스만 (영문 이름 기준)
const mockServices = () =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const keyword = new URL(String(input)).searchParams.get('keyword')?.toLowerCase();
    const services = keyword
      ? TEST_SERVICES.filter((s) => String(s.serviceName).toLowerCase().startsWith(keyword))
      : TEST_SERVICES;
    return new Response(JSON.stringify({ code: 200, data: { services } }));
  });

beforeEach(async () => {
  jest.useFakeTimers();
  useRegisterDraft.getState().reset();
  await AsyncStorage.clear();
  mockServices();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const renderSelect = async () => {
  await renderRouter(
    { index: () => <RegisterServiceSelectScreen /> },
    { initialUrl: '/', wrapper: createQueryWrapper() },
  );
  await screen.findByRole('checkbox', { name: 'Netflix' });
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
};

it('R-10 서비스 검색어 5글자 입력', async () => {
  const user = await renderSelect();
  await measure('R-10', () => user.type(screen.getByPlaceholderText('검색'), 'netfl'));
});

it('R-11 검색 결과에서 서비스 1개 선택', async () => {
  const user = await renderSelect();
  await measure('R-11', () => user.press(screen.getByRole('checkbox', { name: 'Netflix' })));
});

// 서비스를 고른 뒤 정보 입력으로 (앱과 같은 순서라야 선택한 서비스가 저장소에 있음)
it('R-12 정보 입력 폼에서 결제 금액 5글자 입력', async () => {
  jest.setSystemTime(new Date(2026, 10, 10));
  await renderRouter(
    {
      'register/_layout': () => <Stack />,
      'register/select': () => <RegisterServiceSelectScreen />,
      'register/input': () => <RegisterServiceInputScreen serviceId="netflix" />,
    },
    { initialUrl: '/register/select', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(await screen.findByRole('checkbox', { name: 'Netflix' }));
  await act(() => router.push('/register/input'));
  const amount = await screen.findByLabelText('결제 금액');
  await measure('R-12', () => user.type(amount, '13500'));
});
