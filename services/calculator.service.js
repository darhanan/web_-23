// The A1 calculator: the A1 validation and the A1 pure function, connected.

import { calculateZones } from '../lib/calculator.js';
import { validateZonesInput } from '../lib/validate.js';
import { ValidationError } from '../lib/errors.js';

/** @param {object} raw text values from the form or the query string */
export function calculate(raw) {
  const { ok, values, errors } = validateZonesInput(raw);
  if (!ok) throw new ValidationError('Some values are not correct', errors);
  return { input: values, result: calculateZones(values) };
}
