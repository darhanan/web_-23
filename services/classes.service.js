// Business rules of fitness classes. No req, res or status codes here.

import { randomUUID } from 'node:crypto';
import * as repository from '../models/classes.repository.js';
import { ConflictError, NotFoundError, ValidationError } from '../lib/errors.js';
import { formatDateTime } from '../lib/datetime.js';

const SEARCH_FIELDS = ['title', 'trainer', 'description'];
const DEFAULT_PAGE_SIZE = 6;

// ---- reading ---------------------------------------------------------------

/** Search + filter + sort. */
export async function search({ q, type, sort = 'startsAt', order = 'asc' } = {}) {
  let classes = await repository.findAll();

  if (q) {
    const text = q.toLowerCase();
    classes = classes.filter((item) =>
      SEARCH_FIELDS.some((field) => item[field]?.toLowerCase().includes(text)));
  }
  if (type) classes = classes.filter((item) => item.type === type);

  const direction = order === 'desc' ? -1 : 1;
  return classes.sort((a, b) => direction * compare(a[sort], b[sort]));
}

/** The same list, cut into pages. A page after the last one shows the last one. */
export async function searchPage({ page = 1, limit = DEFAULT_PAGE_SIZE, ...filters }) {
  const classes = await search(filters);
  const pages = Math.max(1, Math.ceil(classes.length / limit));
  const current = Math.min(page, pages);
  const start = (current - 1) * limit;
  return { items: classes.slice(start, start + limit), total: classes.length, page: current, pages };
}

export async function getById(id) {
  const item = await repository.findById(id);
  if (!item) throw new NotFoundError('This class does not exist. It may have been deleted.');
  return item;
}

// ---- writing ---------------------------------------------------------------

export function create(data) {
  return oneAtATime(async () => {
    checkStartsInFuture(data);
    await checkTrainerIsFree(data);

    const now = new Date().toISOString();
    return repository.insert({ id: randomUUID(), ...data, createdAt: now, updatedAt: now });
  });
}

export function update(id, data) {
  return oneAtATime(async () => {
    const old = await getById(id);
    // A class that has already started can still get a new description or level,
    // so the date is checked only when it changes.
    if (data.startsAt !== old.startsAt) checkStartsInFuture(data);
    await checkTrainerIsFree(data, id);

    return repository.replace(id, {
      id, ...data, createdAt: old.createdAt, updatedAt: new Date().toISOString(),
    });
  });
}

export function remove(id) {
  return oneAtATime(async () => {
    await getById(id);
    await repository.remove(id);
  });
}

// ---- rules -----------------------------------------------------------------

function checkStartsInFuture({ startsAt }) {
  if (new Date(startsAt) <= new Date()) {
    const message = 'Start time must be in the future';
    throw new ValidationError(message, { startsAt: message });
  }
}

/** Main rule: a trainer cannot lead two classes at the same time. */
async function checkTrainerIsFree(data, ownId) {
  const classes = await repository.findAll();
  const start = startOf(data);
  const end = endOf(data);

  const clash = classes.find((other) =>
    other.id !== ownId
    && sameName(other.trainer, data.trainer)
    && start < endOf(other) // "<", not "<=": one class may start
    && startOf(other) < end); // exactly when another one ends

  if (clash) {
    const message = `${clash.trainer} already teaches "${clash.title}" from `
      + `${formatDateTime(clash.startsAt)} to ${formatDateTime(endOf(clash))}. `
      + 'Choose another time or trainer.';
    throw new ConflictError(message, { startsAt: message });
  }
}

// ---- helpers ---------------------------------------------------------------

const startOf = (item) => new Date(item.startsAt).getTime();
const endOf = (item) => startOf(item) + item.durationMin * 60_000;
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

function compare(a, b) {
  return typeof a === 'string' ? a.localeCompare(b) : a - b;
}

// "Check the rule, then write" must not be interrupted by another request. Otherwise two
// requests could both see a free trainer and both be saved. Writes wait for each other here.
let queue = Promise.resolve();

function oneAtATime(task) {
  const result = queue.then(task);
  queue = result.catch(() => {}); // a failed write must not block the next one
  return result;
}
