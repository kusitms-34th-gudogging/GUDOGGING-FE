import { LoginCanceledError } from '@/hooks/useLogin';
import { useRegisterDraft } from '@/hooks/useRegisterDraft';
import { sessionKeys } from '@/hooks/useSession';
import { authToken } from '@/lib/authToken';
import { posthog } from '@/lib/errorTracking';
import { queryClient } from '@/lib/queryClient';
import { request } from '@/lib/request';
import { apiError, mockApi } from '@/lib/testing';

// networkMode always: 테스트 환경은 온라인 상태를 몰라 요청이 멈춤
// gcTime Infinity: 지워진 쿼리의 캐시 정리 타이머(5분)가 남아 Jest가 안 끝나는 것 방지
afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
});

it('앱 사용 중 토큰 재발급까지 실패(401)하면 게스트로 바뀌고 작성 중이던 등록 초안을 비운다', async () => {
  await authToken.save({ accessToken: 'expired', refreshToken: 'expired' });
  queryClient.setQueryData(sessionKeys.all, true);
  useRegisterDraft.setState({ selectedIds: ['netflix'] });
  mockApi({ 'GET /api/v1/home': apiError(401), 'POST /api/v1/auth/reissue': apiError(401) });

  await queryClient
    .fetchQuery({
      queryKey: ['home'],
      queryFn: () => request('/api/v1/home'),
      networkMode: 'always',
      gcTime: Infinity,
    })
    .catch(() => {});

  expect(queryClient.getQueryData(sessionKeys.all)).toBe(false);
  expect(useRegisterDraft.getState().selectedIds).toEqual([]);
});

it('401이 아닌 실패는 로그인 상태를 유지한다', async () => {
  queryClient.setQueryData(sessionKeys.all, true);
  mockApi({ 'GET /api/v1/home': apiError(500) });

  await queryClient
    .fetchQuery({
      queryKey: ['home'],
      queryFn: () => request('/api/v1/home'),
      networkMode: 'always',
      gcTime: Infinity,
      retry: false,
    })
    .catch(() => {});

  expect(queryClient.getQueryData(sessionKeys.all)).toBe(true);
  expect(posthog.captureException).toHaveBeenCalledTimes(1);
});

it('로그인 창을 닫은 건 에러로 보내지 않는다', async () => {
  jest.mocked(posthog.captureException).mockClear();
  const mutation = queryClient.getMutationCache().build(queryClient, {
    mutationFn: () => Promise.reject(new LoginCanceledError()),
    networkMode: 'always',
    gcTime: Infinity,
  });

  await mutation.execute(undefined).catch(() => {});

  expect(posthog.captureException).not.toHaveBeenCalled();
});
