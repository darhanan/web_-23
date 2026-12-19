// validate(schema) is a factory: it gets a plain object with rules and returns a middleware.
//
//   { title: { type: 'string', required: true, min: 2, max: 200 } }
//
// type      string | number | integer | date | enum
// required  an empty value is an error
// min, max  length of a string, size of a number, earliest / latest date
// values    allowed values of an enum
// label     name of the field in the messages
//
// Success: req.valid has only the fields of the schema, with the right types.
// Failure: next(err) with a 400 error that has one message for each wrong field.

import { ValidationError } from '../lib/errors.js';
import { formatDateTime, parseDateTime } from '../lib/datetime.js';

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const input = req[source] ?? {}; // body is undefined when nothing was sent
    const values = {};
    const errors = {};

    for (const [field, rule] of Object.entries(schema)) {
      const { value, error } = checkField(input[field], rule, rule.label ?? field);
      if (error) errors[field] = error;
      else if (value !== undefined) values[field] = value;
    }

    if (Object.keys(errors).length > 0) {
      next(new ValidationError('Some values are not correct', errors));
      return;
    }
    req.valid = values;
    next();
  };
}

/** One raw value → { value } or { error }. */
function checkField(raw, rule, label) {
  // ?q=a&q=b gives an array. Every field here is a single text value.
  if (raw !== undefined && typeof raw !== 'string') return { error: `${label} must be a single value` };

  // Browsers send line breaks of a textarea as \r\n but count them as one character.
  const text = (raw ?? '').trim().replaceAll('\r\n', '\n');
  if (text === '') return rule.required ? { error: `${label} is required` } : {};

  return checkType[rule.type](text, rule, label);
}

const checkType = {
  string(text, rule, label) {
    return checkRange(text, text.length, rule, label, ' characters');
  },

  number(text, rule, label) {
    if (!/^-?\d+(\.\d+)?$/.test(text)) return { error: `${label} must be a number` };
    return checkRange(Number(text), Number(text), rule, label);
  },

  integer(text, rule, label) {
    if (!/^-?\d+$/.test(text)) return { error: `${label} must be a whole number` };
    return checkRange(Number(text), Number(text), rule, label);
  },

  date(text, rule, label) {
    const iso = parseDateTime(text);
    if (!iso) return { error: `${label} must be a valid date` };
    const time = Date.parse(iso);
    if (rule.min !== undefined && time < Date.parse(rule.min)) {
      return { error: `${label} must not be before ${formatDateTime(rule.min)}` };
    }
    if (rule.max !== undefined && time > Date.parse(rule.max)) {
      return { error: `${label} must not be after ${formatDateTime(rule.max)}` };
    }
    return { value: iso };
  },

  enum(text, rule, label) {
    if (!rule.values.includes(text)) return { error: `${label} must be one of: ${rule.values.join(', ')}` };
    return { value: text };
  },
};

function checkRange(value, size, { min, max }, label, unit = '') {
  if (min !== undefined && size < min) return { error: `${label} must be at least ${min}${unit}` };
  if (max !== undefined && size > max) return { error: `${label} must be at most ${max}${unit}` };
  return { value };
}
