import { focusManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { Text } from '@/components/common/Text';
import { useAppStateFocus } from '@/hooks/useAppStateFocus';

// 앱 상태 변경을 직접 보냄 (테스트엔 실제 앱 전환이 없음)
let listeners: ((state: AppStateStatus) => void)[] = [];
const changeAppState = (state: AppStateStatus) =>
  act(() => listeners.forEach((listener) => listener(state)));

// 앱 루트처럼 훅을 부르고, 쿼리 결과(불러온 횟수)를 보여 줌
const Probe = ({ queryFn }: { queryFn: () => Promise<number> }) => {
  useAppStateFocus();
  const { data } = useQuery({ queryKey: ['probe'], queryFn });
  return <Text>{data === undefined ? '' : `${data}번째 응답`}</Text>;
};

beforeEach(() => {
  jest.useFakeTimers();
  listeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.push(listener);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  // focusManager는 앱 전체에 하나라 다음 테스트로 상태가 넘어가지 않게 기본값으로
  focusManager.setFocused(undefined);
});

it('앱이 백그라운드에 갔다가 돌아오면 오래된 쿼리를 다시 불러온다', async () => {
  let calls = 0;
  const queryFn = jest.fn(async () => ++calls);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <Probe queryFn={queryFn} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('1번째 응답')).toBeOnTheScreen();

  await changeAppState('background');
  await changeAppState('active');

  expect(await screen.findByText('2번째 응답')).toBeOnTheScreen();
  expect(queryFn).toHaveBeenCalledTimes(2);
});
