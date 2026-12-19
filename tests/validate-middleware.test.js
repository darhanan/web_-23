import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../middlewares/validate.js';

/** Runs the middleware without Express and returns what it did. */
function run(schema, body) {
  const req = { body };
  let error;
  validate(schema)(req, {}, (err) => { error = err; });
  return { valid: req.valid, error };
}

test('converts text to the types of the schema and drops unknown fields', () => {
  const { valid, error } = run(
    { name: { type: 'string' }, price: { type: 'number' }, count: { type: 'integer' }, day: { type: 'date' } },
    { name: '  Yoga ', price: '9.5', count: '3', day: '2027-03-01T08:00', isAdmin: 'true' },
  );
  assert.equal(error, undefined);
  assert.deepEqual(valid, { name: 'Yoga', price: 9.5, count: 3, day: '2027-03-01T03:00:00.000Z' });
});

test('collects all errors in one 400 error', () => {
  const { valid, error } = run(
    {
      a: { type: 'string', required: true },
      b: { type: 'integer' },
      c: { type: 'number', max: 10 },
      d: { type: 'enum', values: ['x', 'y'] },
      e: { type: 'string', min: 2, max: 3 },
    },
    { a: '   ', b: '1.5', c: '11', d: 'z', e: 'long text' },
  );
  assert.equal(valid, undefined);
  assert.equal(error.status, 400);
  assert.deepEqual(error.fields, {
    a: 'a is required',
    b: 'b must be a whole number',
    c: 'c must be at most 10',
    d: 'd must be one of: x, y',
    e: 'e must be at most 3 characters',
  });
});

test('min and max are inclusive; an empty optional field is skipped', () => {
  const schema = { n: { type: 'integer', min: 1, max: 5 } };
  assert.equal(run(schema, { n: '1' }).valid.n, 1);
  assert.equal(run(schema, { n: '5' }).valid.n, 5);
  assert.ok(run(schema, { n: '0' }).error);
  assert.deepEqual(run(schema, { n: '' }).valid, {});
});

test('date: real calendar days only, min and max', () => {
  const schema = { d: { type: 'date', label: 'Date', min: '2027-01-01', max: '2027-12-31' } };
  assert.match(run(schema, { d: '2027-02-30' }).error.fields.d, /valid date/);
  assert.match(run(schema, { d: 'tomorrow' }).error.fields.d, /valid date/);
  assert.match(run(schema, { d: '2026-12-01' }).error.fields.d, /not be before/);
  assert.match(run(schema, { d: '2028-01-01' }).error.fields.d, /not be after/);
  assert.ok(run(schema, { d: '2027-02-28' }).valid.d);
});
