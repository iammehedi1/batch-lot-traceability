import { badge, button, cell, field, form, get, localDate, requiredText, requireThat, select, summary, table, whole } from './ui.mjs';

export const slug = 'batch-lot-traceability';
export function seed() {
  return { active: 'LOT-42', lots: [
    { id: 'LOT-42', name: 'Juniper matte glaze', units: 90, hold: '', history: [] },
    { id: 'LOT-51', name: 'Cotton packing wrap', units: 70, hold: '', history: [] },
    { id: 'LOT-57', name: 'Sand finish glaze', units: 46, hold: '', history: [] },
  ], batches: [
    { id: 'B-120', name: 'Small cups', output: 24, inputs: [{ lot: 'LOT-42', qty: 18 }, { lot: 'LOT-51', qty: 24 }] },
    { id: 'B-121', name: 'Serving plates', output: 16, inputs: [{ lot: 'LOT-42', qty: 20 }] },
  ] };
}
export const impacted = (state, lotId) => state.batches.filter(batch => batch.inputs.some(row => row.lot === lotId));
export const consumed = (state, lotId) => impacted(state, lotId).reduce((sum, b) =>
  sum + b.inputs.filter(input => input.lot === lotId).reduce((quantity, input) => quantity + input.qty, 0), 0);
export const available = (state, lot) => lot.units - consumed(state, lot.id);
export const blockedBy = (state, batch) => batch.inputs.map(input => get(state.lots, input.lot)).filter(lot => lot.hold);
// Finished units a recall of this lot would have to cover (every batch that used any of it).
export const exposure = (state, lotId) => impacted(state, lotId).reduce((sum, batch) => sum + batch.output, 0);

export function apply(state, action, input, now = new Date().toISOString()) {
  if (action === 'batch') {
    const id = requiredText(input.code, 'Batch code', 22).toUpperCase();
    requireThat(/^[A-Z0-9-]+$/.test(id), 'Use letters, numbers or hyphens in a batch code.');
    requireThat(!state.batches.some(batch => batch.id === id), 'This batch code already exists.');
    const name = requiredText(input.name, 'Batch name', 60);
    const output = whole(input.output, 'Finished units');
    const secondLot = String(input.lot2 ?? '').trim();
    requireThat(!String(input.qty2 ?? '').trim() || secondLot, 'Choose a second lot or clear its usage.');
    const inputs = [{ lot: input.lot, qty: input.qty, label: 'Material usage' }];
    if (secondLot) inputs.push({ lot: input.lot2, qty: input.qty2, label: 'Second lot usage' });
    requireThat(inputs.length < 2 || inputs[0].lot !== inputs[1].lot, 'Use two different lots, or put the full quantity on one line.');
    const rows = inputs.map(row => {
      const lot = get(state.lots, row.lot, 'material lot');
      requireThat(!lot.hold, `${lot.id} is on hold and cannot be consumed.`);
      const qty = whole(row.qty, row.label);
      requireThat(qty <= available(state, lot), `Only ${available(state, lot)} units of ${lot.id} remain.`);
      return { lot: lot.id, qty };
    });
    state.batches.unshift({ id, name, output, inputs: rows });
    state.active = rows[0].lot;
    return `${id} recorded using ${rows.map(row => `${row.qty} units of ${row.lot}`).join(' and ')}.`;
  }
  const lot = get(state.lots, input.id, 'material lot');
  if (action === 'lot') {
    state.active = lot.id;
    return `Tracing ${lot.id}.`;
  }
  requireThat(action === 'hold' || action === 'release', 'Choose an available action.');
  requireThat(action === 'hold' ? !lot.hold : lot.hold, action === 'hold' ? 'This lot is already held.' : 'This lot is not held.');
  const reason = requiredText(input.reason, 'Decision reason', 140);
  lot.hold = action === 'hold' ? reason : '';
  lot.history.push({ action, reason, now });
  return action === 'hold' ? `${lot.id} placed on hold. ${impacted(state, lot.id).length} affected ${impacted(state, lot.id).length === 1 ? 'batch' : 'batches'}, ${exposure(state, lot.id)} finished units in recall scope.` : `${lot.id} released.`;
}
export function view(state) {
  const lot=get(state.lots,state.active);
  const affected=impacted(state,lot.id);
  return `<header class="trace-heading"><h1>Material genealogy</h1><p>Select an input lot and inspect where it was used.</p></header>
    <section class="lot-explorer" aria-labelledby="lots-title"><div class="lot-picks"><h2 id="lots-title">Incoming lots</h2><ul>${state.lots.map(row=>`<li class="${row.id===lot.id?'active-lot':''}">
      <div>${button('lot',`Trace ${row.id}`,row.id,row.id===lot.id?'primary':'')}<strong>${cell(row.name)}</strong><small>${available(state,row)} available${row.hold?' · On hold':''}</small></div></li>`).join('')}</ul></div>
    <section class="trace-chart" aria-labelledby="tree-title"><div class="root-node ${lot.hold?'held-node':''}"><div><h2 id="tree-title">${cell(lot.id)} · ${cell(lot.name)}</h2>
      <p>${consumed(state,lot.id)} of ${lot.units} material units consumed · ${affected.length} finished ${affected.length===1?'batch':'batches'}, ${exposure(state,lot.id)} units in recall scope</p></div>${badge(lot.hold?'On hold':'Available')}</div>
    ${affected.length?`<h3>Downstream finished batches</h3><ul class="descendants">${affected.map(batch=>{
       const holds=blockedBy(state,batch);
       const usage=batch.inputs.filter(item=>item.lot===lot.id).reduce((sum,item)=>sum+item.qty,0);
       return `<li><article class="${holds.length?'held-node':''}"><div class="batch-name"><strong>${cell(batch.id)}</strong><span>${cell(batch.name)}</span>${badge(holds.length?'Held':'Clear')}</div>
       <p>${batch.output} finished units · ${usage} units from ${cell(lot.id)}</p>
       <div class="sources"><span>Input lots</span>${batch.inputs.map(item=>`<span>${cell(item.lot)} · ${item.qty} units</span>`).join('')}</div>
       ${holds.length?`<p class="hold-note">${holds.map(row=>`${cell(row.id)}: ${cell(row.hold)}`).join(' · ')}</p>`:''}</article></li>`;
     }).join('')}</ul>`:'<p class="empty">No finished batches consumed this lot.</p>'}
    </section></section>
    <section class="evidence"><div><h2>Quality decisions</h2><p>${lot.hold?`On hold: ${cell(lot.hold)}`:'This material is available to consume.'}</p>
      ${form(lot.hold?'release':'hold',[field('reason','Decision reason')],lot.hold?'Release hold':'Place on hold',lot.id)}
      <div class="toolbar">${button('export','Download trace CSV',lot.id)}</div></div>
      <div><h2>Decision history</h2>${lot.history.length?`<ol>${lot.history.map(row=>`<li>${row.action==='hold'?'Hold':'Release'} · ${cell(row.reason)}
         <small>${cell(localDate(row.now))}</small></li>`).join('')}</ol>`:'<p>No decisions logged for this lot.</p>'}</div></section>
    <section id="record" class="record"><h2>Record finished batch</h2>${form('batch',[
      field('code','Batch code'),field('name','Batch name'),select('lot','Material lot',state.lots.map(row=>[row.id,row.id])),
      field('qty','Material usage',{type:'number',min:1}),
      `<label><span>Second lot (optional)</span><select name="lot2"><option value="">None</option>${state.lots.map(row=>`<option value="${cell(row.id)}">${cell(row.id)}</option>`).join('')}</select></label>`,
      field('qty2','Second lot usage',{type:'number',min:1,required:false}),field('output','Finished units',{type:'number',min:1}),
    ],'Record batch')}</section>`;
}

