import * as Updates from 'expo-updates';
import PostHog, { type PostHogOptions } from 'posthog-react-native';

import { ApiError, NetworkError, TimeoutError } from '@/lib/request';

// EAS 채널. 로컬 개발·E2E 빌드엔 채널이 없어(null, iOS Release는 빈 문자열) 아무것도 보내지 않음
const environment = Updates.channel;

type BeforeSend = Extract<PostHogOptions['before_send'], (...args: never[]) => unknown>;

const SENSITIVE = [
  /[\w.+-]+@[\w-]+(\.[\w-]+)+/g, // 이메일
  /Bearer\s+\S+/gi,
  /eyJ[\w-]+\.[\w-]+\.[\w-]*/g, // JWT
];
const redact = (text: string) => SENSITIVE.reduce((t, re) => t.replace(re, '[삭제됨]'), text);

// 에러 외 이벤트는 버리고, 에러 메시지에서 이메일·토큰을 지움. 네이티브 크래시는 여기를 거치지 않음 (PostHog 문서)
export const beforeSend: BeforeSend = (event) => {
  if (event.event !== '$exception') return null;
  const list = event.properties?.$exception_list as { value?: string }[] | undefined;
  return {
    ...event,
    properties: {
      ...event.properties,
      environment,
      ...(list && { $exception_list: list.map((e) => ({ ...e, value: redact(e.value ?? '') })) }),
    },
  };
};

// 프로젝트 토큰은 앱에 들어가는 공개 값 (소스맵 업로드용 개인 API 키와 다름). 에러 수집만 켬
export const posthog = new PostHog('phc_kzBPq2qFdfrnaZLFRqhCX863QPBCgHqHQas9fDUHwaRY', {
  host: 'https://us.i.posthog.com',
  disabled: !environment,
  before_send: beforeSend,
  errorTracking: {
    autocapture: { uncaughtExceptions: true, unhandledRejections: true, nativeCrashes: true },
  },
  personProfiles: 'never',
  disableGeoip: true,
  captureAppLifecycleEvents: false,
  preloadFeatureFlags: false,
  disableSurveys: true,
  capturePushNotificationSubscriptions: false,
  capturePushNotificationOpened: false,
  rageClickConfig: { enabled: false },
});

// 에러가 난 화면. segments는 ['checkup', '[id]']처럼 실제 id가 없는 경로
export const trackScreen = (segments: string[]) => {
  const screen = `/${segments.join('/')}`;
  void posthog.registerForSession({ screen });
  // 네이티브 크래시에는 위 속성이 안 붙어서 지나온 화면 기록으로 남김
  posthog.addExceptionStep(screen, { environment });
};

// 요청 실패 중 우리가 고칠 것만 보냄. 4xx와 네트워크 끊김·취소는 제외
export const reportError = (error: Error) => {
  if (error instanceof NetworkError) return;
  if (error instanceof ApiError && error.status < 500) return;
  if (!(error instanceof ApiError || error instanceof TimeoutError)) {
    posthog.captureException(error);
    return;
  }
  // PostHog는 호출 위치로 묶어서 request()에서 던진 에러가 전부 하나가 됨 → API별로 나눔
  posthog.captureException(error, {
    api_endpoint: error.endpoint,
    ...(error instanceof ApiError && { api_status: error.status }),
    $exception_fingerprint: `${environment} ${error.message}`,
  });
};
