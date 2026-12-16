// End-to-end test of the running platform: frontend proxy -> Go -> Node.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { BASE_URL = 'http://localhost:8080', AUTH_USERNAME, AUTH_PASSWORD } = process.env;

const post = (path: string, body: unknown, token?: string) =>
  fetch(BASE_URL + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });

async function login(): Promise<string> {
  const res = await post('/api/v1/auth/login', { username: AUTH_USERNAME, password: AUTH_PASSWORD });
  assert.equal(res.status, 200);
  return ((await res.json()) as { token: string }).token;
}

test('serves the frontend', async () => {
  const res = await fetch(BASE_URL);
  assert.match(await res.text(), /Matrix Dashboard/);
});

test('rejects requests without a token', async () => {
  assert.equal((await post('/api/v1/matrix/qr', { matrix: [[1]] })).status, 401);
  assert.equal((await post('/api/v1/statistics', { matrices: [] })).status, 401);
});

test('factorizes in Go and gets the statistics from Node', async () => {
  const res = await post('/api/v1/matrix/qr', { matrix: [[1, 2, 3], [4, 5, 6]] }, await login());
  assert.equal(res.status, 200);
  const body = (await res.json()) as any;
  assert.deepEqual(body.rotated, [[4, 1], [5, 2], [6, 3]]);
  assert.equal(body.r.length, 2);
  assert.deepEqual(body.statistics.perMatrix.map((m: any) => m.name), ['rotated', 'q', 'r']);
});

test('the statistics API accepts the token issued by Go', async () => {
  const res = await post('/api/v1/statistics', { matrices: [{ name: 'a', data: [[1, 0], [0, 2]] }] }, await login());
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as any).anyDiagonal, true);
});

test('handles the largest allowed matrix', async () => {
  const matrix = Array.from({ length: 200 }, () => Array.from({ length: 200 }, () => Math.random()));
  assert.equal((await post('/api/v1/matrix/qr', { matrix }, await login())).status, 200);
});
