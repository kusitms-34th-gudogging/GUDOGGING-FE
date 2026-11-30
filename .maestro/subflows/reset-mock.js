/* global http -- Maestro runScript가 주는 전역 HTTP 클라이언트 */
// 플로우마다 목서버를 처음 상태로 되돌림 (각 플로우의 onFlowStart)
// maestro를 플로우마다 새로 띄우면 드라이버가 매번 다시 떠서 플로우 사이 약 2분씩 버려짐 (2026-11-22 CI 로그)
// body가 없으면 maestro가 'method POST must have a request body'로 실패
const res = http.post('http://localhost:9090/e2e/reset', { body: '' });
if (res.status !== 200) throw new Error('목서버 초기화 실패: E2E=1 pnpm mock 으로 띄웠는지 확인');
