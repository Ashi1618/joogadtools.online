/* JoogadTools 1.0.0 */
/* EMI Calculator. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, num, R, OPT, HINT, facts, table, say, dl, copy, JT} = JTKit;
{
const rs = n => '₹' + num(Math.round(n)); let rows = [], sum = '';
JT({
  family: 'money', go: 'Calculate',
  top: '<label class="lab" for="p">Loan amount, ₹</label><input type="number" id="p" name="p" min="1000" max="1000000000" value="2500000" inputmode="numeric">',
  stage: '<div class="doc" id="doc"></div>',
  tools: [['Loan type', OPT('kind', [['8.5,20', 'Home', '8.5%, 20 years'], ['9.5,5', 'Car', '9.5%, 5 years'], ['14,3', 'Personal', '14%, 3 years'], ['10,7', 'Education', '10%, 7 years'], ['own', 'Custom']]), HINT('These rates are examples. Ask your bank for the real one.')], ['Terms', R('r', 'Interest per year', 1, 30, 8.5, '%', .05), R('y', 'Years', 1, 30, 20, ' years')], ['Pay extra', R('x', 'Extra each month', 0, 50, 0, '% of EMI', 1)]],
  input(e, v) { if (e.name === 'kind' && v.kind !== 'own') [$('r').value, $('y').value] = v.kind.split(','); if (/^[ry]$/.test(e.name)) document.querySelector('[name=kind][value=own]').checked = true; },
  make(v) {
    if (!(v.p >= 1000)) throw new Error('Enter a loan amount of ₹1,000 or more.'); const i = v.r / 1200, n = v.y * 12, emi = v.p * i * (1 + i) ** n / ((1 + i) ** n - 1), pay = emi * (1 + v.x / 100); let b = v.p, m = 0, it = 0; rows = [];
    while (b > .005 && m < n + 1) { const a = b * i, c = Math.min(b, pay - a); it += a; b -= c; if (m % 12 === 0) rows.push([rows.length + 1, 0, 0, 0]); const r = rows.at(-1); r[1] += c; r[2] += a; r[3] = Math.max(0, b); m++; }
    const total = v.p + it, full = emi * n - v.p, yr = `${Math.floor(m / 12)} years${m % 12 ? ` ${m % 12} months` : ''}`;
    $('doc').innerHTML = `<p class="lead">Monthly EMI</p><p class="hero">${rs(emi)}</p>${v.x ? `<p class="say">Paying ${rs(pay)} a month closes the loan in ${yr} and saves ${rs(full - it)} in interest.</p>` : ''}<div class="split" role="img" aria-label="Loan ${rs(v.p)}, interest ${rs(it)}"><i style="width:${v.p / total * 100}%"></i><i style="flex:1"></i></div><div style="display:flex;justify-content:space-between"><span>Loan ${rs(v.p)}</span><span>Interest ${rs(it)}</span></div>${facts([['You pay in total', rs(total)], ['Interest share', Math.round(it / total * 100) + '%'], ['Loan closes in', yr]])}<h2>Year by year</h2>${table(['Year', 'Loan repaid', 'Interest', 'Balance'], rows.map(r => [r[0], ...r.slice(1).map(rs)]), [1, 2, 3])}`;
    sum = `Loan: ${rs(v.p)} at ${v.r}% for ${v.y} years\nEMI: ${rs(emi)}\nInterest: ${rs(it)}\nTotal: ${rs(total)}\nCloses in: ${yr}`; jt.state(`${rs(emi)} a month`);
  },
  save: [['Yearly table', 'CSV', () => dl('\ufeffYear,Loan repaid,Interest,Balance\n' + rows.map(r => r.map(x => Math.round(x)).join()).join('\n'), 'emi-schedule.csv', 'text/csv')], ['Copy summary', '', () => copy(sum)]]
});
}
})();
