// npm run seed — adds one sample record to data/history.json.
// The record carries the personal element required by the course rules.

import { randomUUID } from 'node:crypto';
import { calculateZones } from '../lib/calculator.js';
import { addRecord } from '../lib/storage.js';
import { STUDENT } from '../lib/student.js';

const input = { age: 20, restingHr: 60, currentHr: 158 };

const record = {
  id: randomUUID(),
  input,
  result: calculateZones(input),
  createdAt: new Date().toISOString(),
  createdBy: `${STUDENT.fullName}, student ID ${STUDENT.studentId}`,
};

await addRecord(record);
console.log(`Seed record added: ${record.id} (${record.createdBy})`);
