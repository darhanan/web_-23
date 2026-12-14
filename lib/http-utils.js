// Small helpers so that server.js does not repeat writeHead / end everywhere.

export const MAX_BODY_BYTES = 10 * 1024; // 10 KB

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function sendHtml(res, status, html, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html),
    ...headers,
  });
  res.end(html);
}

export function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...headers,
  });
  res.end(body);
}

export function sendText(res, status, text, contentType, headers = {}) {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(text),
    ...headers,
  });
  res.end(text);
}

export function sendEmpty(res, status, headers = {}) {
  res.writeHead(status, headers);
  res.end();
}

/**
 * Reads the request body as a stream, chunk by chunk.
 * Counts the bytes; when the total goes over `limit` it stops keeping the data
 * and rejects with a 413 error. The rest of the upload is drained and thrown
 * away, so the client still receives our 413 response instead of a reset.
 */
export function readBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (declared > limit) {
      req.resume(); // drain without storing
      reject(new HttpError(413, 'Payload too large'));
      return;
    }

    const chunks = [];
    let received = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      if (tooLarge) return;
      received += chunk.length;
      if (received > limit) {
        tooLarge = true;
        chunks.length = 0; // free what we kept so far
        reject(new HttpError(413, 'Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!tooLarge) resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

/** URLSearchParams → plain object { field: value }. */
export function parseQuery(searchParams) {
  return Object.fromEntries(searchParams);
}

/** application/x-www-form-urlencoded text → plain object. */
export function parseForm(text) {
  return Object.fromEntries(new URLSearchParams(text));
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
