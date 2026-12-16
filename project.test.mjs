import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, available, blockedBy, consumed, exportRows, exposure, impacted, seed, view } from './project.mjs';
import { prng } from './prng.mjs';

const newBatch = { code: 'B-122', name: 'Cup run', lot: 'LOT-42', qty: 8, output: 12 };
const at = '2026-10-15T09:00:00.000Z';

test('hold affects all dependent batches, prevents consumption and releases', () => {
  const state = seed();
  apply(state, 'hold', { id: 'LOT-42', reason: 'Finish mismatch' }, at);
  assert.equal(impacted(state, 'LOT-42').length, 2);
  assert.equal(blockedBy(state, state.batches[1]).length, 1);
  assert.throws(() => apply(state, 'batch', newBatch), /LOT-42 is on hold/);
  assert.equal(exportRows(state, { id: 'LOT-42' }).rows.at(-1)[4], 'Held');
  apply(state, 'release', { id: 'LOT-42', reason: 'Inspection passed' }, at);
  assert.equal(blockedBy(state, state.batches[1]).length, 0);
  assert.deepEqual(state.lots[0].history.map(h => h.action), ['hold', 'release']);
});

test('hold and release need a reason and must alternate', () => {
  const state = seed();
  assert.throws(() => apply(state, 'release', { id: 'LOT-42', reason: 'x' }), /not held/);
  assert.throws(() => apply(state, 'hold', { id: 'LOT-42', reason: '  ' }), /decision reason/);
  apply(state, 'hold', { id: 'LOT-42', reason: 'Crazing' }, at);
  assert.throws(() => apply(state, 'hold', { id: 'LOT-42', reason: 'Again' }), /already held/);
  assert.equal(state.lots[0].history.length, 1);
  assert.equal(state.lots[0].history[0].now, at);
});

test('a hold on any input lot blocks a multi-input batch, and only that lot is named', () => {
  const state = seed();
  apply(state, 'hold', { id: 'LOT-51', reason: 'Wrap torn' }, at);
  const cups = state.batches.find(b => b.id === 'B-120');
  assert.deepEqual(blockedBy(state, cups).map(l => l.id), ['LOT-51']);
  assert.equal(blockedBy(state, state.batches.find(b => b.id === 'B-121')).length, 0);
  assert.ok(view({ ...state, active: 'LOT-42' }).includes('LOT-51: Wrap torn'));
});

test('consumption respects availability, ids are unique and empty trace is valid', () => {
  const state = seed();
  assert.equal(impacted(state, 'LOT-57').length, 0);
  assert.equal(exposure(state, 'LOT-57'), 0);
  assert.throws(() => apply(state, 'batch', { ...newBatch, qty: 53 }), /Only 52 units of LOT-42/);
  apply(state, 'batch', { ...newBatch, code: 'b-122' });
  assert.equal(state.batches[0].id, 'B-122');
  assert.equal(available(state, state.lots[0]), 44);
  assert.throws(() => apply(state, 'batch', newBatch), /already exists/);
  assert.throws(() => apply(state, 'batch', { ...newBatch, code: 'B 1' }), /letters, numbers or hyphens/);
});

test('a batch can draw on two different lots; both are checked before anything is saved', () => {
  const state = seed();
  assert.match(apply(state, 'batch', { ...newBatch, lot2: 'LOT-51', qty2: 12 }), /8 units of LOT-42 and 12 units of LOT-51/);
  assert.deepEqual(state.batches[0].inputs, [{ lot: 'LOT-42', qty: 8 }, { lot: 'LOT-51', qty: 12 }]);
  assert.equal(available(state, state.lots[1]), 34);
  const before = structuredClone(state);
  assert.throws(() => apply(state, 'batch', { ...newBatch, code: 'B-123', lot2: 'LOT-51', qty2: 35 }), /Only 34 units of LOT-51/);
  assert.throws(() => apply(state, 'batch', { ...newBatch, code: 'B-123', lot2: 'LOT-42', qty2: 1 }), /two different lots/);
  assert.throws(() => apply(state, 'batch', { ...newBatch, code: 'B-123', lot2: 'LOT-51', qty2: '' }), /Second lot usage/);
  assert.deepEqual(state, before);
});

