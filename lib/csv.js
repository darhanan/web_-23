// Bonus: history → CSV for GET /api/history.csv.

const COLUMNS = [
  'id', 'createdAt', 'age', 'restingHr', 'currentHr', 'maxHr', 'heartRateReserve',
  'zone1', 'zone2', 'zone3', 'zone4', 'zone5', 'currentZone',
];

/** Quotes a value when it has a comma, a quote or a line break. */
function cell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(records) {
  const lines = [COLUMNS.join(',')];
  for (const r of records) {
    const zones = r.result.zones.map((z) => `${z.minBpm}-${z.maxBpm}`);
    lines.push([
      r.id, r.createdAt, r.input.age, r.input.restingHr, r.input.currentHr,
      r.result.maxHr, r.result.heartRateReserve, ...zones, r.result.currentZone?.name,
    ].map(cell).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
