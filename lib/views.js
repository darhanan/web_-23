// HTML rendering. Every value that came from a user goes through escapeHtml.

import { escapeHtml } from './http-utils.js';
import { LIMITS } from './validate.js';
import { STUDENT } from './student.js';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Almaty',
});

export function formatDate(iso) {
  return dateFormat.format(new Date(iso));
}

/**
 * Tiny template engine: {{name}} is escaped, {{{name}}} is inserted as is.
 * Unknown keys become an empty string.
 */
export function renderTemplate(template, vars) {
  return template
    .replace(/\{\{\{(\w+)\}\}\}/g, (_, key) => String(vars[key] ?? ''))
    .replace(/\{\{(\w+)\}\}/g, (_, key) => escapeHtml(vars[key]));
}

export function footer() {
  return `<footer class="site-footer">
    <p>${escapeHtml(STUDENT.fullName)} · Student ID ${escapeHtml(STUDENT.studentId)} · ${escapeHtml(STUDENT.group)}</p>
    <p>WT (B) 1208 · Assignment 1 · Variant ${STUDENT.variant}: ${escapeHtml(STUDENT.domain)}</p>
  </footer>`;
}

function header(active) {
  const link = (href, text, key) =>
    `<a href="${href}"${active === key ? ' aria-current="page"' : ''}>${text}</a>`;
  return `<header class="site-header">
    <a class="brand" href="/"><span class="brand-mark" aria-hidden="true">♥</span> PulseGym</a>
    <nav aria-label="Main">
      ${link('/', 'Calculator', 'home')}
      ${link('/history', 'History', 'history')}
      ${link('/about', 'About', 'about')}
    </nav>
  </header>`;
}

