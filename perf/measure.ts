import { act } from '@testing-library/react-native';

import { perfState } from './setup';

// 응답·타이머로 이어지는 렌더까지 끝나게 (애니메이션 반복 타이머가 있어 runAll 대신 시간만큼)
export const settle = () => act(() => jest.advanceTimersByTimeAsync(1000));

// 동작 1회 동안의 커밋 수와 컴포넌트별 렌더 횟수·이유를 출력
export const measure = async (id: string, action: () => Promise<unknown>) => {
  await settle();
  const commits: NonNullable<typeof perfState.recording> = [];
  perfState.recording = commits;
  await action();
  await settle();
  perfState.recording = null;

  const byName = new Map<string, Map<string, number>>();
  for (const { name, why } of commits.flat()) {
    const reasons = byName.get(name) ?? new Map<string, number>();
    reasons.set(why, (reasons.get(why) ?? 0) + 1);
    byName.set(name, reasons);
  }
  const total = (reasons: Map<string, number>) => [...reasons.values()].reduce((a, b) => a + b, 0);
  const rows = [...byName]
    .sort(([, a], [, b]) => total(b) - total(a))
    .map(([name, reasons]) => {
      const detail = [...reasons].map(([why, n]) => `${why} ${n}`).join(', ');
      return `  ${name.padEnd(28)} ${String(total(reasons)).padStart(3)}  ${detail}`;
    });
  const rendered = commits.filter((c) => c.length).length;
  // PERF_VERBOSE=1이면 커밋마다 렌더된 컴포넌트 (어느 커밋에서 무엇이 그려졌는지 해석용)
  const perCommit = process.env.PERF_VERBOSE
    ? commits.map((c, i) => {
        const counts = new Map<string, number>();
        for (const { name } of c) counts.set(name, (counts.get(name) ?? 0) + 1);
        const list = [...counts].map(([name, n]) => (n > 1 ? `${name}×${n}` : name));
        return `  커밋 ${i + 1}: ${list.join(', ') || '(우리 컴포넌트 없음)'}`;
      })
    : [];
  process.stdout.write(
    `\n[${id}] 커밋 ${commits.length}회 (우리 컴포넌트가 렌더된 커밋 ${rendered}회)\n${[...perCommit, ...rows].join('\n')}\n`,
  );
  return commits;
};
