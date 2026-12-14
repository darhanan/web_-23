// Persistence: data/history.json, read and written with fs/promises only.
//
// Records are appended in order (oldest first in the file); readers get them
// newest first. Every write goes through a promise queue, so two requests
// that arrive at the same time cannot overwrite each other's record.

import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export class StorageError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'StorageError';
  }
}

/** Path is read on every call, so tests can point HISTORY_FILE to a temp file. */
export function historyFile() {
  return resolve(PROJECT_ROOT, process.env.HISTORY_FILE || 'data/history.json');
}

async function readAll() {
  let text;
  try {
    text = await readFile(historyFile(), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return []; // missing file → start with an empty array
    throw new StorageError('Cannot read the history file', { cause: err });
  }
  if (text.trim() === '') return [];

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new StorageError('The history file is corrupted (invalid JSON)', { cause: err });
  }
  if (!Array.isArray(data)) {
    throw new StorageError('The history file is corrupted (expected an array)');
  }
  return data;
}

/** Writes to a temp file first, then renames it: a crash never leaves half a file. */
async function writeAll(records) {
  const file = historyFile();
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(records, null, 2) + '\n', 'utf8');
  await rename(tmp, file);
}

// ---- promise queue ---------------------------------------------------------
// Each task starts only after the previous one has finished (or failed).
let queue = Promise.resolve();

function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => {}); // a failed task must not block the next ones
  return run;
}

// ---- public API ------------------------------------------------------------

/** Newest first. */
export async function getHistory(limit = Infinity) {
  const records = await readAll();
  return records.slice(-limit).reverse();
}

export function addRecord(record) {
  return enqueue(async () => {
    const records = await readAll();
    records.push(record);
    await writeAll(records);
    return record;
  });
}

export function clearHistory() {
  return enqueue(() => writeAll([]));
}
