// Finds the class by :id for every /:id route. getById throws NotFoundError when there is
// no such class; Express 5 passes a rejected promise to the error handler by itself.

import { getById } from '../services/classes.service.js';

export async function loadItem(req, res, next) {
  res.locals.item = await getById(req.params.id);
  next();
}
