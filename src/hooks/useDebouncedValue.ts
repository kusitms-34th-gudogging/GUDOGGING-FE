import { useEffect, useState } from 'react';

// value가 delay(ms) 동안 바뀌지 않으면 그 값을 돌려줌. 검색어처럼 입력 중엔 요청하지 않으려고
export const useDebouncedValue = <T>(value: T, delay: number) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
};