export function layout({ title, body, active = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · PulseGym</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  ${header(active)}
  <main class="container">
    ${body}
  </main>
  ${footer()}
</body>
</html>`;
}

/** Variables for public/index.html: entered values, errors and the shared limits. */
export function formVars(values = {}, errors = {}) {
  const vars = { footer: footer(), header: header('home') };

  for (const [field, limit] of Object.entries(LIMITS)) {
    vars[field] = values[field] ?? '';
    vars[`${field}Min`] = limit.min;
    vars[`${field}Max`] = limit.max;
    vars[`${field}Error`] = errors[field] ?? '';
    vars[`${field}Invalid`] = errors[field] ? 'true' : 'false';
  }

  const messages = Object.values(errors);
  vars.errorSummary = messages.length
    ? `<div class="alert" role="alert">
        <h2>Please fix ${messages.length} ${messages.length === 1 ? 'error' : 'errors'}</h2>
        <ul>${messages.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>
      </div>`
    : '';
  return vars;
}

function zoneBadge(zone) {
  return `<span class="badge zone-${zone.name}">${zone.zone >= 1 && zone.zone <= 5 ? `Zone ${zone.zone} · ` : ''}${escapeHtml(zone.label)}</span>`;
}

function zoneBar(result) {
  return `<div class="zone-bar" aria-hidden="true">
    ${result.zones.map((z) => `<div class="zone-${z.name}"><span>${z.minBpm}</span></div>`).join('')}
    <span class="zone-bar-end">${result.maxHr}</span>
  </div>`;
}

function historyTable(records) {
  if (records.length === 0) {
    return '<p class="muted">No calculations yet.</p>';
  }
  const rows = records
    .map((r) => {
      const z = r.result.zones;
      const current = r.result.currentZone
        ? `<span class="cell-value">${r.input.currentHr} bpm ${zoneBadge(r.result.currentZone)}</span>`
        : '<span class="muted">—</span>';
      return `<tr>
        <td data-label="When">${escapeHtml(formatDate(r.createdAt))}</td>
        <td data-label="Age">${escapeHtml(r.input.age)}</td>
        <td data-label="Resting HR">${escapeHtml(r.input.restingHr)} bpm</td>
        <td data-label="Max HR">${escapeHtml(r.result.maxHr)} bpm</td>
        <td data-label="Zones">${z[0].minBpm}–${z[4].maxBpm} bpm</td>
        <td data-label="Current HR">${current}</td>
      </tr>`;
    })
    .join('');
  return `<div class="table-wrap"><table class="history">
    <thead><tr><th>When</th><th>Age</th><th>Resting HR</th><th>Max HR</th><th>Zones 1–5</th><th>Current HR</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

export function resultPage(record, recent) {
  const { input, result } = record;
  const current = result.currentZone
    ? `<section class="card highlight zone-${result.currentZone.name}-soft">
        <h2>Your current heart rate</h2>
        <p class="big">${escapeHtml(input.currentHr)} bpm ${zoneBadge(result.currentZone)}</p>
        <p class="muted">${result.currentZone.intensityPercent}% of your heart-rate reserve</p>
      </section>`
    : '';

  const rows = result.zones
    .map(
      (z) => `<tr class="zone-row zone-${z.name}-soft${result.currentZone?.name === z.name ? ' is-current' : ''}">
        <td data-label="Zone">${zoneBadge(z)}</td>
        <td data-label="Intensity">${z.intensity}</td>
        <td data-label="Heart rate"><strong>${z.minBpm}–${z.maxBpm}</strong> bpm</td>
      </tr>`,
    )
    .join('');

  const body = `
    <h1>Your training zones</h1>
    <section class="card">
      <h2>Input</h2>
      <dl class="facts">
        <div><dt>Age</dt><dd>${escapeHtml(input.age)} years</dd></div>
        <div><dt>Resting heart rate</dt><dd>${escapeHtml(input.restingHr)} bpm</dd></div>
        ${input.currentHr !== undefined ? `<div><dt>Current heart rate</dt><dd>${escapeHtml(input.currentHr)} bpm</dd></div>` : ''}
      </dl>
      <dl class="facts">
        <div><dt>Max heart rate (220 − age)</dt><dd>${result.maxHr} bpm</dd></div>
        <div><dt>Heart-rate reserve</dt><dd>${result.heartRateReserve} bpm</dd></div>
      </dl>
    </section>
    ${current}
    <section class="card">
      <h2>Five zones (Karvonen)</h2>
      ${zoneBar(result)}
      <div class="table-wrap"><table class="zones">
        <thead><tr><th>Zone</th><th>Intensity</th><th>Heart rate</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </section>
    <p class="actions">
      <a class="button" href="/">Calculate again</a>
      <a class="button secondary" href="#recent">Last 10 calculations</a>
    </p>
    <section class="card" id="recent">
      <h2>Last 10 calculations</h2>
      ${historyTable(recent)}
      <p><a href="/history">Open the history page</a></p>
    </section>`;
  return layout({ title: 'Result', body });
}

export function historyPage(records) {
  const body = `
    <h1>Last ${records.length === 1 ? 'calculation' : `${records.length} calculations`}</h1>
    <section class="card">${historyTable(records)}</section>
    <p class="actions">
      <a class="button" href="/">Calculate again</a>
      <a class="button secondary" href="/api/history.csv">Download CSV</a>
    </p>`;
  return layout({ title: 'History', body, active: 'history' });
}

export function aboutPage() {
  const body = `
    <h1>About this project</h1>
    <section class="card">
      <dl class="facts">
        <div><dt>Student</dt><dd>${escapeHtml(STUDENT.fullName)}</dd></div>
        <div><dt>Student ID</dt><dd>${escapeHtml(STUDENT.studentId)}</dd></div>
        <div><dt>Group</dt><dd>${escapeHtml(STUDENT.group)}</dd></div>
        <div><dt>Variant</dt><dd>${STUDENT.variant}</dd></div>
        <div><dt>Domain</dt><dd>${escapeHtml(STUDENT.domain)}</dd></div>
      </dl>
    </section>
    <section class="card">
      <h2>What it does</h2>
      <p>A plain Node.js server (no Express, no dependencies) that calculates five heart-rate training zones
      with the Karvonen formula: max HR = 220 − age; zone HR = (max − rest) × intensity + rest
      for 50, 60, 70, 80 and 90% intensity. Every calculation is saved to <code>data/history.json</code>.</p>
    </section>`;
  return layout({ title: 'About', body, active: 'about' });
}

export function errorPage(status, title, message, extra = '') {
  const body = `
    <section class="card error-card">
      <p class="status-code">${status}</p>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(message)}</p>
      ${extra}
      <p><a class="button" href="/">Back to the calculator</a></p>
    </section>`;
  return layout({ title: `${status} ${title}`, body });
}
