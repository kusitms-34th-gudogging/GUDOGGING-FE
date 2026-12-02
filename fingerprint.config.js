// 네이티브 지문(runtimeVersion)에 API 주소 추가 (.claude/docs/deploy.md)
// EXPO_PUBLIC_*는 빌드 때 내장 번들에 들어감 → 주소가 다른 빌드를 재사용하거나 그 빌드에 OTA를 보내지 않게
/** @type {import('expo/fingerprint').Config} */
module.exports = {
  extraSources: [
    {
      type: 'contents',
      id: 'apiUrl',
      contents: process.env.EXPO_PUBLIC_API_URL ?? '',
      reasons: ['apiUrl'],
    },
  ],
};
