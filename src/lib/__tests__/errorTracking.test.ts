import { beforeSend, posthog, reportError } from '@/lib/errorTracking';
import { ApiError, NetworkError, TimeoutError } from '@/lib/request';

jest.mock('expo-updates', () => ({ channel: 'staging' }));

type SentEvent = Parameters<typeof beforeSend>[0];
const event = (name: string, properties: Record<string, unknown>) =>
  ({ uuid: 'u', event: name, properties }) as unknown as SentEvent;

describe('reportError', () => {
  beforeEach(() => jest.mocked(posthog.captureException).mockClear());

  it('5xx는 API와 상태 코드를 붙이고 환경·API별로 묶어 보낸다', () => {
    const error = new ApiError(500, null, 'GET /api/v1/home');

    reportError(error);

    expect(posthog.captureException).toHaveBeenCalledWith(error, {
      api_endpoint: 'GET /api/v1/home',
      api_status: 500,
      $exception_fingerprint: 'staging API 500 GET /api/v1/home',
    });
  });

  it.each([
    ['401', new ApiError(401, null, 'GET /api/v1/home')],
    ['404', new ApiError(404, null, 'GET /api/v1/home')],
    ['네트워크 끊김', new NetworkError(new Error('offline'))],
  ])('%s은(는) 보내지 않는다', (_, error) => {
    reportError(error);

    expect(posthog.captureException).not.toHaveBeenCalled();
  });

  it('시간 초과도 API별로 묶어 보낸다', () => {
    const error = new TimeoutError('GET /api/v1/home');

    reportError(error);

    expect(posthog.captureException).toHaveBeenCalledWith(error, {
      api_endpoint: 'GET /api/v1/home',
      $exception_fingerprint: 'staging 응답 시간 초과 GET /api/v1/home',
    });
  });

  it('요청과 상관없는 코드 에러도 보낸다', () => {
    const error = new TypeError('undefined is not a function');

    reportError(error);

    expect(posthog.captureException).toHaveBeenCalledWith(error);
  });
});

describe('beforeSend', () => {
  it('에러가 아닌 이벤트는 버린다', () => {
    expect(beforeSend(event('$screen', {}))).toBeNull();
  });

  it('에러 메시지에서 이메일과 토큰을 지우고 환경을 붙인다', () => {
    const sent = beforeSend(
      event('$exception', {
        $exception_list: [
          { type: 'Error', value: 'user a.b@gmail.com Bearer abc123 eyJhbGci.eyJzdWIi.c2ln 실패' },
        ],
      }),
    );

    expect(sent?.properties).toMatchObject({
      environment: 'staging',
      $exception_list: [{ type: 'Error', value: 'user [삭제됨] [삭제됨] [삭제됨] 실패' }],
    });
  });
});
