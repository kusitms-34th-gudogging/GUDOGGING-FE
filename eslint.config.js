// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');
const simpleImportSort = require('eslint-plugin-simple-import-sort');
const jest = require('eslint-plugin-jest');
const boundaries = require('eslint-plugin-boundaries');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
    },
  },
  // 코드 스타일 규칙의 원본 (AGENTS.md "코드 스타일"이 여기를 가리킴). 메시지에 대안을 적어둘 것
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['../*'], message: '폴더 밖은 @/ 절대경로' },
            { group: ['@/server/*'], message: '서버 코드는 src/server, src/app/api에서만' },
          ],
          paths: [
            {
              name: 'react-native',
              importNames: ['Text', 'TextInput'],
              message:
                '시스템 글자 크기를 무시하는 공통 컴포넌트 사용 → Text는 @/components/common/Text, 입력은 TextField·TextArea·SearchBar',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='style'] > JSXExpressionContainer > ObjectExpression",
          message: '인라인 style 금지 → className (Reanimated는 변수로 전달)',
        },
        {
          selector:
            "CallExpression[callee.object.name='StyleSheet'][callee.property.name='create']",
          message: 'StyleSheet 금지 → className',
        },
        {
          selector:
            "JSXAttribute[name.name='className'] > JSXExpressionContainer > TemplateLiteral[expressions.length>0]",
          message: '조건부 클래스는 cn',
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
      'import/no-default-export': 'error',
    },
  },
  // react-native Text·TextInput을 감싸는 공통 컴포넌트 (allowFontScaling={false})
  {
    files: [
      'src/components/common/Text.tsx',
      'src/components/common/TextField.tsx',
      'src/components/common/TextArea.tsx',
      'src/components/common/SearchBar.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['../*'], message: '폴더 밖은 @/ 절대경로' },
            { group: ['@/server/*'], message: '서버 코드는 src/server, src/app/api에서만' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/server/**', 'src/app/api/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['../*'], message: '폴더 밖은 @/ 절대경로' }] },
      ],
    },
  },
  {
    files: ['src/app/**'],
    rules: { 'import/no-default-export': 'off' },
  },
  // 폴더 경계 (architecture.md "어디에 둘까"·components.md "API 호출 금지" 중 기계로 잡히는 것)
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { alwaysTryTypes: true } },
      'boundaries/elements': [
        { type: 'common', pattern: 'src/components/common' },
        { type: 'component', pattern: 'src/components/*', capture: ['domain'] },
        { type: 'screen', pattern: 'src/screens/*', capture: ['domain'] },
        { type: 'lib', pattern: 'src/lib' },
        { type: 'app', pattern: 'src/app' },
        // 위에 없는 src 폴더 (hooks·utils 등). 분류 안 된 파일은 검사에서 빠져서 둠
        { type: 'other', pattern: 'src/*' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          checkAllOrigins: true,
          policies: [
            // 화면은 라우트와 같은 도메인 화면에서만 (나중 정책이 이김)
            {
              disallow: { to: { element: { type: 'screen' } } },
              message: '화면은 src/app 라우트에서만 사용 → 공용 UI는 components로 옮김',
            },
            { from: { element: { type: 'app' } }, allow: { to: { element: { type: 'screen' } } } },
            {
              from: { element: { type: 'screen' } },
              allow: {
                to: {
                  element: {
                    type: 'screen',
                    captured: { domain: '{{from.element.captured.domain}}' },
                  },
                },
              },
            },
            {
              from: { element: { type: 'common' } },
              disallow: { to: { element: { type: 'component' } } },
              message:
                '공통 컴포넌트는 도메인 컴포넌트를 쓰지 않음 → 필요하면 components/common으로 옮김',
            },
            {
              from: { element: { type: ['component', 'screen'] } },
              disallow: {
                to: {
                  element: {
                    type: 'component',
                    captured: { domain: '!{{from.element.captured.domain}}' },
                  },
                },
              },
              message:
                '다른 도메인 컴포넌트 사용 금지 → 2개 이상 도메인에서 쓰면 components/common으로 옮김',
            },
            {
              from: { element: { type: ['common', 'component'] } },
              disallow: { to: { element: { type: 'lib' }, file: { path: '**/request.ts' } } },
              message: '컴포넌트에서 API 호출 금지 → 화면이 API 훅을 호출하고 결과를 props로 넘김',
            },
            // react-query는 이름을 적은 훅이 아닌 import만 허용 (ToastProvider의 onlineManager)
            // 나중 정책이 이김: 전부 막고 → 훅 아닌 이름 허용 → use* 다시 막음. import * as는 이름이 없어 막힘
            {
              from: { element: { type: ['common', 'component'] } },
              disallow: { to: { module: { origin: 'external', source: '@tanstack/react-query' } } },
              message: '컴포넌트에서 API 호출 금지 → 화면이 API 훅을 호출하고 결과를 props로 넘김',
            },
            {
              from: { element: { type: ['common', 'component'] } },
              allow: {
                to: { module: { origin: 'external', source: '@tanstack/react-query' } },
                dependency: { specifiers: '!use*' },
              },
            },
            {
              from: { element: { type: ['common', 'component'] } },
              disallow: {
                to: { module: { origin: 'external', source: '@tanstack/react-query' } },
                dependency: { specifiers: 'use*' },
              },
              message: '컴포넌트에서 API 호출 금지 → 화면이 API 훅을 호출하고 결과를 props로 넘김',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        {
          globals: [{ name: 'fetch', message: 'fetch 직접 호출 금지 → @/lib/request의 request()' }],
          checkGlobalObject: true,
        },
      ],
    },
  },
  {
    files: ['src/lib/request.ts'],
    rules: { 'no-restricted-globals': 'off' },
  },
  // 목서버 고정 날짜 금지: 날짜가 지나면 화면 분류가 바뀌어 E2E가 깨짐 (#135)
  {
    files: ['mocks/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...[
          'Literal[value=/^[0-9]{4}-[0-9]{2}-[0-9]{2}/]',
          'TemplateElement[value.raw=/^[0-9]{4}-[0-9]{2}-[0-9]{2}/]',
          // new Date(2026, 11, 18)처럼 연도를 숫자로 적은 경우
          "NewExpression[callee.name='Date'] > Literal:first-child[value>=1000]",
        ].map((selector) => ({
          selector,
          message: '고정 날짜 금지 → mocks/db.ts의 fromToday(일, 월)',
        })),
      ],
    },
  },
  // 가짜 테스트 금지 (unit-test.md 팀 규칙 중 기계로 잡히는 것)
  {
    files: ['**/__tests__/**'],
    plugins: { jest },
    rules: {
      'jest/no-focused-tests': 'error',
      'jest/no-disabled-tests': 'error',
      'jest/expect-expect': 'error',
      'jest/no-restricted-matchers': [
        'error',
        {
          toMatchSnapshot: '스냅샷 금지 → 사용자가 보는 결과(문구·이동·호출)를 검증',
          toMatchInlineSnapshot: '스냅샷 금지 → 사용자가 보는 결과(문구·이동·호출)를 검증',
        },
      ],
    },
  },
  {
    ignores: ['dist/*', '.expo/*'],
  },
]);
