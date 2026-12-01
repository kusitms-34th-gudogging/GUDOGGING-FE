import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, userEvent, within } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Pressable } from 'react-native';

import { Text } from '@/components/common/Text';
import { useRegisterDraft } from '@/hooks/useRegisterDraft';
import { createQueryWrapper, TEST_FOUND, TEST_SERVICES } from '@/lib/testing';
import { RegisterSelectedServiceScreen } from '@/screens/register/RegisterSelectedServiceScreen';
import { RegisterServiceSelectScreen } from '@/screens/register/RegisterServiceSelectScreen';

// 검색어별 서버 응답 (검색·순위는 서버가 함). 검색어가 없으면 전체
let searchResults: Record<string, string[]> = {};
const mockServices = () =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const keyword = new URL(String(input)).searchParams.get('keyword');
    const ids = keyword ? (searchResults[keyword] ?? []) : null;
    const services = ids
      ? ids.map((id) => TEST_SERVICES.find((s) => s.serviceId === id)!)
      : TEST_SERVICES;
    return new Response(JSON.stringify({ code: 200, data: { services } }));
  });

const Start = () => (
  <Pressable accessibilityRole="button" onPress={() => router.push('/register/select')}>
    <Text>직접 등록하기</Text>
  </Pressable>
);

const renderSelect = async ({ more = false } = {}) => {
  await renderRouter(
    {
      'register/_layout': () => <Stack />,
      'register/index': Start,
      'register/select': () => <RegisterServiceSelectScreen more={more} />,
    },
    { initialUrl: '/register', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(screen.getByRole('button', { name: '직접 등록하기' }));
  await screen.findByRole('checkbox', { name: 'Netflix' });
  return user;
};

beforeEach(async () => {
  jest.useFakeTimers();
  useRegisterDraft.getState().reset();
  await AsyncStorage.clear();
  searchResults = {};
  mockServices();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('RegisterServiceSelectScreen 뒤로 가기', () => {
  // 이탈 팝업은 구독 정보 입력(A-03)에서만 (기획 답변)
  it('서비스를 고른 뒤 뒤로 가도 팝업 없이 나가고 고른 값은 남는다', async () => {
    const user = await renderSelect();
    await user.press(screen.getByRole('checkbox', { name: 'Netflix' }));

    await user.press(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(screen).toHavePathname('/register');
    expect(screen.queryByText('등록을 그만할까요?')).not.toBeOnTheScreen();
    expect(useRegisterDraft.getState().selectedIds).toEqual(['netflix']);
  });

  // 뒤로 가기는 취소라 선택 완료 없이 고른 건 버림 (QA)
  it('불러온 구독 확인에서 더 고르러 온 경우엔 팝업 없이 돌아가고 고른 건 반영하지 않는다', async () => {
    const user = await renderSelect({ more: true });
    await user.press(screen.getByRole('checkbox', { name: 'Spotify' }));

    await user.press(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(screen).toHavePathname('/register');
    expect(useRegisterDraft.getState().selectedIds).toEqual([]);
  });
});

it('온보딩에서 들어왔으면 뒤로 가기에 구독 추가(A-01)가 아니라 첫 등록 화면으로 돌아가고 고른 값은 남는다', async () => {
  const Onboarding = () => (
    <Pressable accessibilityRole="button" onPress={() => router.push('/register/failed')}>
      <Text>첫 등록</Text>
    </Pressable>
  );
  const Failed = () => (
    <Pressable accessibilityRole="button" onPress={() => router.push('/register/select')}>
      <Text>직접 등록하기</Text>
    </Pressable>
  );
  await renderRouter(
    {
      'onboarding/add-subscription': Onboarding,
      'register/_layout': () => <Stack />,
      'register/index': Start,
      'register/failed': Failed,
      'register/select': () => <RegisterServiceSelectScreen />,
    },
    { initialUrl: '/onboarding/add-subscription', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(screen.getByRole('button', { name: '첫 등록' }));
  await user.press(screen.getByRole('button', { name: '직접 등록하기' }));
  await user.press(await screen.findByRole('checkbox', { name: 'Netflix' }));

  await user.press(screen.getByRole('button', { name: '뒤로 가기' }));

  expect(screen).toHavePathname('/onboarding/add-subscription');
  expect(useRegisterDraft.getState().selectedIds).toEqual(['netflix']);
});

it('불러온 구독 확인에서 추가 선택으로 들어왔으면 뒤로 가기에 그 화면으로 돌아간다', async () => {
  const Found = () => (
    <Pressable accessibilityRole="button" onPress={() => router.push('/register/select')}>
      <Text>구독 추가하기</Text>
    </Pressable>
  );
  await renderRouter(
    {
      'register/_layout': () => <Stack />,
      'register/index': Start,
      'register/found': Found,
      'register/select': () => <RegisterServiceSelectScreen more />,
    },
    { initialUrl: '/register/found', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(screen.getByRole('button', { name: '구독 추가하기' }));
  await screen.findByRole('checkbox', { name: 'Netflix' });

  await user.press(screen.getByRole('button', { name: '뒤로 가기' }));

  expect(screen).toHavePathname('/register/found');
});

// QA KAN-80: 선택한 구독(A-04)에서 구독 추가하기 후 뒤로 가면 구독 추가(A-01)로 가던 버그
describe('선택한 구독에서 구독 추가하기로 들어오면', () => {
  const routes = {
    'register/_layout': () => <Stack />,
    'register/index': Start,
    'register/selected': () => <RegisterSelectedServiceScreen />,
    'register/select': () => <RegisterServiceSelectScreen />,
  };
  const renderAdding = async () => {
    useRegisterDraft.getState().setSelectedIds(['spotify']);
    await renderRouter(routes, { initialUrl: '/register/selected', wrapper: createQueryWrapper() });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.press(await screen.findByRole('button', { name: '구독 추가하기' }));
    await screen.findByRole('checkbox', { name: 'Netflix' });
    return user;
  };

  // 고른 걸 선택 완료 없이 뒤로 가면 취소 (QA)
  it('고르고 선택 완료 없이 뒤로 가면 그 화면으로 돌아가고 목록은 그대로다', async () => {
    const user = await renderAdding();
    await user.press(screen.getByRole('checkbox', { name: 'Netflix' }));

    await user.press(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(screen).toHavePathname('/register/selected');
    expect(useRegisterDraft.getState().selectedIds).toEqual(['spotify']);
  });

  it('더 고르고 선택 완료하면 그 화면으로 돌아가 기존 목록에 합친다', async () => {
    const user = await renderAdding();

    await user.press(screen.getByRole('checkbox', { name: 'Netflix' }));
    await user.press(screen.getByRole('button', { name: '2개 선택 완료' }));

    expect(screen).toHavePathname('/register/selected');
    expect(useRegisterDraft.getState().selectedIds).toEqual(['spotify', 'netflix']);
    // 원래 화면으로 돌아왔으면 그 아래엔 서비스 선택이 없음 (새로 쌓으면 뒤로 가기에 다시 나옴)
    await act(async () => router.back());
    expect(screen).not.toHavePathname('/register/select');
  });

  // 추가 선택 중 바뀐 목록 때문에 아래 깔린 처음 서비스 선택도 다시 그려짐. 그때 값으로 판단하면 선택 완료가 첫 화면으로 감
  it('돌아온 뒤 처음 서비스 선택으로 가서 선택 완료하면 선택한 구독으로 간다', async () => {
    await renderRouter(routes, { initialUrl: '/register', wrapper: createQueryWrapper() });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.press(screen.getByRole('button', { name: '직접 등록하기' }));
    await user.press(await screen.findByRole('checkbox', { name: 'Spotify' }));
    await user.press(screen.getByRole('button', { name: '1개 선택 완료' }));
    await user.press(await screen.findByRole('button', { name: '구독 추가하기' }));
    await user.press(await screen.findByRole('checkbox', { name: 'Netflix' }));
    await user.press(screen.getByRole('button', { name: '2개 선택 완료' }));
    await user.press(await screen.findByRole('button', { name: '뒤로 가기' }));

    await user.press(await screen.findByRole('button', { name: '2개 선택 완료' }));

    expect(screen).toHavePathname('/register/selected');
  });
});

it('불러온 구독 확인에서 추가로 고르면 결제 정보 입력 없이 그 화면으로 돌아가고 새로 고른 것만 체크해 둔다', async () => {
  useRegisterDraft.getState().setSelectedIds(['spotify']);
  useRegisterDraft.getState().setFoundChecked(['found-youtube']);
  const Found = () => (
    <Pressable accessibilityRole="button" onPress={() => router.push('/register/select')}>
      <Text>구독 추가하기</Text>
    </Pressable>
  );
  await renderRouter(
    {
      'register/_layout': () => <Stack />,
      'register/found': Found,
      'register/select': () => <RegisterServiceSelectScreen more />,
      'register/selected': () => null,
    },
    { initialUrl: '/register/found', wrapper: createQueryWrapper() },
  );
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(screen.getByRole('button', { name: '구독 추가하기' }));
  await screen.findByRole('checkbox', { name: 'Netflix' });

  await user.press(screen.getByRole('checkbox', { name: '티빙' }));
  await user.press(screen.getByRole('button', { name: '2개 선택 완료' }));

  expect(screen).toHavePathname('/register/found');
  expect(useRegisterDraft.getState().foundChecked).toEqual(['found-youtube', 'tving']);
});

it('선택한 서비스 칩은 고른 순서대로 나열한다', async () => {
  const user = await renderSelect();

  await user.press(screen.getByRole('checkbox', { name: 'Spotify' }));
  await user.press(screen.getByRole('checkbox', { name: 'Netflix' }));

  const chips = screen.getAllByRole('button', { name: /^(Spotify|Netflix)$/ });
  expect(chips.map((c) => (within(c).queryByText('Spotify') ? 'Spotify' : 'Netflix'))).toEqual([
    'Spotify',
    'Netflix',
  ]);
});

it('검색 결과에 없는 서비스를 골라 뒀어도 칩은 그대로 보인다', async () => {
  searchResults = { 티: ['tving'] };
  const user = await renderSelect();
  await user.press(screen.getByRole('checkbox', { name: 'Netflix' }));

  await user.type(screen.getByPlaceholderText('검색'), '티');

  await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Netflix' })).toBeNull());
  expect(screen.getByRole('button', { name: 'Netflix' })).toBeOnTheScreen();
});

// 입력이 멈춘 뒤에만 검색 (디바운스). 글자마다 요청하지 않음
it('연달아 입력하는 동안엔 검색하지 않고, 멈추면 마지막 검색어로 한 번만 검색한다', async () => {
  searchResults = { netfl: ['netflix'] };
  const user = await renderSelect();

  await user.type(screen.getByPlaceholderText('검색'), 'netfl');

  expect(await screen.findByText('검색 결과')).toBeOnTheScreen();
  const keywords = jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([input]) => new URL(String(input)).searchParams.get('keyword'))
    .filter((keyword) => keyword !== null);
  expect(keywords).toEqual(['netfl']);
});

// 전체 목록은 처음에 받아 둬서 기다릴 이유가 없음
it('검색어를 다 지우면 기다리지 않고 바로 전체 목록을 보여 준다', async () => {
  searchResults = { 티: ['tving'] };
  const user = await renderSelect();
  const input = screen.getByPlaceholderText('검색');
  await user.type(input, '티');
  expect(await screen.findByText('검색 결과')).toBeOnTheScreen();
  await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Netflix' })).toBeNull());

  await user.clear(input);

  expect(screen.getByText('전체')).toBeOnTheScreen();
  expect(screen.getByRole('checkbox', { name: 'Netflix' })).toBeOnTheScreen();
});

it('검색어를 서버에 보내고, 서버가 준 순서대로 보여 준다', async () => {
  searchResults = { 티: ['tving', 'chatgpt', 'spotify'] };
  const user = await renderSelect();

  await user.type(screen.getByPlaceholderText('검색'), '티');

  expect(await screen.findByText('검색 결과')).toBeOnTheScreen();
  await waitFor(() =>
    expect(screen.getAllByRole('checkbox').map((c) => c.props.accessibilityLabel)).toEqual([
      '티빙',
      'ChatGPT',
      'Spotify',
    ]),
  );
});

it('체크박스가 아니라 행(서비스 이름)을 눌러도 체크하고, 다시 누르면 풀린다', async () => {
  const user = await renderSelect();

  await user.press(screen.getByText('Spotify'));
  expect(screen.getByRole('checkbox', { name: 'Spotify' })).toBeChecked();

  // 고르면 위에 같은 이름의 칩이 생겨서 행의 카테고리를 누름
  await user.press(screen.getByText('음악'));
  expect(useRegisterDraft.getState().selectedIds).toEqual([]);
});

it('구독 추가하기로 왔으면 이미 불러온 서비스는 체크된 채로 풀리지 않는다', async () => {
  useRegisterDraft.getState().setFound('SCREENSHOT', TEST_FOUND);
  const user = await renderSelect({ more: true });
  const netflix = screen.getByRole('checkbox', { name: 'Netflix' });

  expect(netflix).toBeChecked();
  expect(netflix).toBeDisabled();
  await user.press(netflix);
  // 행을 눌러도 잠긴 서비스는 그대로
  await user.press(screen.getByText('Netflix'));

  expect(screen.getByRole('checkbox', { name: 'Netflix' })).toBeChecked();
  expect(useRegisterDraft.getState().selectedIds).toEqual([]);
});

it('불러온 구독의 이름을 바꿨으면 그 서비스는 잠기지 않아 새로 고를 수 있다', async () => {
  useRegisterDraft.getState().setFound('SCREENSHOT', TEST_FOUND);
  useRegisterDraft.getState().setPayment('found-netflix', {
    name: '넷플 가족',
    category: '영상·OTT',
    amount: 13500,
    cycle: 1,
    unit: '개월',
    nextDate: new Date(2026, 10, 20),
    paidAt: 'web',
  });
  const user = await renderSelect({ more: true });
  const netflix = screen.getByRole('checkbox', { name: 'Netflix' });

  expect(netflix).not.toBeChecked();
  expect(netflix).toBeEnabled();
  await user.press(netflix);

  expect(netflix).toBeChecked();
});

it('보이면 머문 화면을 서비스 선택(A-02)으로 기록하고, 화면 효과가 정리 함수 말고 다른 값을 돌려주지 않는다', async () => {
  const consoleError = jest.spyOn(console, 'error');
  await renderSelect();

  expect(useRegisterDraft.getState().lastStep).toBe('SELECT_SERVICES');
  // effect가 Promise를 돌려주면 React가 console.error로 알림
  expect(consoleError.mock.calls.flat().join(' ')).not.toContain('must not return anything');
});
