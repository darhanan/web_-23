// Data access: the only file that knows where the classes are stored.
// In A3 this file is replaced by PostgreSQL; the function names stay the same.

import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

// Read on every call, so the tests can point CLASSES_FILE to a temporary file.
const dataFile = () => resolve(ROOT, process.env.CLASSES_FILE || 'data/classes.json');

async function save(classes) {
  const file = dataFile();
  await mkdir(dirname(file), { recursive: true });
  // Write a temporary file, then rename it: a crash never leaves half a file.
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(classes, null, 2)}\n`, 'utf8');
  await rename(tmp, file);
}

export async function findAll() {
  try {
    return JSON.parse(await readFile(dataFile(), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return []; // no file yet → no classes
    throw err;
  }
}

export async function findById(id) {
  const classes = await findAll();
  return classes.find((item) => item.id === id) ?? null;
}

export async function insert(item) {
  const classes = await findAll();
  classes.push(item);
  await save(classes);
  return item;
}

export async function replace(id, item) {
  const classes = await findAll();
  await save(classes.map((old) => (old.id === id ? item : old)));
  return item;
}

export async function remove(id) {
  const classes = await findAll();
  await save(classes.filter((item) => item.id !== id));
}
