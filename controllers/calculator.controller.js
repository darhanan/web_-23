import { calculate } from '../services/calculator.service.js';

/** GET /calculator: an empty form, or the form with the result when values are sent. */
export function page(req, res) {
  const isSubmitted = Object.keys(req.query).length > 0;
  res.render('calculator', {
    values: req.query,
    errors: {},
    result: isSubmitted ? calculate(req.query).result : undefined,
  });
}

/** GET /api/calculate */
export function apiCalculate(req, res) {
  res.json(calculate(req.query));
}
