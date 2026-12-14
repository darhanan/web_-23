// Variant 3 — Gym and Fitness Class Booking.
// A1 calculator: heart-rate training zones with the Karvonen formula.
//
//   max HR  = 220 − age
//   reserve = max HR − resting HR            (heart-rate reserve, HRR)
//   zone HR = reserve × intensity + resting HR
//
// This module is a pure function: it gets plain values and returns a plain
// object. No files, no request, no console. That is why it is easy to test
// and can be reused in A2.

export const ZONES = [
  { zone: 1, name: 'warm-up', label: 'Warm-up', from: 50, to: 60 },
  { zone: 2, name: 'fat-burn', label: 'Fat burn', from: 60, to: 70 },
  { zone: 3, name: 'aerobic', label: 'Aerobic', from: 70, to: 80 },
  { zone: 4, name: 'anaerobic', label: 'Anaerobic', from: 80, to: 90 },
  { zone: 5, name: 'maximum', label: 'Maximum', from: 90, to: 100 },
];

// Categories for the optional "current heart rate" input.
export const BELOW_ZONES = { zone: 0, name: 'below-zones', label: 'Below training zones' };
export const ABOVE_MAX = { zone: 6, name: 'above-max', label: 'Above estimated maximum' };

/**
 * Heart rate (not rounded) for an intensity given in percent.
 * Percent is an integer, so reserve * percent / 100 has no 0.1 + 0.2 issues.
 */
function heartRateAt(reserve, restingHr, percent) {
  return (reserve * percent) / 100 + restingHr;
}

/**
 * @param {{ age: number, restingHr: number, currentHr?: number }} input
 * @returns {{
 *   maxHr: number,
 *   heartRateReserve: number,
 *   zones: Array<{ zone: number, name: string, label: string, intensity: string, minBpm: number, maxBpm: number }>,
 *   currentZone?: { zone: number, name: string, label: string, intensityPercent: number }
 * }}
 */
export function calculateZones({ age, restingHr, currentHr }) {
  const maxHr = 220 - age;
  const reserve = maxHr - restingHr;

  // Only the displayed bpm values are rounded. The boundaries used for the
  // current-zone check below are the exact, unrounded numbers.
  const zones = ZONES.map((z) => ({
    zone: z.zone,
    name: z.name,
    label: z.label,
    intensity: `${z.from}–${z.to}%`,
    minBpm: Math.round(heartRateAt(reserve, restingHr, z.from)),
    maxBpm: Math.round(heartRateAt(reserve, restingHr, z.to)),
  }));

  const result = { maxHr, heartRateReserve: reserve, zones };

  if (currentHr !== undefined && currentHr !== null) {
    result.currentZone = classifyHeartRate(currentHr, restingHr, reserve);
  }

  return result;
}

/**
 * Which zone does a measured heart rate fall into?
 * A zone includes its lower boundary; zone 5 also includes the maximum.
 */
export function classifyHeartRate(heartRate, restingHr, reserve) {
  const intensityPercent = Math.round(((heartRate - restingHr) / reserve) * 1000) / 10;
  const pick = (zone) => ({ zone: zone.zone, name: zone.name, label: zone.label, intensityPercent });

  if (heartRate < heartRateAt(reserve, restingHr, ZONES[0].from)) return pick(BELOW_ZONES);
  if (heartRate > heartRateAt(reserve, restingHr, 100)) return pick(ABOVE_MAX);

  const found = ZONES.find(
    (z) =>
      heartRate >= heartRateAt(reserve, restingHr, z.from) &&
      (heartRate < heartRateAt(reserve, restingHr, z.to) || z.to === 100),
  );
  return pick(found);
}
