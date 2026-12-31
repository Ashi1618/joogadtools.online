/* JoogadTools 1.0.0 */
/* GST Calculator. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, num, SEG, OPT, TXT, HINT, facts, dl, copy, JT} = JTKit;
{
const rs = n => '₹' + num(n, 2); let sum = '';
JT({
  family: 'money', go: 'Calculate',
  top: '<label class="lab" for="p">Amount, ₹</label><input type="number" id="p" name="p" min="0" step="any" value="10000" inputmode="decimal">',
  stage: '<div class="doc" id="doc"></div>',
  tools: [['What to do', SEG('mode', [['add', 'Add GST'], ['rem', 'Remove GST']])], ['GST rate', `<div class="shapes" style="margin-bottom:10px">${[3, 5, 12, 18, 28, 40].map(r => `<label style="aspect-ratio:auto;height:46px"><input type="radio" name="rate" value="${r}" ${r === 18 ? 'checked' : ''}>${r}%</label>`).join('')}<label style="aspect-ratio:auto;height:46px;grid-column:span 2"><input type="radio" name="rate" value="own">Custom</label></div>`, TXT('own', 'Custom rate, %', 7.5, 'number', 'min="0" max="100" step="any"'), HINT('Rates depend on the item and change over time. Check the current rate for your HSN or SAC code.')], ['Sale', OPT('type', [['in', 'Same state', 'CGST + SGST'], ['out', 'Other state', 'IGST']])], ['Items', TXT('q', 'Quantity', 1, 'number', 'min="1" step="1"')]],
  sync: v => document.querySelector('[data-for=own]').hidden = v.rate !== 'own',
  make(v) {
    const r = v.rate === 'own' ? v.own : +v.rate, amt = v.p * v.q; if (!(v.p >= 0) || !(v.q >= 1)) throw new Error('Enter an amount and a quantity.'); if (!(r >= 0 && r <= 100)) throw new Error('Enter a GST rate from 0 to 100.');
    const two = x => Math.round((x + Number.EPSILON) * 100) / 100, net = two(v.mode === 'add' ? amt : amt / (1 + r / 100)), tax = v.mode === 'add' ? two(amt * r / 100) : two(amt - net), c = two(tax / 2), parts = v.type === 'in' ? [[`CGST ${r / 2}%`, rs(c)], [`SGST ${r / 2}%`, rs(two(tax - c))]] : [[`IGST ${r}%`, rs(tax)]];
    $('doc').innerHTML = `<p class="lead">${v.mode === 'add' ? 'Total with GST' : 'Price before GST'}</p><p class="hero">${rs(v.mode === 'add' ? net + tax : net)}</p><div class="split" role="img" aria-label="Price and tax share"><i style="width:${net + tax ? net / (net + tax) * 100 : 100}%"></i><i style="flex:1"></i></div><div style="display:flex;justify-content:space-between"><span>Price ${rs(net)}</span><span>GST ${rs(tax)}</span></div>${facts([['Price before GST', rs(net)], ...parts, ['Total GST', rs(tax)], ['Total', rs(net + tax)]])}`;
    sum = [['Price before GST', rs(net)], ...parts, ['Total GST', rs(tax)], ['Total', rs(net + tax)]].map(x => x.join(': ')).join('\n'); jt.state(`GST ${rs(tax)}`);
  },
  save: [['Copy result', '', () => copy(sum)], ['Text file', 'TXT', () => dl(sum, 'gst.txt')]]
});
}
})();