export function isValidState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
  if (typeof state.active !== 'string' || !Array.isArray(state.lots) || !Array.isArray(state.batches)) return false;
  if (!state.lots.some(lot => lot && lot.id === state.active)) return false;
  const lotIds = new Set();
  for (const lot of state.lots) {
    if (!lot || typeof lot !== 'object' || typeof lot.id !== 'string' || lotIds.has(lot.id)) return false;
    if (typeof lot.name !== 'string' || !Number.isSafeInteger(lot.units) || lot.units < 1) return false;
    if (typeof lot.hold !== 'string' || !Array.isArray(lot.history)) return false;
    for (const entry of lot.history) {
      if (!entry || typeof entry !== 'object') return false;
      if (entry.action !== 'hold' && entry.action !== 'release') return false;
      if (typeof entry.reason !== 'string' || typeof entry.now !== 'string') return false;
    }
    lotIds.add(lot.id);
  }
  for (const batch of state.batches) {
    if (!batch || typeof batch !== 'object' || typeof batch.id !== 'string' || typeof batch.name !== 'string') return false;
    if (!Number.isSafeInteger(batch.output) || batch.output < 1) return false;
    if (!Array.isArray(batch.inputs) || batch.inputs.length === 0) return false;
    for (const input of batch.inputs) {
      if (!input || typeof input !== 'object' || typeof input.lot !== 'string' || !lotIds.has(input.lot)) return false;
      if (!Number.isSafeInteger(input.qty) || input.qty < 1) return false;
    }
  }
  return true;
}

export function exportRows(state, input) {
  const lot = get(state.lots, input.id, 'material lot');
  return { name: lot.id + '-trace', rows: [
    ['Lot', lot.id], ['Material', lot.name], ['Condition', lot.hold ? 'Held' : 'Available'], ['Hold reason', lot.hold],
    ['Units received', lot.units], ['Units consumed', consumed(state, lot.id)], ['Finished units in recall scope', exposure(state, lot.id)],
    ['Batch', 'Finished product', 'Finished units', 'This lot consumed', 'State'],
    ...impacted(state, lot.id).map(batch => [batch.id, batch.name, batch.output,
      batch.inputs.filter(input => input.lot === lot.id).reduce((sum, input) => sum + input.qty, 0), blockedBy(state, batch).length ? 'Held' : 'Clear']),
  ] };
}
