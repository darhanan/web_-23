// End-to-end checks of the routes and status codes. The server runs on a
// random free port and writes to a temporary history file.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'a1-test-'));
process.env.HISTORY_FILE = join(dir, 'history.json');

const { createServer } = await import('../server.js');
const server = createServer();
let base;

// keep the test output clean from request logs
const log = console.log;
const error = console.error;

before(async () => {
  console.log = () => {};
  console.error = () => {};
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  console.log = log;
  console.error = error;
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

const form = (data) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(data).toString(),
});

test('GET / → 200 HTML form with labels', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  const html = await res.text();
  assert.match(html, /<label for="age">/);
  assert.match(html, /min="10" max="100"/);
  assert.match(html, /Darkhan Tynyshtyk/);
});

test('GET /style.css → 200 text/css', async () => {
  const res = await fetch(`${base}/style.css`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/css/);
});

test('POST /calculate (valid) → 200 result page', async () => {
  const res = await fetch(`${base}/calculate`, form({ age: '20', restingHr: '60', currentHr: '165' }));
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /130–144/);
  assert.match(html, /Zone 3 · Aerobic/);
  assert.match(html, /Calculate again/);
});

test('POST /calculate (invalid) → 400, errors listed, values kept', async () => {
  const res = await fetch(`${base}/calculate`, form({ age: '5', restingHr: '' }));
  assert.equal(res.status, 400);
  const html = await res.text();
  assert.match(html, /Age must be between 10 and 100 years/);
  assert.match(html, /Resting heart rate is required/);
  assert.match(html, /name="age"[^>]*value="5"/s);
});

test('POST /calculate with a body over 10 KB → 413', async () => {
  const res = await fetch(`${base}/calculate`, form({ age: '20', restingHr: '60', pad: 'x'.repeat(11 * 1024) }));
  assert.equal(res.status, 413);
});

test('GET /api/calculate → 200 JSON', async () => {
  const res = await fetch(`${base}/api/calculate?age=40&restingHr=70`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  const data = await res.json();
  assert.deepEqual(data.input, { age: 40, restingHr: 70 });
  assert.equal(data.result.maxHr, 180);
  assert.ok(data.calculatedAt);
});

test('GET /api/calculate (invalid) → 400 ValidationError with details', async () => {
  const res = await fetch(`${base}/api/calculate?age=&restingHr=abc`);
  assert.equal(res.status, 400);
  const data = await res.json();
  assert.equal(data.error, 'ValidationError');
  assert.equal(data.details.age, 'Age is required');
  assert.equal(data.details.restingHr, 'Resting heart rate must be a whole number');
});

test('GET /api/history → newest first, ?limit works, bad limit → 400', async () => {
  const all = await (await fetch(`${base}/api/history`)).json();
  assert.ok(all.length >= 2);
  assert.ok(all[0].createdAt >= all[1].createdAt);

  const one = await (await fetch(`${base}/api/history?limit=1`)).json();
  assert.equal(one.length, 1);

  const bad = await fetch(`${base}/api/history?limit=500`);
  assert.equal(bad.status, 400);
});

test('20 parallel calculations → 20 new records, nothing lost', async () => {
  await fetch(`${base}/api/history`, { method: 'DELETE' });
  await Promise.all(
    Array.from({ length: 20 }, (_, i) => fetch(`${base}/api/calculate?age=${20 + i}&restingHr=60`)),
  );
  const saved = JSON.parse(await readFile(process.env.HISTORY_FILE, 'utf8'));
  assert.equal(saved.length, 20);
});

test('GET /api/history.csv → CSV attachment', async () => {
  const res = await fetch(`${base}/api/history.csv`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/csv/);
  assert.equal(res.headers.get('content-disposition'), 'attachment; filename="history.csv"');
});

test('DELETE /api/history → 204 empty body', async () => {
  const res = await fetch(`${base}/api/history`, { method: 'DELETE' });
  assert.equal(res.status, 204);
  assert.equal(await res.text(), '');
  assert.deepEqual(await (await fetch(`${base}/api/history`)).json(), []);
});

test('GET /about → 200 with name, ID, variant and domain', async () => {
  const html = await (await fetch(`${base}/about`)).text();
  assert.match(html, /252650/);
  assert.match(html, /Gym and Fitness Class Booking/);
});

test('unknown paths → 404 HTML, or JSON under /api/', async () => {
  const page = await fetch(`${base}/nope`);
  assert.equal(page.status, 404);
  assert.match(page.headers.get('content-type'), /^text\/html/);

  const api = await fetch(`${base}/api/nope`);
  assert.equal(api.status, 404);
  assert.match(api.headers.get('content-type'), /^application\/json/);
});

test('wrong method on a known path → 405 with Allow', async () => {
  const res = await fetch(`${base}/calculate`);
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST');

  const res2 = await fetch(`${base}/api/history`, { method: 'PUT' });
  assert.equal(res2.status, 405);
  assert.equal(res2.headers.get('allow'), 'GET, DELETE');
});

test('corrupted history file → 500 with a generic message, no stack trace', async () => {
  await writeFile(process.env.HISTORY_FILE, '{ not json', 'utf8');
  const res = await fetch(`${base}/api/history`);
  assert.equal(res.status, 500);
  const body = await res.text();
  assert.doesNotMatch(body, /at .*\.js/);
  assert.doesNotMatch(body, /SyntaxError/);
});
