import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, available, blockedBy, exportRows, impacted, seed } from './project.mjs';

const newBatch = { code:'B-122', name:'Cup run', lot:'LOT-42', qty:8, output:12 };
test('hold affects all dependent batches, prevents consumption and releases', () => {
  const state = seed();
  apply(state,'hold',{id:'LOT-42',reason:'Finish mismatch'});
  assert.equal(impacted(state,'LOT-42').length,2);
  assert.equal(blockedBy(state,state.batches[1]).length,1);
  assert.throws(() => apply(state,'batch',newBatch), /held/);
  assert.equal(exportRows(state,{id:'LOT-42'}).rows[5][4],'Held');
  apply(state,'release',{id:'LOT-42',reason:'Inspection passed'});
  assert.equal(blockedBy(state,state.batches[1]).length,0);
});
test('consumption respects availability, ids are unique and empty trace is valid', () => {
  const state = seed();
  assert.equal(impacted(state,'LOT-57').length,0);
  assert.throws(() => apply(state,'batch',{...newBatch,qty:53}), /Only 52/);
  apply(state,'batch',newBatch);
  assert.equal(available(state,state.lots[0]),44);
  assert.throws(() => apply(state,'batch',newBatch), /already exists/);
});
