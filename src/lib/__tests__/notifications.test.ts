import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import {
  notificationPermissionChange,
  rememberNotificationPermission,
  requestNotificationPermission,
  shouldAskNotificationPermission,
  skipNotificationPermission,
} from '@/lib/notifications';

jest.mock('expo-notifications');

const getPermissions = jest.mocked(Notifications.getPermissionsAsync);
const requestPermissions = jest.mocked(Notifications.requestPermissionsAsync);

// AsyncStorage jest mock도 jest.fn이라 resetAllMocks 대신 권한 mock만 초기화
const resetPermissions = () => {
  getPermissions.mockReset();
  requestPermissions.mockReset();
};

const status = (granted: boolean, canAskAgain: boolean) =>
  ({ granted, canAskAgain }) as Notifications.NotificationPermissionsStatus;

describe('requestNotificationPermission', () => {
  beforeEach(async () => {
    resetPermissions();
    await AsyncStorage.clear();
  });

  it('아직 정해지지 않았으면 OS에 요청하고 응답을 돌려준다', async () => {
    getPermissions.mockResolvedValue(status(false, true));
    requestPermissions.mockResolvedValue(status(true, true));

    expect(await requestNotificationPermission()).toBe('granted');
    expect(requestPermissions).toHaveBeenCalledTimes(1);
  });

  it('이미 허용돼 있으면 요청하지 않는다', async () => {
    getPermissions.mockResolvedValue(status(true, true));

    expect(await requestNotificationPermission()).toBe('granted');
    expect(requestPermissions).not.toHaveBeenCalled();
  });

  it('팝업에서 거부하면 denied', async () => {
    getPermissions.mockResolvedValue(status(false, true));
    requestPermissions.mockResolvedValue(status(false, false));

    expect(await requestNotificationPermission()).toBe('denied');
  });

  it('팝업에서 거부한 뒤엔 OS가 아직 물을 수 있다고 해도 요청 없이 blocked (iOS)', async () => {
    getPermissions.mockResolvedValue(status(false, true));
    requestPermissions.mockResolvedValue(status(false, false));
    await requestNotificationPermission();
    requestPermissions.mockClear();

    expect(await requestNotificationPermission()).toBe('blocked');
    expect(requestPermissions).not.toHaveBeenCalled();
  });

  it('이미 거부돼 다시 물을 수 없으면 요청 없이 blocked', async () => {
    getPermissions.mockResolvedValue(status(false, false));

    expect(await requestNotificationPermission()).toBe('blocked');
    expect(requestPermissions).not.toHaveBeenCalled();
  });

  it('권한 조회가 실패해도 denied로 끝난다', async () => {
    getPermissions.mockRejectedValue(new Error('unavailable'));

    expect(await requestNotificationPermission()).toBe('denied');
  });
});

describe('notificationPermissionChange', () => {
  beforeEach(async () => {
    resetPermissions();
    await AsyncStorage.clear();
  });

  it('꺼져 있다가 허용되면 반영했다고 기록할 때까지 true', async () => {
    getPermissions.mockResolvedValue(status(false, false));
    await requestNotificationPermission();
    getPermissions.mockResolvedValue(status(true, true));

    expect(await notificationPermissionChange()).toBe(true);
    // 서버 저장이 실패해 기록하지 않았으면 다음 확인에서도 다시 알려 줌
    expect(await notificationPermissionChange()).toBe(true);
    await rememberNotificationPermission(true);
    expect(await notificationPermissionChange()).toBeNull();
  });

  it('허용돼 있다가 꺼지면 false', async () => {
    getPermissions.mockResolvedValue(status(true, true));
    await requestNotificationPermission();
    getPermissions.mockResolvedValue(status(false, false));

    expect(await notificationPermissionChange()).toBe(false);
  });

  it('처음 확인할 때는 기준만 남기고 null', async () => {
    getPermissions.mockResolvedValue(status(true, true));

    expect(await notificationPermissionChange()).toBeNull();
  });
});

describe('shouldAskNotificationPermission', () => {
  beforeEach(async () => {
    resetPermissions();
    await AsyncStorage.clear();
  });
  const current = (s: Notifications.PermissionStatus, granted = false) =>
    ({ status: s, granted, canAskAgain: true }) as Notifications.NotificationPermissionsStatus;

  it('한 번도 묻지 않았으면 true', async () => {
    getPermissions.mockResolvedValue(current(Notifications.PermissionStatus.UNDETERMINED));

    expect(await shouldAskNotificationPermission()).toBe(true);
  });

  it('다음에 설정하기를 눌렀으면 아직 묻지 않았어도 false', async () => {
    getPermissions.mockResolvedValue(current(Notifications.PermissionStatus.UNDETERMINED));

    await skipNotificationPermission();

    expect(await shouldAskNotificationPermission()).toBe(false);
  });

  it.each([
    ['허용', Notifications.PermissionStatus.GRANTED, true],
    ['거부', Notifications.PermissionStatus.DENIED, false],
  ])('이미 %s로 정해졌으면 false', async (_, s, granted) => {
    getPermissions.mockResolvedValue(current(s, granted));

    expect(await shouldAskNotificationPermission()).toBe(false);
  });
});
