import { authToken, type AuthTokens } from '@/lib/authToken';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
    readonly endpoint: string,
  ) {
    super(`API ${status} ${endpoint}`);
    this.name = 'ApiError';
  }
}

// 응답을 끝까지 못 받음 (네트워크 끊김, 화면을 떠나 취소)
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('네트워크 요청 실패', { cause });
    this.name = 'NetworkError';
  }
}

// 서버가 제한 시간 안에 응답하지 않음. iOS·expo/fetch에는 시간 제한이 없음
export class TimeoutError extends Error {
  constructor(readonly endpoint: string) {
    super(`응답 시간 초과 ${endpoint}`);
    this.name = 'TimeoutError';
  }
}

// 에러를 API별로 묶을 이름. 쿼리(검색어 등)는 빼고 id는 :id로 (예: PATCH /api/v1/subscriptions/:id/cancel)
const endpointOf = (method: string, path: string) =>
  `${method} ${path.replace(/\?.*/, '').replace(/\/(?!v\d+\/)[^/]*\d[^/]*/g, '/:id')}`;

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeout?: number;
}

const parseOrText = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const send = async (
  path: string,
  { body, headers, signal, timeout = 30_000, ...init }: RequestOptions,
  accessToken: string | null,
) => {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!baseUrl) throw new Error('EXPO_PUBLIC_API_URL이 없음 → .env.local 확인');
  const endpoint = endpointOf(init.method ?? 'GET', path);

  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    abort();
  }, timeout);

  // 파일 업로드(FormData)는 그대로 보내고 Content-Type은 fetch가 경계값까지 붙이게 둠
  const isForm = body instanceof FormData;
  let res: Response;
  let text: string;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    text = await res.text();
  } catch (error) {
    throw timedOut ? new TimeoutError(endpoint) : new NetworkError(error);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }

  // 서버가 죽으면 JSON이 아닌 에러 페이지가 옴 → 파싱 에러 대신 상태 코드로
  if (!res.ok) throw new ApiError(res.status, parseOrText(text), endpoint);
  // 서버 응답은 { code, message, data }, 훅에는 data만 넘김
  return (text ? (JSON.parse(text) as { data: unknown }) : undefined)?.data;
};

// 리프레시 토큰으로 새 토큰을 받아 저장. 없으면 null, 만료·재사용(명세 40102, HTTP 401)이면 토큰을 지우고 null
// 네트워크 끊김·5xx는 세션이 끝난 게 아니라 토큰을 남기고 그대로 던짐 (지우면 로그아웃돼 버림)
const reissue = async () => {
  const refreshToken = await authToken.getRefresh();
  if (!refreshToken) return null;
  try {
    const tokens = (await send(
      '/api/v1/auth/reissue',
      { method: 'POST', body: { refreshToken } },
      null,
    )) as AuthTokens;
    await authToken.save(tokens);
    return tokens.accessToken;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    await authToken.clear();
    return null;
  }
};

// 동시에 여러 요청이 401이어도 재발급은 한 번만 (재발급하면 리프레시 토큰도 바뀌어서 두 번째는 실패함)
let reissuing: Promise<string | null> | null = null;
const reissueOnce = () => {
  reissuing ??= reissue().finally(() => {
    reissuing = null;
  });
  return reissuing;
};

// 앱 실행 때 로그인 세션 확인 (S-01). 재발급되면 true, 리프레시 토큰이 없거나 만료면 false
export const restoreSession = async () => (await reissueOnce()) !== null;

// 저장한 액세스 토큰을 붙여 보내고, 401이면 토큰을 재발급해 한 번만 다시 보냄
// 재발급도 실패하면 401을 그대로 던짐 → queryClient가 게스트로 바꿈
export const request = async <T>(path: string, options: RequestOptions = {}) => {
  try {
    return (await send(path, options, await authToken.getAccess())) as T;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    const accessToken = await reissueOnce();
    if (!accessToken) throw error;
    return (await send(path, options, accessToken)) as T;
  }
};
