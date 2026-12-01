---
paths:
  - 'src/components/**'
  - 'src/screens/**'
  - 'src/hooks/**'
  - 'src/utils/**'
  - 'src/lib/**'
---

# 파일명 · import · 타입 규칙

## 파일명

- 컴포넌트·화면 파일은 PascalCase: `ProfileCard.tsx`, `HomeScreen.tsx`
- 훅·유틸 파일은 export 이름 그대로 camelCase: `useProfile.ts`, `cn.ts`
- 도메인 폴더는 camelCase: `components/subscription/`, `screens/subscription/`
- 예외: 라우트 파일(`src/app/`), SVG 파일(snake_case)

## import

- barrel `index.ts` 만들지 않음 → `@/components/common/Button`처럼 파일 경로로 직접 import (예외: `assets/icons`·`assets/graphics`)
- 도메인끼리 import 금지. 다른 도메인에서도 쓰게 되면 그때 `common/`으로 옮김

## 타입

- props 타입 이름은 `{ComponentName}Props` (`ButtonProps`, `ProfileScreenProps`)
- `any` 대신 `unknown` + 타입 가드

## 이럴 때 더 읽기

- 파일 위치가 애매할 때 → `.claude/docs/architecture.md`
- 테스트를 짤 때 → `.claude/skills/add-test/SKILL.md`
