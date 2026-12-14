# PulseGym — A1: Server-Side Programming Fundamentals with Node.js

**WT (B) 1208 · Assignment 1** · Darkhan Tynyshtyk · Student ID 252650 · Group SE-2523

| | |
|---|---|
| Variant | **3** |
| Domain | **Gym and Fitness Class Booking** |
| A1 calculator | Heart-rate training zones (Karvonen formula) |

A small web service built with the built-in `node:http` module only — no Express, no packages.
The browser sends the form, the server validates the input, calculates five heart-rate
training zones, saves the result to `data/history.json` and answers with an HTML page or JSON.

## The calculator

```
max HR  = 220 − age
reserve = max HR − resting HR
zone HR = reserve × intensity + resting HR      (intensity 50, 60, 70, 80, 90, 100 %)
```

| Zone | Name | Intensity |
|---|---|---|
| 1 | Warm-up | 50–60 % |
| 2 | Fat burn | 60–70 % |
| 3 | Aerobic | 70–80 % |
| 4 | Anaerobic | 80–90 % |
| 5 | Maximum | 90–100 % |

Only the displayed bpm values are rounded (`Math.round`); the reserve and the zone boundaries are
never rounded in between. An optional **current heart rate** shows which zone you are in now
(categories: `below-zones`, the five zones, `above-max`). A zone includes its lower boundary;
zone 5 also includes the maximum.

**Input limits** (the same numbers are used by the server and by the HTML `min` / `max` attributes —
they come from one object, `LIMITS` in `lib/validate.js`):

| Field | Required | Rule |
|---|---|---|
| `age` | yes | whole number, 10–100 years |
| `restingHr` | yes | whole number, 30–120 bpm, and lower than `220 − age` |
| `currentHr` | no | whole number, 40–230 bpm |

## Install and run

Requirements: Node.js 22 or newer (24 LTS recommended), npm.

```bash
git clone https://github.com/<your-github>/wt2-3-tynyshtyk.git
cd wt2-3-tynyshtyk
npm install        # there are no dependencies; this only checks package-lock.json
npm test           # 40 tests: calculator, validation, all routes
npm start          # http://localhost:3000
```

Other scripts:

| Script | What it does |
|---|---|
| `npm run dev` | `node --watch server.js` — restarts on every file change |
| `npm run seed` | adds one sample record (with my name and student ID) to `data/history.json` |

## Environment variables

Copy `.env.example` to `.env` if you want to change them. `server.js` loads `.env` with Node's built-in
`process.loadEnvFile()`, so no `dotenv` package is needed.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port of the HTTP server |
| `HISTORY_FILE` | `data/history.json` | History file (relative to the project folder). The tests point it to a temp file. |

## Endpoints

| Method | Path | Input | Success | Errors |
|---|---|---|---|---|
| GET | `/` | — | 200 `text/html` form | — |
| GET | `/style.css` | — | 200 `text/css` | — |
| POST | `/calculate` | form body `age`, `restingHr`, `currentHr` (x-www-form-urlencoded) | 200 HTML result page | 400 HTML form with all errors and the entered values; 413 if the body > 10 KB |
| GET | `/api/calculate` | `?age=&restingHr=&currentHr=` | 200 JSON `{ id, input, result, calculatedAt }` | 400 `{ "error": "ValidationError", "details": { field: message } }` |
| GET | `/api/history` | `?limit=` 1–100, default 20 | 200 JSON array, newest first | 400 for an invalid limit |
| DELETE | `/api/history` | — | 204, empty body | — |
| GET | `/api/history.csv` | — | 200 `text/csv`, `Content-Disposition: attachment; filename="history.csv"` (bonus) | — |
| GET | `/history` | — | 200 HTML, last 10 calculations | — |
| GET | `/about` | — | 200 HTML with name, student ID, variant and domain | — |
| any | unknown path | — | — | 404 HTML (JSON for `/api/…`) |
| wrong method | known path | — | — | 405 with `Allow`, e.g. `Allow: GET, DELETE` |
| any | any | — | — | 500 generic message if the history file is corrupted (details only in the server log) |

Example:

```bash
curl "http://localhost:3000/api/calculate?age=20&restingHr=60&currentHr=165"
```

