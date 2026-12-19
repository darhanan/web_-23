// The rules for one fitness class. The same object is used by
//   - validate(classSchema) for create AND update,
//   - views/classes/form.ejs for required / min / max of the inputs.

export const TYPES = ['yoga', 'pilates', 'crossfit', 'boxing', 'cycling', 'stretching'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const SORT_FIELDS = ['startsAt', 'title', 'durationMin', 'capacity'];

export const classSchema = {
  title: { type: 'string', label: 'Title', required: true, min: 2, max: 100 },
  type: { type: 'enum', label: 'Type', required: true, values: TYPES },
  level: { type: 'enum', label: 'Level', required: true, values: LEVELS },
  trainer: { type: 'string', label: 'Trainer', required: true, min: 2, max: 80 },
  startsAt: { type: 'date', label: 'Start time', required: true },
  durationMin: { type: 'integer', label: 'Duration', required: true, min: 15, max: 180 },
  capacity: { type: 'integer', label: 'Capacity', required: true, min: 1, max: 100 },
  description: { type: 'string', label: 'Description', max: 500 },
};

// Query parameters of the list: search, filter and sort (page and JSON endpoint).
export const listSchema = {
  q: { type: 'string', label: 'Search', max: 100 },
  type: { type: 'enum', label: 'Type', values: TYPES },
  sort: { type: 'enum', label: 'Sort', values: SORT_FIELDS },
  order: { type: 'enum', label: 'Order', values: ['asc', 'desc'] },
};

// The HTML page also has pagination.
export const listPageSchema = {
  ...listSchema,
  page: { type: 'integer', label: 'Page', min: 1 },
  limit: { type: 'integer', label: 'Limit', min: 1, max: 50 },
};
