const { withNativeWind } = require('nativewind/metro');
const { getPostHogExpoConfig } = require('posthog-react-native/metro');

// Expo 기본 설정 + 번들과 소스맵을 잇는 id (.claude/docs/error-tracking.md)
const config = getPostHogExpoConfig(__dirname);
const { transformer, resolver } = config;

config.transformer = {
  ...transformer,
  babelTransformerPath: require.resolve('react-native-svg-transformer/expo'),
};
config.resolver = {
  ...resolver,
  assetExts: resolver.assetExts.filter((ext) => ext !== 'svg'),
  sourceExts: [...resolver.sourceExts, 'svg'],
};

module.exports = withNativeWind(config, { input: './src/global.css' });
