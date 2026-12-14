import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateZonesInput, validateLimit } from '../lib/validate.js';

test('valid strings are converted to numbers', () => {
  const r = validateZonesInput({ age: '20', restingHr: ' 60 ' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.values, { age: 20, restingHr: 60 });
  assert.deepEqual(r.errors, {});
});

test('empty strings are "required", never 0', () => {
  const r = validateZonesInput({ age: '', restingHr: '' });
  assert.equal(r.ok, false);
  assert.equal(r.errors.age, 'Age is required');
  assert.equal(r.errors.restingHr, 'Resting heart rate is required');
});

test('all errors are returned at once, one message per field', () => {
  const r = validateZonesInput({ age: 'abc', restingHr: '500', currentHr: '12.5' });
  assert.deepEqual(Object.keys(r.errors).sort(), ['age', 'currentHr', 'restingHr']);
  assert.equal(r.errors.age, 'Age must be a whole number');
  assert.equal(r.errors.restingHr, 'Resting heart rate must be between 30 and 120 bpm');
  assert.equal(r.errors.currentHr, 'Current heart rate must be a whole number');
});

test('range limits are inclusive', () => {
  assert.equal(validateZonesInput({ age: '10', restingHr: '30' }).ok, true);
  assert.equal(validateZonesInput({ age: '9', restingHr: '30' }).errors.age, 'Age must be between 10 and 100 years');
});

test('current heart rate is optional', () => {
  const r = validateZonesInput({ age: '30', restingHr: '60', currentHr: '' });
  assert.equal(r.ok, true);
  assert.equal('currentHr' in r.values, false);
});

test('resting heart rate must be lower than 220 − age', () => {
  const r = validateZonesInput({ age: '100', restingHr: '120' });
  assert.equal(r.ok, false);
  assert.match(r.errors.restingHr, /lower than the maximum heart rate \(120 bpm/);
});

test('history limit: default 20, 1–100 allowed', () => {
  assert.deepEqual(validateLimit(undefined), { ok: true, value: 20 });
  assert.deepEqual(validateLimit('100'), { ok: true, value: 100 });
  assert.equal(validateLimit('0').ok, false);
  assert.equal(validateLimit('abc').ok, false);
  assert.equal(validateLimit('').ok, false);
});
