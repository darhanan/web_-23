// Runs only when no route has answered, because it is registered after all routes.

import { NotFoundError } from '../lib/errors.js';

export function notFound(req, res, next) {
  next(new NotFoundError(`There is nothing at ${req.originalUrl}`));
}
