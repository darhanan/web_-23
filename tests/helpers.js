// Shared setup: the application works with a temporary copy of the data file,
// so the tests never change data/classes.json.

import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, mock } from 'node:test';
import request from 'supertest';
import app from '../app.js';

const dir = await mkdtemp(join(tmpdir(), 'a2-test-'));
export const dataFile = join(dir, 'classes.json');
process.env.CLASSES_FILE = dataFile;

mock.method(console, 'log', () => {}); // no request log in the test output

beforeEach(() => copyFile(new URL('../data/classes.json', import.meta.url), dataFile));
after(() => rm(dir, { recursive: true, force: true }));

export const api = request(app);

/** A correct form. The date is always one year ahead, so the tests do not get old. */
export const validForm = (changes = {}) => ({
  title: 'Evening Yoga',
  type: 'yoga',
  level: 'beginner',
  trainer: 'Test Trainer',
  startsAt: `${new Date().getFullYear() + 1}-11-10T18:00`,
  durationMin: '60',
  capacity: '20',
  description: '',
  ...changes,
});

export const postForm = (url, data) => api.post(url).type('form').send(data);
export const allClasses = async () => (await api.get('/api/classes')).body;