```json
{
  "id": "813bb135-4a51-434e-9828-c37a999c5459",
  "input": { "age": 20, "restingHr": 60, "currentHr": 165 },
  "result": {
    "maxHr": 200,
    "heartRateReserve": 140,
    "zones": [
      { "zone": 1, "name": "warm-up",   "label": "Warm-up",   "intensity": "50–60%",  "minBpm": 130, "maxBpm": 144 },
      { "zone": 2, "name": "fat-burn",  "label": "Fat burn",  "intensity": "60–70%",  "minBpm": 144, "maxBpm": 158 },
      { "zone": 3, "name": "aerobic",   "label": "Aerobic",   "intensity": "70–80%",  "minBpm": 158, "maxBpm": 172 },
      { "zone": 4, "name": "anaerobic", "label": "Anaerobic", "intensity": "80–90%",  "minBpm": 172, "maxBpm": 186 },
      { "zone": 5, "name": "maximum",   "label": "Maximum",   "intensity": "90–100%", "minBpm": 186, "maxBpm": 200 }
    ],
    "currentZone": { "zone": 3, "name": "aerobic", "label": "Aerobic", "intensityPercent": 75 }
  },
  "calculatedAt": "2026-12-14T12:30:07.538Z"
}
```

More checks from the terminal:

```bash
curl -i "http://localhost:3000/api/calculate?age=150&restingHr="          # 400
curl -i -X PUT http://localhost:3000/api/history                           # 405, Allow: GET, DELETE
head -c 20000 /dev/zero | tr '\0' a | curl -i --data-binary @- http://localhost:3000/calculate   # 413
curl -i -X DELETE http://localhost:3000/api/history                        # 204
```

Every request is logged when the response finishes:

```
2026-12-14T12:30:07.545Z GET /api/calculate?age=20&restingHr=60&currentHr=165 200 7.7ms
2026-12-14T12:30:07.558Z POST /calculate 413 0.8ms
```

## Project structure

```
server.js              creates the server, route table, 404/405/413/500, request log
lib/calculator.js      pure function: { age, restingHr, currentHr? } → zones (no I/O)
lib/validate.js        raw strings → { ok, values, errors }; LIMITS shared with the form
lib/storage.js         data/history.json with fs/promises + a promise queue for writes
lib/http-utils.js      sendHtml, sendJson, readBody (stream, 10 KB limit), parseQuery
lib/views.js           HTML pages and a tiny {{template}} renderer with HTML escaping
lib/csv.js             history → CSV (bonus)
lib/student.js         my name, student ID, variant (footer, /about, seed)
public/index.html      form page (template: values, errors and limits are filled in)
public/style.css       styles, mobile first (≥ 360 px)
scripts/seed.js        npm run seed
tests/calculator.test.js   calculator: hand-calculated cases, boundaries, every category
tests/validate.test.js     validation rules
tests/server.test.js       every route and status code on a random port
data/history.json      created by the server, not committed
```

## Screenshots

| Form | Result |
|---|---|
| ![Form](docs/screenshots/01-form.png) | ![Result](docs/screenshots/02-result.png) |

| 400 — server validation (client checks switched off) | `GET /api/calculate` |
|---|---|
| ![400 page](docs/screenshots/03-validation-400.png) | ![API JSON](docs/screenshots/04-api-calculate.png) |

| History | Phone 375 px — form | Phone 375 px — history |
|---|---|---|
| ![History](docs/screenshots/05-history.png) | ![Mobile form](docs/screenshots/06-mobile-form.png) | ![Mobile history](docs/screenshots/07-mobile-history.png) |

Postman: `docs/screenshots/08-postman-api-calculate.png` (request `GET /api/calculate?age=20&restingHr=60`).

## Decisions

I kept `calculator.js` a pure function and put the zone boundaries in one `ZONES` array, so the
formula is tested without a server and can be reused unchanged in the Express version (A2).
Validation checks the text with a regular expression before `Number()`, because `Number("")` is `0`;
the limits live in one `LIMITS` object that also fills the `min`/`max` of the HTML form, so client and
server limits cannot drift apart. Routing is a `Map` of `"METHOD /path"` → handler, which lets one
function decide 404 vs 405 and build the `Allow` header from the same table. History writes go
through a promise queue and a write-to-temp-then-rename step, so parallel requests do not lose
records and a crash never leaves a half-written file. I added an optional current heart rate so the
result has a clear, coloured category (which zone you are in), not only a table of numbers.
