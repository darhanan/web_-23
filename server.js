// A1 — plain Node.js HTTP server (no Express, no dependencies).
// Variant 3: Gym and Fitness Class Booking — heart-rate training zones.

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

import { calculateZones } from './lib/calculator.js';
import { validateZonesInput, validateLimit } from './lib/validate.js';
import { addRecord, getHistory, clearHistory } from './lib/storage.js';
import {
  sendHtml, sendJson, sendText, sendEmpty, readBody, parseQuery, parseForm, HttpError,
} from './lib/http-utils.js';
import {
  renderTemplate, formVars, resultPage, historyPage, aboutPage, errorPage,
} from './lib/views.js';
import { toCsv } from './lib/csv.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(ROOT, 'public');

// Optional .env support without packages (Node 21.7+). Missing file is fine.
try { process.loadEnvFile?.(join(ROOT, '.env')); } catch { /* no .env */ }

const PORT = Number(process.env.PORT) || 3000;

// ---- shared logic ------------------------------------------------------------

/** Validated values → calculation → saved record { id, input, result, createdAt }. */
async function calculateAndSave(values) {
  const result = calculateZones(values);
  const record = {
    id: randomUUID(),
    input: values,
    result,
    createdAt: new Date().toISOString(),
  };
  await addRecord(record);
  return record;
}

async function renderForm(values, errors) {
  const template = await readFile(join(PUBLIC_DIR, 'index.html'), 'utf8');
  return renderTemplate(template, formVars(values, errors));
}

// ---- handlers ---------------------------------------------------------------

async function showForm(req, res) {
  sendHtml(res, 200, await renderForm());
}

async function serveCss(req, res) {
  const css = await readFile(join(PUBLIC_DIR, 'style.css'), 'utf8');
  sendText(res, 200, css, 'text/css; charset=utf-8');
}

async function calculateFromForm(req, res) {
  const body = await readBody(req); // throws HttpError(413) when > 10 KB
  const raw = parseForm(body);
  const { ok, values, errors } = validateZonesInput(raw);

  if (!ok) {
    // 400 + the same form, with every error and the values the user typed
    sendHtml(res, 400, await renderForm(raw, errors));
    return;
  }

  const record = await calculateAndSave(values);
  const recent = await getHistory(10);
  sendHtml(res, 200, resultPage(record, recent));
}

async function calculateFromQuery(req, res, url) {
  const { ok, values, errors } = validateZonesInput(parseQuery(url.searchParams));
  if (!ok) {
    sendJson(res, 400, { error: 'ValidationError', details: errors });
    return;
  }
  const record = await calculateAndSave(values);
  sendJson(res, 200, {
    id: record.id,
    input: record.input,
    result: record.result,
    calculatedAt: record.createdAt,
  });
}

async function listHistory(req, res, url) {
  const limit = validateLimit(url.searchParams.get('limit') ?? undefined);
  if (!limit.ok) {
    sendJson(res, 400, { error: 'ValidationError', details: { limit: limit.error } });
    return;
  }
  sendJson(res, 200, await getHistory(limit.value));
}

async function deleteHistory(req, res) {
  await clearHistory();
  sendEmpty(res, 204);
}

async function historyCsv(req, res) {
  const csv = toCsv(await getHistory());
  sendText(res, 200, csv, 'text/csv; charset=utf-8', {
    'Content-Disposition': 'attachment; filename="history.csv"',
  });
}

async function showHistory(req, res) {
  sendHtml(res, 200, historyPage(await getHistory(10)));
}

async function showAbout(req, res) {
  sendHtml(res, 200, aboutPage());
}

// ---- route table ------------------------------------------------------------
// "METHOD /path" → handler. 404 and 405 are decided in one place (route()).

const routes = new Map([
  ['GET /', showForm],
  ['GET /style.css', serveCss],
  ['POST /calculate', calculateFromForm],
  ['GET /api/calculate', calculateFromQuery],
  ['GET /api/history', listHistory],
  ['DELETE /api/history', deleteHistory],
  ['GET /api/history.csv', historyCsv],
  ['GET /history', showHistory],
  ['GET /about', showAbout],
]);

/** Methods that exist for a path, e.g. ['GET', 'DELETE'] for /api/history. */
function allowedMethods(pathname) {
  return [...routes.keys()]
    .filter((key) => key.slice(key.indexOf(' ') + 1) === pathname)
    .map((key) => key.slice(0, key.indexOf(' ')));
}

const isApi = (pathname) => pathname.startsWith('/api/');

function sendError(res, pathname, status, title, message, headers = {}) {
  if (isApi(pathname)) {
    sendJson(res, status, { error: title.replaceAll(' ', ''), message }, headers);
  } else {
    sendHtml(res, status, errorPage(status, title, message), headers);
  }
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;
  const handler = routes.get(`${req.method} ${pathname}`);

  try {
    if (handler) {
      await handler(req, res, url);
      return;
    }

    const allowed = allowedMethods(pathname);
    if (allowed.length > 0) {
      sendError(res, pathname, 405, 'Method Not Allowed',
        `${req.method} is not allowed here. Allowed: ${allowed.join(', ')}.`,
        { Allow: allowed.join(', ') });
      return;
    }

    sendError(res, pathname, 404, 'Not Found', `There is no page at ${pathname}.`);
  } catch (err) {
    if (res.headersSent) {
      // Never call writeHead twice (ERR_HTTP_HEADERS_SENT) — just close.
      console.error(err);
      res.end();
      return;
    }
    if (err instanceof HttpError && err.status === 413) {
      sendError(res, pathname, 413, 'Payload Too Large', 'The request body must be 10 KB or smaller.',
        { Connection: 'close' });
      return;
    }
    // Storage problems and bugs: log the details, show a generic message.
    console.error(`[500] ${req.method} ${req.url}:`, err.message, err.cause?.message ?? '');
    sendError(res, pathname, 500, 'Internal Server Error', 'Something went wrong on the server. Please try again later.');
  }
}

// ---- server -----------------------------------------------------------------

export function createServer() {
  return http.createServer((req, res) => {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });
    route(req, res);
  });
}

// Start listening only when run as `node server.js` (not when imported by tests).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createServer().listen(PORT, () => {
    console.log(`PulseGym A1 server: http://localhost:${PORT}`);
  });
}
