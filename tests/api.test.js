import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { allClasses, api, dataFile } from './helpers.js';

test('GET /api/classes → 200, all records, sorted by start time', async () => {
  const res = await api.get('/api/classes').expect(200).expect('Content-Type', /json/);
  assert.ok(res.body.length >= 8);
  const starts = res.body.map((item) => item.startsAt);
  assert.deepEqual(starts, starts.toSorted());
});

test('q ignores the case and is combined with the type filter', async () => {
  const { body } = await api.get('/api/classes?q=YOGA&type=yoga').expect(200);
  assert.ok(body.length > 0);
  assert.ok(body.every((item) => item.type === 'yoga'));

  const other = await api.get('/api/classes?q=yoga&type=boxing').expect(200);
  assert.deepEqual(other.body, []);
});

test('sort by a number, descending', async () => {
  const { body } = await api.get('/api/classes?sort=durationMin&order=desc').expect(200);
  const minutes = body.map((item) => item.durationMin);
  assert.deepEqual(minutes, minutes.toSorted((a, b) => b - a));
});

test('invalid sort, order or type → 400 JSON with all messages', async () => {
  const { body } = await api.get('/api/classes?sort=id&order=up&type=chess').expect(400);
  assert.equal(body.error, 'ValidationError');
  assert.deepEqual(Object.keys(body.details).sort(), ['order', 'sort', 'type']);
});

test('a repeated parameter (?q=a&q=b) → 400, not 500', () =>
  api.get('/api/classes?q=a&q=b').expect(400));

test('GET /api/classes/:id → 200 object, unknown id → 404 JSON', async () => {
  const [first] = await allClasses();
  const found = await api.get(`/api/classes/${first.id}`).expect(200);
  assert.deepEqual(found.body, first);

  const missing = await api.get('/api/classes/unknown').expect(404).expect('Content-Type', /json/);
  assert.equal(missing.body.error, 'NotFound');
  assert.ok(missing.body.message);
});

test('GET /api/calculate → the A1 result, or 400 JSON', async () => {
  const { body } = await api.get('/api/calculate?age=20&restingHr=60&currentHr=165').expect(200);
  assert.equal(body.result.maxHr, 200);
  assert.equal(body.result.currentZone.name, 'aerobic');

  const bad = await api.get('/api/calculate?age=&restingHr=abc').expect(400);
  assert.equal(bad.body.details.age, 'Age is required');
});

test('unknown path under /api/ → 404 JSON', async () => {
  const { body } = await api.get('/api/nope').expect(404).expect('Content-Type', /json/);
  assert.equal(body.error, 'NotFound');
});

test('broken data file → 500 with a general message, the stack only in the log', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  await writeFile(dataFile, '{ broken');
  const { body } = await api.get('/api/classes').expect(500);
  assert.equal(body.error, 'InternalServerError');
  assert.doesNotMatch(JSON.stringify(body), /JSON at|\.js/);
  assert.match(log.mock.calls[0].arguments[0], /SyntaxError[\s\S]*at /);
});
