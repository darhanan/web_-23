import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { calculateZones } from '../lib/calculator.js';

// Hand calculation helper for reading the tests: [min, max] of every zone.
const ranges = (result) => result.zones.map((z) => [z.minBpm, z.maxBpm]);

describe('calculateZones — typical inputs (calculated by hand)', () => {
  test('age 20, resting 60 → max 200, reserve 140', () => {
    // 140 × 0.5 + 60 = 130, × 0.6 → 144, × 0.7 → 158, × 0.8 → 172, × 0.9 → 186, × 1.0 → 200
    const r = calculateZones({ age: 20, restingHr: 60 });
    assert.equal(r.maxHr, 200);
    assert.equal(r.heartRateReserve, 140);
    assert.deepEqual(ranges(r), [[130, 144], [144, 158], [158, 172], [172, 186], [186, 200]]);
  });

  test('age 40, resting 70 → max 180, reserve 110', () => {
    // 110 × 0.5 + 70 = 125, 136, 147, 158, 169, 180
    const r = calculateZones({ age: 40, restingHr: 70 });
    assert.equal(r.maxHr, 180);
    assert.equal(r.heartRateReserve, 110);
    assert.deepEqual(ranges(r), [[125, 136], [136, 147], [147, 158], [158, 169], [169, 180]]);
  });

  test('half values are rounded only for display (age 30, resting 65)', () => {
    // reserve 125: 127.5 → 128, 140, 152.5 → 153, 165, 177.5 → 178, 190
    const r = calculateZones({ age: 30, restingHr: 65 });
    assert.deepEqual(ranges(r), [[128, 140], [140, 153], [153, 165], [165, 178], [178, 190]]);
  });
});

describe('calculateZones — the five zones', () => {
  test('zones come in order with names warm-up … maximum and their intensities', () => {
    const r = calculateZones({ age: 25, restingHr: 55 });
    assert.deepEqual(r.zones.map((z) => z.name), ['warm-up', 'fat-burn', 'aerobic', 'anaerobic', 'maximum']);
    assert.deepEqual(r.zones.map((z) => z.intensity), ['50–60%', '60–70%', '70–80%', '80–90%', '90–100%']);
    assert.deepEqual(r.zones.map((z) => z.zone), [1, 2, 3, 4, 5]);
  });

  test('zone 5 always ends at the maximum heart rate', () => {
    const r = calculateZones({ age: 55, restingHr: 48 });
    assert.equal(r.zones[4].maxBpm, 220 - 55);
  });

  test('no current heart rate → no currentZone in the result', () => {
    const r = calculateZones({ age: 20, restingHr: 60 });
    assert.equal('currentZone' in r, false);
  });
});

describe('calculateZones — current heart rate, one case per category', () => {
  // age 20, resting 60 → boundaries 130 / 144 / 158 / 172 / 186 / 200
  const zoneOf = (currentHr) => calculateZones({ age: 20, restingHr: 60, currentHr }).currentZone;

  const cases = [
    [129, 'below-zones', 0],
    [135, 'warm-up', 1],
    [150, 'fat-burn', 2],
    [165, 'aerobic', 3],
    [180, 'anaerobic', 4],
    [195, 'maximum', 5],
    [201, 'above-max', 6],
  ];
  for (const [hr, name, zone] of cases) {
    test(`${hr} bpm → ${name}`, () => {
      const z = zoneOf(hr);
      assert.equal(z.name, name);
      assert.equal(z.zone, zone);
    });
  }

  test('boundary: exactly 50% (130 bpm) is already zone 1', () => {
    assert.equal(zoneOf(130).name, 'warm-up');
  });

  test('boundary: exactly 60% (144 bpm) belongs to zone 2, 143 to zone 1', () => {
    assert.equal(zoneOf(144).name, 'fat-burn');
    assert.equal(zoneOf(143).name, 'warm-up');
  });

  test('boundary: exactly the maximum (200 bpm) is zone 5, not above max', () => {
    assert.equal(zoneOf(200).name, 'maximum');
    assert.equal(zoneOf(200).intensityPercent, 100);
  });

  test('intensity percent of the heart-rate reserve: 158 bpm → 70%', () => {
    assert.equal(zoneOf(158).intensityPercent, 70);
    assert.equal(zoneOf(158).name, 'aerobic');
  });
});

test('calculateZones is pure: it does not change its input and repeats its output', () => {
  const input = Object.freeze({ age: 33, restingHr: 62, currentHr: 150 });
  assert.deepEqual(calculateZones(input), calculateZones(input));
});
