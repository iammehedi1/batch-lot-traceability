# Batch Ledger

An interactive lot and quality-hold demo for fictional ceramics runs. A material hold propagates to each finished batch that used it. The app blocks new material use during a hold and retains the decision trail in this browser.

[Open the demo](https://iammehedi1.github.io/batch-lot-traceability/) · [CI runs](https://github.com/iammehedi1/batch-lot-traceability/actions)

Place LOT-42 on hold to see the two downstream batches, then download its trace CSV. Try to record new usage, release the lot with a reason, and record the new batch. All lot identifiers and quantities are illustrative.

Run `npm test` and `npm start` with Python 3 at `http://localhost:8000`.
