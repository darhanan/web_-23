// Logs one line per request: method, URL, status and duration.
// The status is known only when the response is finished, so we wait for 'finish'.

export function logger(req, res, next) {
  const started = performance.now();
  res.on('finish', () => {
    const ms = (performance.now() - started).toFixed(1);
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
}
