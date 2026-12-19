import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { allClasses, api, postForm, validForm } from './helpers.js';

const idFrom = (res) => /^\/classes\/([\w-]{36})\?msg=/.exec(res.headers.location)?.[1];

describe('simple pages', () => {
  for (const url of ['/', '/about', '/classes', '/classes/new', '/calculator', '/css/style.css']) {
    test(`GET ${url} → 200`, () => api.get(url).expect(200));
  }

  test('the footer has the name and the student ID', async () => {
    const { text } = await api.get('/').expect(200);
    assert.match(text, /<footer[\s\S]*Darkhan Tynyshtyk[\s\S]*252650[\s\S]*<\/footer>/);
  });

  test('unknown URL → 404 HTML', () => api.get('/nope').expect(404).expect('Content-Type', /html/));
  test('broken URL → 400, not 500', () => api.get('/classes/%E0%A4%A').expect(400));
  test('body over 10 KB → 413', () =>
    postForm('/classes', validForm({ description: 'x'.repeat(11_000) })).expect(413));
});

describe('list', () => {
  test('the form keeps the selected values', async () => {
    const { text } = await api.get('/classes?q=ride&type=cycling&sort=title&order=desc').expect(200);
    assert.match(text, /name="q"[^>]*value="ride"/);
    for (const value of ['cycling', 'title', 'desc']) {
      assert.match(text, new RegExp(`value="${value}" selected`));
    }
  });

  test('invalid sort → 400 page', () => api.get('/classes?sort=password').expect(400).expect('Content-Type', /html/));

  test('pagination keeps the filters in the links', async () => {
    const { text } = await api.get('/classes?sort=title&limit=3&page=2').expect(200);
    assert.equal(text.match(/<li class="card">/g).length, 3);
    for (const [rel, page] of [['prev', '1'], ['next', '3']]) {
      const href = new RegExp(`rel="${rel}" href="([^"]+)"`).exec(text)[1].replaceAll('&amp;', '&');
      const query = Object.fromEntries(new URL(href, 'http://localhost').searchParams);
      assert.deepEqual(query, { sort: 'title', limit: '3', page });
    }
  });
});

describe('create, update, delete', () => {
  test('create → 303 → details page with a message', async () => {
    const res = await postForm('/classes', validForm()).expect(303);
    const page = await api.get(res.headers.location).expect(200);
    assert.match(page.text, /Class created/);
    assert.match(page.text, /Evening Yoga/);
  });

  test('invalid create → 400, the same form with messages and entered values', async () => {
    const before = await allClasses();
    const { text } = await postForm('/classes', validForm({ capacity: '500', type: '' })).expect(400);
    assert.match(text, /Capacity must be at most 100/);
    assert.match(text, /Type is required/);
    assert.match(text, /name="title" value="Evening Yoga"/);
    assert.match(text, /name="capacity" value="500"/);
    assert.equal((await allClasses()).length, before.length);
  });

  test('POST without a body → 400', () => api.post('/classes').expect(400));

  test('update changes the record, keeps id and createdAt, and can clear the description', async () => {
    const id = idFrom(await postForm('/classes', validForm({ description: 'old text' })).expect(303));
    const { body: old } = await api.get(`/api/classes/${id}`);

    await api.get(`/classes/${id}/edit`).expect(200).expect(/value="\d{4}-11-10T18:00"/);
    const res = await postForm(`/classes/${id}`, validForm({ title: 'New title' })).expect(303);
    assert.equal(res.headers.location, `/classes/${id}?msg=updated`);

    const { body: item } = await api.get(`/api/classes/${id}`);
    assert.equal(item.title, 'New title');
    assert.equal(item.createdAt, old.createdAt);
    assert.equal(item.description, undefined);
  });

  test('invalid update → 400 and the form still points to the same class', async () => {
    const [{ id }] = await allClasses();
    const { text } = await postForm(`/classes/${id}`, validForm({ title: '' })).expect(400);
    assert.match(text, /Title is required/);
    assert.match(text, new RegExp(`action="/classes/${id}"`));
  });

  test('delete → 303 to the list, then 404', async () => {
    const [{ id }] = await allClasses();
    const res = await api.post(`/classes/${id}/delete`).expect(303);
    assert.equal(res.headers.location, '/classes?msg=deleted');
    await api.get(`/classes/${id}`).expect(404);
  });

  test('unknown id → 404 on every /:id route', async () => {
    await api.get('/classes/unknown').expect(404);
    await api.get('/classes/unknown/edit').expect(404);
    await postForm('/classes/unknown', validForm()).expect(404);
    await api.post('/classes/unknown/delete').expect(404);
  });

  test('a script in the title is printed as text', async () => {
    const res = await postForm('/classes', validForm({ title: '<script>alert(1)</script>' })).expect(303);
    for (const url of [res.headers.location, '/classes?q=script']) {
      const { text } = await api.get(url).expect(200);
      assert.match(text, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
      assert.doesNotMatch(text, /<script>alert/);
    }
  });
});

describe('business rules', () => {
  const at = (time) => validForm().startsAt.replace('18:00', time);

  test('the same trainer at the same time → 409 with a message on the form', async () => {
    await postForm('/classes', validForm()).expect(303);
    const { text } = await postForm('/classes', validForm({ startsAt: at('18:30'), trainer: 'TEST trainer' })).expect(409);
    assert.match(text, /already teaches/);
    assert.match(text, /<form class="card form"/);
  });

  test('one class may start exactly when another ends; another trainer is free', async () => {
    await postForm('/classes', validForm()).expect(303);
    await postForm('/classes', validForm({ startsAt: at('19:00') })).expect(303);
    await postForm('/classes', validForm({ startsAt: at('17:00') })).expect(303);
    await postForm('/classes', validForm({ trainer: 'Another Trainer' })).expect(303);
  });

  test('a class does not conflict with itself, but conflicts with others on update', async () => {
    await postForm('/classes', validForm()).expect(303);
    const id = idFrom(await postForm('/classes', validForm({ startsAt: at('20:00') })).expect(303));
    await postForm(`/classes/${id}`, validForm({ startsAt: at('20:00'), capacity: '5' })).expect(303);
    await postForm(`/classes/${id}`, validForm({ startsAt: at('18:15') })).expect(409);
  });

  test('two requests at the same moment → only one is saved', async () => {
    const results = await Promise.all([1, 2].map(() => postForm('/classes', validForm())));
    assert.deepEqual(results.map((res) => res.status).sort(), [303, 409]);
  });

  test('start time in the past → 400', async () => {
    const { text } = await postForm('/classes', validForm({ startsAt: '2020-01-01T10:00' })).expect(400);
    assert.match(text, /Start time must be in the future/);
  });
});

describe('calculator page', () => {
  test('values → result', async () => {
    const { text } = await api.get('/calculator?age=20&restingHr=60').expect(200);
    assert.match(text, /130–144 bpm/);
  });

  test('wrong values → 400, the form with messages and entered values', async () => {
    const { text } = await api.get('/calculator?age=5&restingHr=').expect(400);
    assert.match(text, /Age must be between 10 and 100 years/);
    assert.match(text, /Resting heart rate is required/);
    assert.match(text, /value="5"/);
  });
});
