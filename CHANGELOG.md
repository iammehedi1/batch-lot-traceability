# Changelog

## 1.1.1 - 2026-12-17

- Whole-number inputs accept only decimal digits, rejecting `1e2`, `0x10`, `0b11`, `3.0` and `+3` instead of coercing them with `Number()`.
- Text limits count code points so non-BMP characters such as emoji are not counted twice.
- A second-lot usage without a selected second lot is rejected instead of silently dropped.
- Decision history shows the local calendar date of each decision instead of slicing the UTC timestamp.
- Saved `localStorage` state is validated on load and malformed data falls back to the seed records instead of crashing the page.
- Tests: 15 to 18.

## 1.1.0 - 2026-12-16

- A finished batch can draw on a second material lot; both lots are checked (held, distinct, enough left) before anything is saved.
- Recall scope: finished units of every batch that used the lot, shown on the trace, in the hold message and in the CSV (with units received and consumed).
- Held batches get a matching held badge; empty decision history is a sentence, not a numbered list.
- Errors appear next to the form that caused them; single-field forms also get `aria-invalid`.
- Background moved off the generic cream to a sage grey; header links and all controls are 44px targets; synthetic-data note and "Reset demo data".
- Tests: 2 to 15, including multi-lot rules, recall scope, a seeded 300-session property test and shared `ui.mjs` tests.
- `scripts/sample.mjs` writes `docs/sample-session.txt` and `docs/sample-trace-LOT-42.csv`; CI fails if they drift.
- CI: one workflow with cancel-in-progress; Pages deployed from Actions with only the app files; artifact named per run attempt. MIT LICENSE added.

## 1.0.0 - 2026-12-09

- First public version: lot-to-batch genealogy, holds with reasons, availability checks, trace CSV.
