# Release notes

## v1.1.0 - 2026-12-16

- Tested commit: `f62e5fa`. The commit that adds this file changes only this file; CI runs on it as well and the release tag points at it.
- CI run: https://github.com/iammehedi1/batch-lot-traceability/actions/runs/49791774227 (test: success, pages: success)
- Pages: https://iammehedi1.github.io/batch-lot-traceability/ (deployed from GitHub Actions; previously the legacy branch build)

### Checks run locally (macOS, Node 23)

- `npm run coverage`: 15 tests pass; line coverage project.mjs 96.81%, ui.mjs 97.50%.
- `npm run sample`: regenerates the files under `docs/sample-*`.
- Playwright Chromium against `npm start` (127.0.0.1:11705) at 1440x900 and 390x844: no console errors, no horizontal scroll, no interactive target under 44px, no text under WCAG AA contrast (computed per element), visible focus on every tab stop, and a scripted flow: recall scope shown (40 units), two-lot batch with an over-quantity second lot refused inline, recorded batch raises scope to 70, hold marks three batches held, reload persists, CSV download named LOT-42-trace.csv, reset.
- `impeccable detect` on the local page: clean.

### Checks run in CI (ubuntu-latest, Node 22)

- `npm run coverage`
- `npm run sample && git diff --exit-code docs/`
- Pages artifact contains only the app files (tests, scripts and docs are not published; `project.test.mjs` returns 404).

### Published URL verification

- `curl` 200 for the page, CSS, modules and fonts.
- The same Playwright checks and scripted flow against the published URL: all passed.
- `impeccable detect https://iammehedi1.github.io/batch-lot-traceability/`: clean.

### Not covered

- Browsers other than Chromium; no screen reader run (names and roles checked through the DOM only).
