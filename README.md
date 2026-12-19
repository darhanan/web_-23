# PulseGym — A2: Web Application Architecture with Express

**WT (B) 1208 · Assignment 2** · Darkhan Tynyshtyk · Student ID 252650 · Group SE-2523

| | |
|---|---|
| Variant | **3** |
| Domain | **Gym and Fitness Class Booking** |
| Main resource | `classes` (FitnessClass) |
| Stack | Node.js, Express 5, EJS, JSON file storage |

The gym publishes its timetable here. You can search, add, change and delete fitness classes.
The heart-rate zone calculator from A1 is one more feature of the same application.

## Install and run

Requirements: Node.js 22 or newer (24 LTS recommended).

```bash
git clone https://github.com/darhanan/web_-23.git
cd web_-23
npm install
npm test        # all tests, including the A1 calculator tests
npm start       # http://localhost:3000
```

`npm run dev` restarts the server after every change in the code.

The application writes to `data/classes.json`. To get the sample data back, run `git restore data/classes.json`.

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port of the server, for example `PORT=4000 npm start` |
| `CLASSES_FILE` | `data/classes.json` | Data file. The tests use a temporary copy. |

## Pages

| Method | Path | Purpose | Success | Errors |
|---|---|---|---|---|
| GET | `/` | Home | 200 | — |
| GET | `/classes` | List with search, filter, sort and pagination | 200 | 400 |
| GET | `/classes/new` | Empty form | 200 | — |
| POST | `/classes` | Create | 303 → `/classes/:id` | 400, 409: the form again |
| GET | `/classes/:id` | Details | 200 | 404 |
| GET | `/classes/:id/edit` | Filled form | 200 | 404 |
| POST | `/classes/:id` | Update | 303 → `/classes/:id` | 400, 409: the form again; 404 |
| POST | `/classes/:id/delete` | Delete, after `confirm()` in the browser | 303 → `/classes` | 404 |
| GET | `/calculator` | A1 calculator, `?age=&restingHr=&currentHr=` | 200 | 400: the form again |
| GET | `/about` | Student, variant, domain | 200 | — |

## JSON endpoints

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/api/classes` | 200, array of all matching classes | 400 |
| GET | `/api/classes/:id` | 200, object | 404 |
| GET | `/api/calculate?age=&restingHr=&currentHr=` | 200, `{ input, result }` | 400 |

Errors look like this; `details` is present only when single fields are wrong:

```json
{ "error": "ValidationError", "message": "Some values are not correct", "details": { "sort": "Sort must be one of: startsAt, title, durationMin, capacity" } }
```

### Query parameters of the list

| Parameter | Values |
|---|---|
| `q` | text in title, trainer or description; upper and lower case are equal |
| `type` | `yoga`, `pilates`, `crossfit`, `boxing`, `cycling`, `stretching` |
| `sort` | `startsAt` (default), `title`, `durationMin`, `capacity` |
| `order` | `asc` (default), `desc` |
| `page`, `limit` | pages only: `limit` is 1–50, default 6 |

## Main resource

| Field | Rule |
|---|---|
| `title` | required, 2–100 characters |
| `type`, `level` | required, one of the allowed values |
| `trainer` | required, 2–80 characters |
| `startsAt` | required, a date in the future |
| `durationMin` | required, whole number, 15–180 |
| `capacity` | required, whole number, 1–100 |
| `description` | optional, up to 500 characters |
| `id`, `createdAt`, `updatedAt` | set by the server |

`trainer` and `description` are my additions to the variant card.

## Business rule

**A trainer cannot lead two classes at the same time.** Two classes overlap when
`startA < endB` and `startB < endA`. A class may start exactly when another one ends.
If the trainer is busy, the service throws `ConflictError`, and the user gets **409 Conflict** with the same
form and the name and time of the other class. The rule works for create and for update
(a class is not compared with itself).

There is a second, smaller rule: a new start time must be in the future (400). When you edit a class that has
already started, the date is checked only if you change it.

Both rules are in `services/classes.service.js`.

## Structure

```
server.js       opens the port
app.js          creates the app: middleware order, routers, view engine
routes/         URL → middleware → controller
controllers/    read the request, call the service, send a page, JSON or a redirect
services/       business rules; no req, res or status codes
models/         classes.repository.js, the only file that reads and writes data/classes.json
middlewares/    logger, validate(schema), loadItem, formView, notFound, errorHandler
schemas/        rules for validate(); the form takes required / min / max from here
views/          EJS pages and partials
public/         CSS, icon, confirm.js
lib/            A1 calculator and its validation (unchanged), dates, error classes
data/           classes.json with 10 sample classes
tests/          node:test and Supertest
```

### Middleware order

1. **Parsers and static files.** The routes need `req.body`. A CSS file is sent at once and does not fill the log.
2. **Logger.** It is before the routes, so it sees the start of every page and API request.
3. **Routes.**
4. **Not found.** It runs only when no route has answered.
5. **Error handler.** It is last, because Express passes an error only to handlers registered later.

### What happens when a form is wrong

`POST /classes` → `urlencoded` → `static` → `logger` → classes router → `formView` → `validate(classSchema)` →
`next(err)` → `errorHandler` → `classes/form.ejs` with status 400.

The controller is not called. `formView` has saved the name of the form in `res.locals`, so the error handler
knows which page to show again.

## Screenshots

| List with filters | Form with errors (400) |
|---|---|
| ![List](docs/screenshots/02-list-filters.png) | ![Form errors](docs/screenshots/03-form-errors-400.png) |

| Business rule (409) | Details |
|---|---|
| ![Conflict](docs/screenshots/04-conflict-409.png) | ![Details](docs/screenshots/06-details.png) |

| `<script>` test: the title is shown as text, no alert | 404 |
|---|---|
| ![Script test](docs/screenshots/05-script-test.png) | ![404](docs/screenshots/07-not-found-404.png) |

| Home | Calculator | Phone, 360 px |
|---|---|---|
| ![Home](docs/screenshots/01-home.png) | ![Calculator](docs/screenshots/08-calculator.png) | ![Phone](docs/screenshots/09-mobile-list.png) |

## Decisions

The form and the server use one schema object, so their limits cannot become different. The service throws
`ConflictError` or `NotFoundError` and never sees a status code; the status is a property of the error class, and one
error handler turns it into a page or JSON. Writes wait for each other in a small queue in the service: without it,
two requests at the same moment could both see a free trainer and both be saved. Dates are stored in UTC, and the form
uses the time of Astana, so the result does not depend on the time zone of the server. The A1 history page, its API
and its CSV export were part of the plain Node.js server and are not in A2; the calculator and its validation were
moved without changes, together with their tests.

Bonus: pagination that keeps the filters, and tests for the JSON endpoints and the validator. The only extra
package is `supertest`, a development dependency.
