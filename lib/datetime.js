// Dates are stored in UTC (ISO 8601). People read and type the local time of the gym.
// <input type="datetime-local"> sends "2027-02-01T18:30" without a time zone, so we add
// the zone of the gym ourselves. Otherwise the result would depend on the server's zone.

const GYM_TIME_ZONE = 'Asia/Almaty';
const GYM_UTC_OFFSET = '+05:00'; // Kazakhstan has one zone and no summer time

const FORMAT = /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

const readable = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: GYM_TIME_ZONE,
});

/** Text → ISO string in UTC, or null when it is not a real date. */
export function parseDateTime(text) {
  const match = FORMAT.exec(text);
  if (!match) return null;
  const [, day, zone] = match;

  // JavaScript turns 30 February into 2 March. We reject such dates instead.
  const calendarDay = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(calendarDay.getTime()) || !calendarDay.toISOString().startsWith(day)) return null;

  let full = text;
  if (text === day) full += 'T00:00';
  if (!zone) full += GYM_UTC_OFFSET;
  const date = new Date(full);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** ISO string → "2027-02-01T18:30" for <input type="datetime-local">. */
export function toInputValue(iso) {
  // The Swedish locale prints "2027-02-01 18:30", which is almost the format we need.
  return new Date(iso)
    .toLocaleString('sv-SE', { timeZone: GYM_TIME_ZONE, dateStyle: 'short', timeStyle: 'short' })
    .replace(' ', 'T');
}

/** ISO string → "1 Feb 2027, 18:30" for pages and messages. */
export function formatDateTime(iso) {
  return readable.format(new Date(iso));
}