test('a second lot usage without a selected second lot is rejected', () => {
  const state = seed();
  const before = structuredClone(state);
  assert.throws(() => apply(state, 'batch', { ...newBatch, qty2: 5 }), /second lot/i);
  assert.deepEqual(state, before);
});

test('recall scope counts finished units of every batch that used the lot', () => {
  const state = seed();
  assert.equal(exposure(state, 'LOT-42'), 24 + 16);
  apply(state, 'batch', { ...newBatch, lot: 'LOT-57', qty: 10, lot2: 'LOT-42', qty2: 5 });
  assert.equal(exposure(state, 'LOT-42'), 24 + 16 + 12);
  assert.equal(consumed(state, 'LOT-42'), 18 + 20 + 5);
  const rows = exportRows(state, { id: 'LOT-42' }).rows;
  assert.deepEqual(rows.slice(4, 7), [['Units received', 90], ['Units consumed', 43], ['Finished units in recall scope', 52]]);
  assert.deepEqual(rows[8], ['B-122', 'Cup run', 12, 5, 'Clear']);
});

test('view escapes hold reasons and names', () => {
  const state = seed();
  apply(state, 'hold', { id: 'LOT-42', reason: '<script>x</script>' }, at);
  assert.ok(!view(state).includes('<script>x'));
});

test('decision history shows the local calendar date of a decision', () => {
  const previous = process.env.TZ;
  process.env.TZ = 'America/Los_Angeles';
  try {
    const state = seed();
    apply(state, 'hold', { id: 'LOT-42', reason: 'Late check' }, '2026-10-15T02:00:00.000Z');
    const html = view(state);
    assert.ok(html.includes('2026-10-14'));
    assert.ok(!html.includes('2026-10-15'));
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('malformed saved state is rejected so the app can fall back to seed data', async () => {
  const { isValidState } = await import('./project.mjs');
  const state = seed();
  assert.equal(isValidState(state), true);
  const after = seed();
  apply(after, 'hold', { id: 'LOT-42', reason: 'Crazing' }, at);
  apply(after, 'release', { id: 'LOT-42', reason: 'Passed' }, at);
  apply(after, 'batch', newBatch);
  assert.equal(isValidState(after), true);
  assert.equal(isValidState(null), false);
  assert.equal(isValidState({}), false);
  assert.equal(isValidState({ ...state, active: 'LOT-99' }), false);
  assert.equal(isValidState({ ...state, batches: [{ id: 'B-1', name: 'x', output: 1, inputs: [{ lot: 'LOT-99', qty: 1 }] }] }), false);
  assert.equal(isValidState({ ...state, lots: [{ ...state.lots[0], history: [{ action: 'hold', reason: 'x', now: 42 }] }] }), false);
});

test('property: random batches and holds never over-consume a lot or consume a held one', () => {
  for (let run = 1; run <= 300; run++) {
    const random = prng(run);
    const state = seed();
    const lots = state.lots.map(l => l.id);
    for (let step = 0; step < 30; step++) {
      const before = structuredClone(state);
      const lot = lots[Math.floor(random() * 3)];
      const roll = random();
      try {
        if (roll < 0.2) apply(state, 'hold', { id: lot, reason: 'r' }, at);
        else if (roll < 0.35) apply(state, 'release', { id: lot, reason: 'r' }, at);
        else {
          const two = random() < 0.5;
          apply(state, 'batch', { code: `R-${step}`, name: 'Run', lot, qty: 1 + Math.floor(random() * 30), output: 1 + Math.floor(random() * 20),
            ...(two ? { lot2: lots[Math.floor(random() * 3)], qty2: 1 + Math.floor(random() * 30) } : {}) });
          for (const input of state.batches[0].inputs) assert.equal(before.lots.find(l => l.id === input.lot).hold, '', `run ${run}: consumed a held lot`);
        }
      } catch (error) {
        if (error.code === 'ERR_ASSERTION') throw error;
        assert.deepEqual(state, before, `run ${run} step ${step}`);
      }
    }
    for (const l of state.lots) {
      assert.ok(available(state, l) >= 0, `run ${run}: ${l.id} over-consumed`);
      assert.equal(exposure(state, l.id), impacted(state, l.id).reduce((s, b) => s + b.output, 0));
    }
  }
});
