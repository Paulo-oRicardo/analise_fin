import { brl, esc, ymAdd, ymLabelLong, todayISO } from '../format.js';
import { top } from '../ui.js';
import { barraProgresso } from '../charts.js';

function mesRevisao(S, params) {
  const d = S.d;
  if (params?.mes && d.meses.includes(params.mes)) return params.mes;
  return d.mesRevisar || (d.meses.includes(ymAdd(d.mesCorrente, -1)) ? ymAdd(d.mesCorrente, -1) : d.mesBase);
}

export function render(S, params) {
  if (S.d.vazio) return top('Revisão do mês', '', false) + '<div class="card empty">Importe seus extratos para fazer a revisão mensal.</div>';
  const mes = mesRevisao(S, params);
  const rv = S.d.revisaoDe(mes);
  return top('Revisão do mês', ymLabelLong(mes), false) +
    `<div class="card"><div class="sub">Uma vez por mês, no começo, em cerca de 10 minutos. O app confere cada passo sozinho: toque para resolver o que estiver pendente.</div>
      ${barraProgresso(rv.feitos / rv.total, rv.feitos === rv.total ? 'good' : '')}
      <div class="note">${rv.feitos} de ${rv.total} passos em dia${rv.concluida ? ' · revisão concluída ✓' : ''}</div></div>
    <div class="card tight">${rv.passos.map((p, i) => `<div class="step link" data-rota="${p.rota}" data-filtro="${p.filtro || ''}" data-aba="${p.aba || ''}">
      <div class="n ${p.ok ? 'ok' : p.info ? '' : 'pend'}">${p.ok ? '✓' : i + 1}</div>
      <div style="flex:1"><div style="font-weight:600">${esc(p.titulo)}</div><div class="sub">${esc(p.detalhe)}</div></div><span class="muted">›</span></div>`).join('')}</div>
    ${rv.concluida ? '' : `<button class="block" id="concluir">Concluir revisão de ${ymLabelLong(mes).split(' de ')[0]}</button>`}
    <div class="note" style="text-align:center;margin-top:10px"><a href="#/guia" style="color:var(--accent)">Como usar o app para poupar</a></div>`;
}

export function bind(view, S, act, params) {
  if (S.d.vazio) return;
  const mes = mesRevisao(S, params);
  view.querySelectorAll('.step').forEach((el) => el.addEventListener('click', () => {
    if (el.dataset.filtro) S.ui.lanc = { ...(S.ui.lanc || {}), mes, tipo: el.dataset.filtro, q: '', cat: '' };
    if (el.dataset.aba) { S.ui.anaAba = el.dataset.aba; S.ui.anaMes = mes; }
    act.go(el.dataset.rota);
  }));
  const b = view.querySelector('#concluir');
  if (b) b.onclick = async () => {
    await act.saveKV('revisoes', { ...S.revisoes, [mes]: todayISO() });
    act.toast('Revisão concluída. Bom mês!');
    act.go('inicio');
  };
}
