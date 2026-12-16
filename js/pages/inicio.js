import { brl, brl0, esc, pct, ymLabelLong, fmtDM } from '../format.js';
import { top, chip, ICON, valorHtml, iniciais } from '../ui.js';
import { anel } from '../charts.js';
import { statusLimite } from '../goals.js';

export function render(S) {
  const d = S.d;
  if (d.vazio)
    return top('Finanças', 'Bem-vindo') + `<div class="card empty"><h3>Comece importando seus dados</h3>
      <p>Importe os CSVs de extrato e fatura do C6 e do Nubank, ou registre um gasto à mão. O app categoriza tudo sozinho.</p>
      <div class="row" style="justify-content:center;gap:8px"><button data-go="ajustes">Importar extratos</button><button class="sec" data-go="add">Adicionar gasto</button></div></div>`;

  const a = d.persp.andamento;
  const ok = a.gap >= 0;
  const gastosMes = S.trans.filter((t) => t.mesRef === a.mes && t.tipo === 'Despesa');

  // alertas
  const alertas = [];
  for (const [cat, lim] of Object.entries(S.limites)) {
    const g = -gastosMes.filter((t) => t.cat === cat).reduce((s, t) => s + t.valor, 0);
    const st = statusLimite(g, lim);
    if (st.nivel === 'estourou') alertas.push(`<div class="item"><span class="chip bad">${ICON.alert} Limite</span><div class="main"><div class="t">${esc(cat)}</div><div class="s">${brl(g)} de ${brl(lim)} (${pct(st.pct)})</div></div></div>`);
    else if (st.nivel === 'alerta') alertas.push(`<div class="item"><span class="chip warn">${ICON.alert} 80%</span><div class="main"><div class="t">${esc(cat)}</div><div class="s">${brl(g)} de ${brl(lim)} (${pct(st.pct)})</div></div></div>`);
  }
  for (const o of d.persp.orcamento.filter((x) => x.situacao === 'Acima' && !(x.cat in S.limites)).slice(0, 3))
    alertas.push(`<div class="item"><span class="chip warn">${ICON.alert} Orçamento</span><div class="main"><div class="t">${esc(o.cat)}</div><div class="s">${brl(o.agora)} gastos; sugerido ${brl(o.orc)} para cumprir a meta</div></div></div>`);
  const revisar = S.trans.filter((t) => t.cat.includes('(revisar)')).length;
  if (revisar) alertas.push(`<div class="item" data-go="lancamentos" data-filtro="revisar"><span class="chip">Revisar</span><div class="main"><div class="t">${revisar} lançamentos sem categoria</div><div class="s">Toque para categorizar; o app aprende a regra</div></div></div>`);

  const fixosVir = d.recorr.filter((r) => r.fixo === 'S' && !gastosMes.some((t) => t.nome === r.nome)).slice(0, 5);
  const ultimos = [...S.trans].filter((t) => ['Despesa', 'Receita'].includes(t.tipo)).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 5);
  const prox = d.comp[0];

  return top('Início', ymLabelLong(a.mes)) +
    `${d.renda > 0 ? '' : '<div class="card" data-go="ajustes" style="cursor:pointer;border-color:var(--warn)"><b>Defina sua renda mensal</b><div class="sub">Sem ela, a previsão e o orçamento usam só o que já entrou. Toque para informar em Ajustes.</div></div>'}
    <div class="card" data-go="metas" style="cursor:pointer">
      ${anel(a.meta > 0 ? a.ecoPrev / a.meta : 0, brl0(a.ecoPrev), 'economia prevista', ok ? 'good' : 'bad')}
      <div class="row" style="justify-content:center;margin-top:6px;gap:8px">
        ${ok ? chip(`Meta de ${brl0(a.meta)} no caminho: +${brl0(a.gap)}`, 'good') : chip(`Faltam ${brl0(-a.gap)} para a meta de ${brl0(a.meta)}`, 'bad')}
      </div>
      ${a.temDados ? '' : '<div class="note" style="text-align:center">Ainda sem lançamentos neste mês: a previsão usa só a renda e os fixos.</div>'}
    </div>
    <div class="card">
      <div class="sub">Para cumprir a meta, ainda pode gastar (variáveis)</div>
      <div class="big ${a.pode > 0 ? '' : 'neg'}">${a.diasRestantes > 0 ? `${brl(a.porDia)} <span class="sub">por dia</span>` : brl(a.pode)}</div>
      <div class="sub">${a.diasRestantes > 0 ? `${brl(a.pode)} nos ${a.diasRestantes} dias que faltam` : 'O mês terminou'}${a.pode === 0 ? ' · os gastos previstos já consomem tudo que sobra depois da meta: reveja os variáveis' : ''}</div>
    </div>
    <div class="grid3">
      <div class="kpi"><div class="l">Receitas</div><div class="v pos">${brl0(a.recAgora)}</div></div>
      <div class="kpi"><div class="l">Gastos</div><div class="v">${brl0(a.despAgora)}</div></div>
      <div class="kpi"><div class="l">Saldo</div><div class="v ${a.recAgora - a.despAgora < 0 ? 'neg' : ''}">${brl0(a.recAgora - a.despAgora)}</div></div>
    </div>
    <div class="card"><h3>Previsão de fechamento</h3>
      <div class="row"><span class="sub">Receita prevista</span><b class="num">${brl(a.recPrev)}</b></div>
      <div class="row"><span class="sub">Já gasto no mês</span><b class="num">${brl(a.despAgora)}</b></div>
      <div class="row"><span class="sub">Fixos que ainda vão cair</span><b class="num">${brl(a.fixosPend)}</b></div>
      <div class="row"><span class="sub">Variáveis até o fim (ritmo de ${brl(a.ritmo)}/dia)</span><b class="num">${brl(a.ritmo * a.diasRestantes)}</b></div>
      <div class="note">Receita prevista = maior entre o que já entrou e sua renda de referência (${d.renda > 0 ? brl0(d.renda) : 'não definida'}; informe em Ajustes).</div>
    </div>
    ${alertas.length ? `<h2>Atenção</h2><div class="card tight">${alertas.join('')}</div>` : ''}
    ${fixosVir.length ? `<h2>Fixos que ainda vão cair neste mês</h2><div class="card tight">${fixosVir.map((r) => `<div class="item" style="cursor:default"><div class="dot">${iniciais(r.nome)}</div><div class="main"><div class="t">${esc(r.nome)}</div><div class="s">${esc(r.cat)}</div></div><div class="v">${brl(r.considerado)}</div></div>`).join('')}</div>` : ''}
    <div class="card"><div class="row"><div><div class="sub">Comprometido em ${ymLabelLong(prox.mes)}</div><div class="big">${pct(prox.pct)}</div></div>
      <div class="sub" style="text-align:right">parcelas ${brl0(prox.parcelas)}<br>fixos ${brl0(prox.fixos)}</div></div>
      <div class="bar ${prox.pct > 0.6 ? 'bad' : prox.pct > 0.5 ? 'warn' : ''}"><i style="width:${Math.min(prox.pct, 1) * 100}%"></i></div></div>
    <div class="row"><h2>Últimos lançamentos</h2><button class="small sec" data-go="lancamentos">Ver todos</button></div>
    <div class="card tight">${ultimos.map((t) => `<div class="item" style="cursor:default"><div class="dot">${iniciais(t.nome)}</div><div class="main"><div class="t">${esc(t.nome)}</div><div class="s">${fmtDM(t.date)} · ${esc(t.cat)}</div></div><div class="v">${valorHtml(t.valor)}</div></div>`).join('')}</div>`;
}

export function bind(view, S, act) {
  view.querySelectorAll('[data-filtro]').forEach((el) => el.addEventListener('click', () => { S.ui.lanc = { ...(S.ui.lanc || {}), mes: '', tipo: 'revisar', q: '' }; }));
}
