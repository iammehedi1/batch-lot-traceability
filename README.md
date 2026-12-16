# batch-lot-traceability

Batch Ledger: a browser-only lot traceability demo for a small ceramics workshop. Record which material lots each finished batch consumed, trace a lot forward to every batch it reached, and place a quality hold that blocks further use and shows the recall scope in finished units. All data is synthetic.

[![CI](https://github.com/iammehedi1/batch-lot-traceability/actions/workflows/ci.yml/badge.svg)](https://github.com/iammehedi1/batch-lot-traceability/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/iammehedi1/batch-lot-traceability)](https://github.com/iammehedi1/batch-lot-traceability/releases) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Live demo:** https://iammehedi1.github.io/batch-lot-traceability/

![LOT-42 on hold: three downstream batches marked held, 70 finished units in recall scope, and the hold reason in the decision history](docs/screenshot.webp)

## Why it exists

When a supplier lot turns out bad, the first questions are which finished batches used it, how many units that is, and whether anyone can still pull from it. Spreadsheets answer this slowly and miss batches that used two lots. This demo keeps the genealogy and the hold rules in one tested module that the page runs unchanged.

## Quick start

```sh
git clone https://github.com/iammehedi1/batch-lot-traceability.git
cd batch-lot-traceability
npm test          # 15 tests, no dependencies to install
npm start         # serves on http://127.0.0.1:11705
```

Node 22+ for the tests, Python 3 for the static server.

## Example output

`npm run sample` replays a fixed session through `project.mjs` and writes [`docs/sample-session.txt`](docs/sample-session.txt) and [`docs/sample-trace-LOT-42.csv`](docs/sample-trace-LOT-42.csv). CI regenerates both and fails on any difference.

```text
error batch {"code":"B-122","lot":"LOT-42","qty":60,...}                   Only 52 units of LOT-42 remain.
ok    batch {"code":"B-122","lot":"LOT-42","qty":30,"lot2":"LOT-51",...}   B-122 recorded using 30 units of LOT-42 and 20 units of LOT-51.
error batch {"code":"B-122","name":"Bowl run",...}                         This batch code already exists.
ok    hold  {"id":"LOT-42","reason":"Glaze crazing found on B-121 ..."}    LOT-42 placed on hold. 3 affected batches, 70 finished units in recall scope.
error batch {"code":"B-124","lot":"LOT-57",...,"lot2":"LOT-42"}            LOT-42 is on hold and cannot be consumed.

Lot     Available  Batches  Recall scope (finished units)
LOT-42         22        3     70  ON HOLD
LOT-51         26        2     54
LOT-57         46        0      0
```

## How it works

```mermaid
flowchart LR
  L1[LOT-42 glaze] --> B120[B-120 small cups]
  L2[LOT-51 wrap] --> B120
  L1 --> B121[B-121 plates]
  L1 --> B122[B-122 mugs]
  L2 --> B122
  H{{hold LOT-42}} -.blocks new use.-> L1
  H -.marks held.-> B120 & B121 & B122
```

- `project.mjs` holds the rules; the page (`app.mjs`), the tests and `scripts/sample.mjs` import it.
- **Consumption is derived, not stored.** A lot's available quantity is `units received - sum of batch inputs`, so it cannot drift from the genealogy.
- **Holds propagate by lookup.** A batch is held when any of its input lots is held; releasing the lot clears every batch at once, and a batch that used two lots names only the held one.
- **All inputs checked first.** A two-lot batch validates both lots (held, distinct, enough stock) before anything is written.
- **Decisions are logged** with a required reason and a timestamp; hold and release must alternate.

## Business rules

| Rule | Behaviour | Test |
|---|---|---|
| Availability | A batch cannot use more than a lot has left | `consumption respects availability...` |
| Held lots | Cannot be consumed, alone or as a second input | `hold affects all dependent batches...`, `a batch can draw on two different lots...` |
| Propagation | Every batch that used a held lot shows as held, with the reason | `a hold on any input lot blocks...` |
| Recall scope | Sum of finished units of every batch that used the lot | `recall scope counts finished units...` |
| Batch codes | Unique, letters/numbers/hyphens, upper-cased | `consumption respects availability...` |
| Decisions | Reason required; hold and release alternate; each logged | `hold and release need a reason...` |
| Property | 300 seeded random sessions: no lot over-consumed, no held lot consumed, failed actions change nothing | `property: random batches and holds...` |

## Tests and compatibility

| Check | Where | Version |
|---|---|---|
| `npm run coverage` (node:test, 15 tests incl. shared `ui.mjs` parser and CSV tests) | local and CI | Node 22 (CI), Node 23 (local) |
| `npm run sample` + `git diff --exit-code docs/` | CI | Node 22 |
| Browser: 1440x900 and 390x844, tab order, focus ring, 44px targets, contrast, record-hold-export flow | local and published Pages URL | Playwright Chromium |
| `impeccable detect` design lint | local and published Pages URL | |

## Compared with real tools

ERP and MES systems (Odoo Manufacturing, Katana, Fishbowl, SAP batch management) handle multi-level bills of materials, lot expiry, receiving inspection, serial numbers and regulatory recall reports. This demo traces one level (material lot to finished batch). It shows the hold and genealogy rules in one readable, tested file.

## Limits

- One level of genealogy; finished batches are not themselves inputs to other batches.
- At most two input lots per batch from the form (the data model allows more).
- One browser, `localStorage`; nothing is recalled, shipped or reported.

## Related demos

- [reorder-planning-desk](https://github.com/iammehedi1/reorder-planning-desk): reorder points and receiving for incoming stock.
- [vendor-bid-comparison](https://github.com/iammehedi1/vendor-bid-comparison): choosing the supplier before a lot arrives.
- [returns-credit-console](https://github.com/iammehedi1/returns-credit-console): returns inspection and credit when a bad batch reaches customers.

## License

MIT. Fonts are under the SIL Open Font License; see `fonts/`.
