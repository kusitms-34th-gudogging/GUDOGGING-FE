// 렌더링 측정(pnpm perf) 전용 설정. React DevTools처럼 커밋마다 fiber 트리를 훑어 다시 그려진 컴포넌트를 모음
// test-renderer는 DevTools에 자기를 등록하지 않음 → react-reconciler를 감싸 등록시킴
// 프로젝트에 @types/node가 없어 Node API는 쓰는 것만 타입을 붙임
const { readdirSync, readFileSync } = jest.requireActual<{
  readdirSync: (dir: string, options: { recursive: true; encoding: 'utf8' }) => string[];
  readFileSync: (file: string, encoding: 'utf8') => string;
}>('fs');
const { resolve } = require as unknown as {
  resolve: (id: string, options: { paths: string[] }) => string;
};
const dirname = (path: string) => path.slice(0, path.lastIndexOf('/'));

type Hook = { queue: unknown; memoizedState: unknown; next: Hook | null };
type ContextDep = { memoizedValue: unknown; next: ContextDep | null };
type Fiber = {
  tag: number;
  type: unknown;
  flags: number;
  memoizedProps: Record<string, unknown> | null;
  memoizedState: unknown;
  dependencies: { firstContext: ContextDep | null } | null;
  alternate: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;
};
export type Commit = { name: string; why: string }[];

// pnpm이라 루트에선 react-reconciler가 안 보임 → test-renderer 기준 경로로 찾음 (doMock: 경로가 변수라 hoist 안 되게)
const testRenderer = resolve('test-renderer', {
  paths: [dirname(resolve('@testing-library/react-native/package.json', { paths: ['.'] }))],
});
const reconcilerPath = resolve('react-reconciler', { paths: [dirname(testRenderer)] });
jest.doMock(reconcilerPath, () => {
  const createReconciler = jest.requireActual(reconcilerPath);
  return (config: unknown) => {
    const reconciler = createReconciler(config);
    reconciler.injectIntoDevTools();
    return reconciler;
  };
});

// 우리 코드(src)의 컴포넌트만 셈. 라이브러리·RN 내부 컴포넌트는 제외
const OURS = new Set<string>();
for (const file of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
  if (!file.endsWith('.tsx') || file.includes('__tests__') || file.startsWith('app/')) continue;
  for (const [, name] of readFileSync(`src/${file}`, 'utf8').matchAll(
    /(?:const|function) ([A-Z]\w*)\b/g,
  )) {
    OURS.add(name);
  }
}

// FunctionComponent, ClassComponent, ForwardRef, MemoComponent, SimpleMemoComponent
const COMPONENT_TAGS = new Set([0, 1, 11, 14, 15]);
const PERFORMED_WORK = 1; // 이번 렌더에서 컴포넌트 함수가 실제로 실행됨

const nameOf = (fiber: Fiber) => {
  const type = fiber.type as { displayName?: string; name?: string; type?: any; render?: any };
  const fn = fiber.tag === 14 ? type.type : fiber.tag === 11 ? type.render : type;
  return type.displayName ?? fn?.displayName ?? fn?.name ?? '';
};

const changedProps = (prev: Fiber['memoizedProps'], next: Fiber['memoizedProps']) => {
  const keys = new Set([...Object.keys(prev ?? {}), ...Object.keys(next ?? {})]);
  return [...keys].filter((k) => !Object.is(prev?.[k], next?.[k]));
};

// useState·useReducer·useSyncExternalStore처럼 업데이트를 거는 hook만 비교 (DevTools와 같은 기준)
const stateChanged = (prev: Fiber, next: Fiber) => {
  if (next.tag === 1) return prev.memoizedState !== next.memoizedState;
  let a = prev.memoizedState as Hook | null;
  let b = next.memoizedState as Hook | null;
  for (; a && b; a = a.next, b = b.next) {
    if (b.queue && !Object.is(a.memoizedState, b.memoizedState)) return true;
  }
  return false;
};

const contextChanged = (prev: Fiber, next: Fiber) => {
  let a = prev.dependencies?.firstContext ?? null;
  let b = next.dependencies?.firstContext ?? null;
  for (; a && b; a = a.next, b = b.next) {
    if (!Object.is(a.memoizedValue, b.memoizedValue)) return true;
  }
  return false;
};

const why = (fiber: Fiber) => {
  const prev = fiber.alternate;
  if (!prev) return 'mount';
  const props = changedProps(prev.memoizedProps, fiber.memoizedProps);
  if (props.length) return `props(${props.join(',')})`;
  if (stateChanged(prev, fiber)) return 'state';
  if (contextChanged(prev, fiber)) return 'context';
  return 'parent'; // props·state·context가 그대로인데 다시 그려짐 = 불필요한 리렌더
};

const state = { recording: null as Commit[] | null, lastTree: new WeakSet<Fiber>() };
export const perfState = state;

(globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
  supportsFiber: true,
  renderers: new Map(),
  inject: () => 1,
  onScheduleFiberRoot() {},
  onCommitFiberUnmount() {},
  onPostCommitFiberRoot() {},
  onCommitFiberRoot(_id: number, root: { current: Fiber }) {
    const tree = new WeakSet<Fiber>();
    const commit: Commit = [];
    const walk = (fiber: Fiber | null) => {
      for (; fiber; fiber = fiber.sibling) {
        tree.add(fiber);
        // 손대지 않은 서브트리는 이전 커밋의 fiber 객체가 그대로 남아 flags도 옛날 값 → 이전 트리에 있던 객체는 제외
        const rendered = (fiber.flags & PERFORMED_WORK) !== 0 && !state.lastTree.has(fiber);
        if (rendered && COMPONENT_TAGS.has(fiber.tag)) {
          const name = nameOf(fiber);
          if (OURS.has(name)) commit.push({ name, why: why(fiber) });
        }
        walk(fiber.child);
      }
    };
    walk(root.current);
    state.lastTree = tree;
    state.recording?.push(commit);
  },
};
