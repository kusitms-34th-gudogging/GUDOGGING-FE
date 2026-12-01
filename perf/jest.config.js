// 렌더링 측정(pnpm perf) 전용 Jest 설정. 기본 설정(package.json "jest")에 아래만 더함
// - 측정 파일(perf/*.perf.tsx)만 실행, 렌더 수집 설정(perf/setup.ts) 추가
// - 앱과 같게 React Compiler 켜기: app.json experiments.reactCompiler는 Metro만 읽고 Jest에선 꺼져 있음
//   babel-preset-expo는 caller.supportsReactCompiler로 켬
const base = require('../package.json').jest;
const preset = require('jest-expo/jest-preset');

const JS = '\\.[jt]sx?$';
const [babelJest, options] = preset.transform[JS];
const compiler = process.env.PERF_NO_COMPILER !== '1';

module.exports = {
  ...base,
  rootDir: '..',
  testMatch: ['<rootDir>/perf/*.perf.tsx'],
  setupFilesAfterEnv: [...base.setupFilesAfterEnv, '<rootDir>/perf/setup.ts'],
  transform: {
    ...preset.transform,
    [JS]: [
      babelJest,
      { ...options, caller: { ...options.caller, supportsReactCompiler: compiler } },
    ],
  },
};
