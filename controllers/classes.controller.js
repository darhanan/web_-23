// Controllers read the request, call the service and choose the response.
// The "api" functions use the same service and differ only in res.json / res.render.

import * as classes from '../services/classes.service.js';
import { toInputValue } from '../lib/datetime.js';

const MESSAGES = { created: 'Class created', updated: 'Class updated', deleted: 'Class deleted' };
const messageFor = (key) => (Object.hasOwn(MESSAGES, key) ? MESSAGES[key] : undefined);

// ---- pages -------------------------------------------------------------------

export async function list(req, res) {
  const filters = req.valid;
  const result = await classes.searchPage(filters);

  // Link to another page of the list that keeps the search, the filter and the sort.
  const pageUrl = (page) => `/classes?${new URLSearchParams({ ...filters, page })}`;

  res.render('classes/list', { ...result, filters, pageUrl, message: messageFor(req.query.msg) });
}

export function show(req, res) {
  res.render('classes/show', { message: messageFor(req.query.msg) }); // item: see loadItem
}

export function newForm(req, res) {
  res.render('classes/form', { values: {}, errors: {} });
}

export async function create(req, res) {
  const item = await classes.create(req.valid);
  res.redirect(303, `/classes/${item.id}?msg=created`);
}

export function editForm(req, res) {
  const { item } = res.locals;
  res.render('classes/form', { values: { ...item, startsAt: toInputValue(item.startsAt) }, errors: {} });
}

export async function update(req, res) {
  const item = await classes.update(req.params.id, req.valid);
  res.redirect(303, `/classes/${item.id}?msg=updated`);
}

export async function remove(req, res) {
  await classes.remove(req.params.id);
  res.redirect(303, '/classes?msg=deleted');
}

// ---- JSON --------------------------------------------------------------------

export async function apiList(req, res) {
  res.json(await classes.search(req.valid));
}

export function apiShow(req, res) {
  res.json(res.locals.item);
}
