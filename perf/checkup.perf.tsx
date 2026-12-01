import AsyncStorage from '@react-native-async-storage/async-storage';
import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { useCheckupDraft } from '@/hooks/useCheckupDraft';
import { createQueryWrapper, mockApi } from '@/lib/testing';
import { CheckupScreen } from '@/screens/checkup/CheckupScreen';

import { measure } from './measure';

const q = (type: string, label: string, texts: string[]) => ({
  type,
  label,
  hint: null,
  options: texts.map((text, i) => ({ score: i + 1, text })).reverse(),
});
const NETFLIX = {
  id: 'netflix',
  serviceName: '넷플릭스',
  category: 'VIDEO_OTT',
  amount: 13500,
  nextBillingDate: '2026-11-17',
  questions: [
    q('USAGE', '얼마나 자주 이용했나요?', ['안 봤어요', '1~2편', '3~5편', '6~10편', '11편 이상']),
    q('SATISFACTION', '가치 있었나요?', ['1', '2', '3', '4', '5']),
    q('PLAN', '계속 이용할 계획이 있나요?', ['1', '2', '3', '4', '5']),
  ],
  memoPlaceholder: '예: 시즌 3 공개돼서 이번 달은 유지할래요',
  memoChips: ['보고 싶은 작품이 있어요', '이번 달은 바빴어요', '비싸지면 해지할래요'],
};
const CYCLE = new Date(2026, 10, 17).toISOString();

beforeEach(async () => {
  jest.useFakeTimers();
  useCheckupDraft.getState().reset();
  await AsyncStorage.clear();
  mockApi({ 'GET /api/v1/subscriptions/netflix/checkups/form': NETFLIX });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const renderCheckup = async () => {
  await renderRouter(
    { checkup: () => <CheckupScreen id="netflix" />, 'checkup/[id]/result': () => null },
    { initialUrl: '/checkup', wrapper: createQueryWrapper() },
  );
  await screen.findByText('넷플릭스');
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
};

it('R-14 문항 선택지 1개 고르기', async () => {
  const user = await renderCheckup();
  await measure('R-14', () => user.press(screen.getByRole('radio', { name: '3~5편' })));
});

it('R-15 메모 5글자 입력', async () => {
  [3, 4, 2].forEach((score, step) =>
    useCheckupDraft.getState().setScore('netflix', CYCLE, step, score),
  );
  const user = await renderCheckup();
  await measure('R-15', () => user.type(screen.getByLabelText('메모'), '재밌어요!'));
});
