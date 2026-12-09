import { badge, button, cell, field, form, get, requiredText, requireThat, select, summary, table, whole } from './ui.mjs';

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

export function apply(state, action, input, now = new Date().toISOString()) {
  if (action === 'batch') {
    const lot = get(state.lots, input.lot, 'material lot');
    requireThat(!lot.hold, 'A held material lot cannot be consumed.');
    const id = requiredText(input.code, 'Batch code', 22).toUpperCase();
    requireThat(/^[A-Z0-9-]+$/.test(id), 'Use letters, numbers or hyphens in a batch code.');
    requireThat(!state.batches.some(batch => batch.id === id), 'This batch code already exists.');
    const qty = whole(input.qty, 'Material usage');
    const output = whole(input.output, 'Finished units');
    const name = requiredText(input.name, 'Batch name', 60);
    requireThat(qty <= available(state, lot), `Only ${available(state, lot)} material units remain.`);
    state.batches.unshift({ id, name, output, inputs: [{ lot: lot.id, qty }] });
    state.active = lot.id;
    return `${id} recorded using ${qty} units of ${lot.id}.`;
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
  return action === 'hold' ? `${lot.id} placed on hold. ${impacted(state, lot.id).length} affected batches.` : `${lot.id} released.`;
}
export function view(state) {
  const lot = get(state.lots, state.active), affected = impacted(state, lot.id);
  return {
    facts: [['Lots on hold', state.lots.filter(row => row.hold).length],
      ['Finished batches held', state.batches.filter(row => blockedBy(state, row).length).length], ['Active material', lot.id]],
    panels: [
      { title: 'Material trace', hint: 'Open a material lot to see every finished batch that consumed it.',
        content: table(['Material lot', 'Remaining', 'Condition', 'Trace'], state.lots.map(row => [
          `${cell(row.name)}<small>${cell(row.id)}</small>`, available(state, row), badge(row.hold ? 'Quality hold' : 'Available'),
          button('lot', `Trace ${row.id}`, row.id),
        ])) + `<div class="trace"><h3>Downstream from ${cell(lot.id)}</h3>` + table(['Batch', 'Output', 'Upstream lots', 'Status'],
          affected.map(row => [
            `${cell(row.id)}<small>${cell(row.name)}</small>`, row.output,
            row.inputs.map(item => `${cell(item.lot)} (${item.qty})`).join(', '),
            badge(blockedBy(state, row).length ? 'Held' : 'Clear'),
          ]), 'No finished batches consumed this lot.') + '</div>' },
      { title: `${lot.id} evidence`, hint: lot.name,
        content: summary([['Remaining', available(state, lot)], ['Consumed', consumed(state, lot.id)],
          ['Hold reason', lot.hold || 'Available']]) +
          form(lot.hold ? 'release' : 'hold', [field('reason', 'Decision reason')], lot.hold ? 'Release hold' : 'Place on hold', lot.id) +
          `<div class="toolbar">${button('export', 'Download trace CSV', lot.id)}</div>` +
          `<ol class="history">${lot.history.map(row => `<li>${row.action === 'hold' ? 'Hold' : 'Release'} · ${cell(row.reason)}
            <small>${cell(row.now.slice(0, 10))}</small></li>`).join('')}</ol>` },
      { title: 'Record finished batch', wide: true, hint: 'Record consumed material in whole fixture units.',
        content: form('batch', [
          field('code', 'Batch code'), field('name', 'Batch name'), select('lot', 'Material lot', state.lots.map(row => [row.id, row.id])),
          field('qty', 'Material usage', { type:'number', min:1 }), field('output', 'Finished units', {type:'number',min:1}),
        ], 'Record batch') },
    ],
  };
}
export function exportRows(state, input) {
  const lot = get(state.lots, input.id, 'material lot');
  return { name: lot.id + '-trace', rows: [
    ['Lot', lot.id], ['Material', lot.name], ['Condition', lot.hold ? 'Held' : 'Available'], ['Hold reason', lot.hold],
    ['Batch', 'Finished product', 'Finished units', 'This lot consumed', 'State'],
    ...impacted(state, lot.id).map(batch => [batch.id, batch.name, batch.output,
      batch.inputs.filter(input => input.lot === lot.id).reduce((sum, input) => sum + input.qty, 0), blockedBy(state, batch).length ? 'Held' : 'Clear']),
  ] };
}
