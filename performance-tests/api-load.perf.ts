// Load test through the running platform. Run: docker compose run --rm performance-tests
const { BASE_URL = 'http://localhost:8080', AUTH_USERNAME, AUTH_PASSWORD } = process.env;

const login = await fetch(`${BASE_URL}/api/v1/auth/login`, {
  method: 'POST',
  body: JSON.stringify({ username: AUTH_USERNAME, password: AUTH_PASSWORD }),
});
const { token } = (await login.json()) as { token: string };

const square = (n: number) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => ((i * 31 + j * 17) % 101) - 50));

async function run(label: string, path: string, payload: unknown, requests: number, concurrency: number) {
  const body = JSON.stringify(payload);
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  const times: number[] = [];
  let pending = requests;
  const started = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (pending-- > 0) {
        const t = performance.now();
        const res = await fetch(BASE_URL + path, { method: 'POST', headers, body });
        await res.arrayBuffer();
        if (!res.ok) throw new Error(`${label}: status ${res.status}`);
        times.push(performance.now() - t);
      }
    }),
  );
  const seconds = (performance.now() - started) / 1000;
  times.sort((a, b) => a - b);
  const at = (p: number) => times[Math.floor((times.length - 1) * p)]!.toFixed(1);
  console.log(`${label.padEnd(16)} ${Math.round(requests / seconds)} req/s  p50 ${at(0.5)} ms  p99 ${at(0.99)} ms`);
}

await run('qr 3x3', '/api/v1/matrix/qr', { matrix: square(3) }, 4000, 50);
await run('qr 100x100', '/api/v1/matrix/qr', { matrix: square(100) }, 300, 10);
await run('stats 200x200', '/api/v1/statistics', { matrices: [{ name: 'a', data: square(200) }] }, 300, 10);
