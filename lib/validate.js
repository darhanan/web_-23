// Server-side validation of the raw input (strings from a form or a query).
// The same LIMITS are injected into the HTML form (min / max), so the client
// limits and the server limits can never drift apart.

export const LIMITS = {
  age: { min: 10, max: 100, unit: 'years', label: 'Age' },
  restingHr: { min: 30, max: 120, unit: 'bpm', label: 'Resting heart rate' },
  currentHr: { min: 40, max: 230, unit: 'bpm', label: 'Current heart rate' },
};

export const HISTORY_LIMIT = { min: 1, max: 100, default: 20 };

const WHOLE_NUMBER = /^-?\d+$/;

/** Turns one raw value into { value } or { error }. Never calls Number('') . */
function checkInteger(raw, field, { required }) {
  const { min, max, unit, label } = LIMITS[field];
  const text = typeof raw === 'string' ? raw.trim() : '';

  if (text === '') {
    return required ? { error: `${label} is required` } : { value: undefined };
  }
  // Check the text first, convert afterwards: Number('') is 0 and
  // Number('12abc') is NaN, so we never trust Number() on its own.
  if (!WHOLE_NUMBER.test(text)) {
    return { error: `${label} must be a whole number` };
  }
  const value = Number(text);
  if (value < min || value > max) {
    return { error: `${label} must be between ${min} and ${max} ${unit}` };
  }
  return { value };
}

/**
 * @param {Record<string, string | undefined>} raw
 * @returns {{ ok: boolean, values: object, errors: Record<string, string> }}
 */
export function validateZonesInput(raw = {}) {
  const errors = {};
  const values = {};

  const fields = [
    ['age', true],
    ['restingHr', true],
    ['currentHr', false],
  ];

  for (const [field, required] of fields) {
    const checked = checkInteger(raw[field], field, { required });
    if (checked.error) errors[field] = checked.error;
    else if (checked.value !== undefined) values[field] = checked.value;
  }

  // Cross-field rule: the Karvonen formula needs resting HR < max HR.
  if (!errors.age && !errors.restingHr) {
    const maxHr = 220 - values.age;
    if (values.restingHr >= maxHr) {
      errors.restingHr = `Resting heart rate must be lower than the maximum heart rate (${maxHr} bpm for age ${values.age})`;
    }
  }

  return { ok: Object.keys(errors).length === 0, values, errors };
}

/** Validates ?limit= for GET /api/history. */
export function validateLimit(raw) {
  if (raw === undefined) return { ok: true, value: HISTORY_LIMIT.default };
  const text = String(raw).trim();
  const { min, max } = HISTORY_LIMIT;
  if (!WHOLE_NUMBER.test(text) || Number(text) < min || Number(text) > max) {
    return { ok: false, error: `Limit must be a whole number between ${min} and ${max}` };
  }
  return { ok: true, value: Number(text) };
}
