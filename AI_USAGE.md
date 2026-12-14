# AI usage

The course syllabus allows AI as an assistant if its use is stated. This file states it.

## Tools

- **Claude (Anthropic)**, chat assistant.

## What the AI did

- Generated the first version of the project from the assignment text and the variant 3 card:
  `server.js`, all modules in `lib/`, `public/index.html`, `public/style.css`, the three test files,
  `scripts/seed.js`, this README and the screenshots in `docs/screenshots/`.
- Explained the parts of the code: the request body stream and the 10 KB limit, the promise queue
  in `storage.js`, the route table and the 404 / 405 logic.

## What I did myself

<!-- Fill this in honestly before you submit. Examples: -->

- Checked the zone values by hand for age 20 / resting 60 (130, 144, 158, 172, 186, 200) and age 40 / resting 70.
- Ran `npm test` and tested every route in Postman, including 400, 405 and 413.
- Took the Postman screenshot.
- _(add what you changed: wording, limits, styles, extra tests …)_

## How I checked that I understand the code

- I can trace `POST /calculate` with an invalid value from `http.createServer` → `route()` →
  `calculateFromForm()` → `readBody()` → `validateZonesInput()` → `sendHtml(res, 400, …)`.
- _(add your own notes)_
