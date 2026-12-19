// The only place that turns an error into a response.
// Express recognises an error handler by its four parameters, so `next` must stay here.

import { STATUS_CODES } from 'node:http';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err); // too late for a new response: Express closes the connection
    return;
  }

  // Our own errors have a status; so do the errors of Express itself
  // (400 for a broken URL, 413 for a too large body). Everything else is a bug → 500.
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  const title = STATUS_CODES[status] ?? 'Error';
  let message = err.message;

  if (status === 500) {
    console.error(err.stack ?? err);
    message = 'Something went wrong on the server. Please try again later.';
  }

  res.status(status);

  if (req.originalUrl.startsWith('/api/')) {
    res.json({ error: err.code && status < 500 ? err.code : title.replaceAll(' ', ''), message, details: err.fields });
    return;
  }

  if (err.fields && res.locals.formView) {
    const values = (req.method === 'POST' ? req.body : req.query) ?? {};
    res.render(res.locals.formView, { values, errors: err.fields });
    return;
  }

  res.render('error', { status, title, message, details: Object.values(err.fields ?? {}) });
}
