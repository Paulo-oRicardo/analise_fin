import { brl, brl0, esc, pct, ymLabel, ymLabelLong, fmtDM, fmtDMY } from '../format.js';
import { top, chip, ICON, valorHtml, iniciais } from '../ui.js';
import { anel, barraProgresso, pilha } from '../charts.js';
import { statusLimite, metaFor } from '../goals.js';
import { resumoMes, fontesReceita, despesasPorCategoria, porFormaPagamento } from '../analytics.js';

// meses disponíveis no seletor: os que têm dados + o mês atual
const mesesSeletor = (d) => [...new Set([...d.meses, d.mesCorrente])].sort().reverse();

function situacao(S, mes) {
  const d = S.d;
  if (mes === d.mesCorrente) return chip('Mês em andamento', 'warn');
  if (d.completos.has(mes)) return chip('Mês completo', 'good');
  const fim = Object.values(d.cob).map((c) => c.fim).sort()[0];
  return chip(`Dados parciais${fim ? ' · extratos até ' + fmtDMY(fim) : ''}`);
}

function linhaValor(rotulo, valor, { cls = '', sub = '', forte = false, attrs = '' } = {}) {
  return `<div class="row" style="padding:7px 0" ${attrs}><div><div class="${forte ? '' : 'sub'}" style="${forte ? 'font-weight:700' : ''}">${rotulo}</div>${sub ? `<div class="note" style="margin:0">${sub}</div>` : ''}</div>
    <b class="num ${cls}" style="${forte ? 'font-size:20px' : ''}">${valor}</b></div>`;
}

// Resumo de qualquer mês: entrou, saiu, sobrou (+ sobra que veio do mês anterior)
function resumoHtml(S, mes) {
  const r = resumoMes(S.trans, mes, S.d.resumo);
  const fontes = fontesReceita(S.trans, mes);
  const cats = despesasPorCategoria(S.trans, mes);
  const nomeAnt = ymLabelLong(r.mesAnterior).split(' de ')[0];
  return `<div class="card">
      <div class="row"><h3 style="margin:0">${ymLabelLong(mes)}</h3>${situacao(S, mes)}</div>
      <div class="hr"></div>
      ${linhaValor('Entrou', '+' + brl(r.rec), { cls: 'pos', sub: `${fontes.length} ${fontes.length === 1 ? 'fonte' : 'fontes'} de receita · toque para ver`, attrs: `data-ana="receitas" style="cursor:pointer;padding:7px 0"` })}
      ${linhaValor('Saiu (gastos)', '−' + brl(r.desp), { sub: 'toque para ver por categoria', attrs: `data-ana="categorias" style="cursor:pointer;padding:7px 0"` })}
      <div class="hr" style="margin:6px 0"></div>
      ${linhaValor('Sobrou no mês', brl(r.saldo), { cls: r.saldo < 0 ? 'neg' : '', forte: true })}
      ${r.sobraAnterior > 0 ? linhaValor(`↪ Sobra que veio de ${nomeAnt}`, '+' + brl(r.sobraAnterior), { cls: 'pos', sub: 'o que sobrou no mês anterior e passa para este' })
        + linhaValor('Total disponível', brl(r.disponivel), { forte: true, cls: r.disponivel < 0 ? 'neg' : '' }) : ''}
      ${r.movidoEntreContas || r.invest ? `<div class="note">${r.movidoEntreContas ? `${brl(r.movidoEntreContas)} só mudaram de uma conta sua para outra (não contam como gasto)` : ''}${r.movidoEntreContas && r.invest ? ' · ' : ''}${r.invest ? `${r.invest > 0 ? 'Investido' : 'Resgatado de investimentos'}: ${brl(Math.abs(r.invest))}` : ''}</div>` : ''}
    </div>
    ${fontes.length || cats.length ? `<div class="grid2">
      <div class="card" data-ana="receitas" style="cursor:pointer;margin:0"><div class="sub">De onde veio</div>${fontes.slice(0, 3).map((f) => `<div class="row" style="font-size:13px;padding-top:4px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.nome)}</span><b class="num">${brl0(f.total)}</b></div>`).join('') || '<div class="note">Nenhuma receita</div>'}</div>
      <div class="card" data-ana="categorias" style="cursor:pointer;margin:0"><div class="sub">Para onde foi</div>${cats.slice(0, 3).map((c) => `<div class="row" style="font-size:13px;padding-top:4px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.cat)}</span><b class="num">${brl0(c.valor)}</b></div>`).join('') || '<div class="note">Nenhum gasto</div>'}</div>
    </div>` : ''}`;
}

// Crédito x débito x Pix… do mês, num relance
function pagamentoHtml(S, mes) {
  const { total, formas } = porFormaPagamento(S.trans, mes);
  if (!formas.length) return '';
  const top = formas[0];
  return `<div class="card" data-ana="pagamento" style="cursor:pointer"><div class="row"><div class="sub">Como você pagou</div><span class="sub">detalhes ›</span></div>
    <div style="font-weight:700;margin-top:2px">${esc(top.forma)} foi o mais usado: ${pct(top.pct)} dos gastos</div>
    ${pilha(formas.slice(0, 4).map((f) => ({ rotulo: f.forma, valor: f.total, cor: f.cor }))
      .concat(formas.length > 4 ? [{ rotulo: 'Outras formas', valor: formas.slice(4).reduce((s, f) => s + f.total, 0), cor: 's0' }] : []))}</div>`;
}

// Mês já encerrado: bateu a meta?
function metaFechadaHtml(S, mes) {
  const r = S.d.resumo[mes];
  if (!r) return '';
  const meta = metaFor(S.metaHist, mes);
  const completo = S.d.completos.has(mes);
  const ok = r.saldo >= meta;
  return `<div class="card" data-go="metas" style="cursor:pointer"><div class="row"><div><div class="sub">Meta de economia</div><div class="big">${brl0(r.saldo)} <span class="sub">de ${brl0(meta)}</span></div></div>
    ${completo ? (ok ? chip('Meta batida', 'good') : chip(`Faltaram ${brl0(meta - r.saldo)}`, 'bad')) : chip('Mês parcial')}</div>
    ${barraProgresso(meta > 0 ? r.saldo / meta : 0, ok ? 'good' : 'bad')}
    ${completo ? '' : '<div class="note">Faltam extratos ou faturas deste mês: o resultado pode mudar ao importar o restante.</div>'}</div>`;
}

// Mês atual: previsão até o fim do mês
function andamentoHtml(S) {
  const d = S.d, a = d.persp.andamento, ok = a.gap >= 0;
  return `<h2>Previsão até o fim do mês</h2>
    <div class="card" data-go="metas" style="cursor:pointer">
      ${anel(a.meta > 0 ? a.ecoPrev / a.meta : 0, brl0(a.ecoPrev), 'economia prevista', ok ? 'good' : 'bad')}
      <div class="row" style="justify-content:center;margin-top:6px">${ok ? chip(`Meta de ${brl0(a.meta)} no caminho: +${brl0(a.gap)}`, 'good') : chip(`Faltam ${brl0(-a.gap)} para a meta de ${brl0(a.meta)}`, 'bad')}</div>
    </div>
    <div class="card">
      <div class="sub">Para cumprir a meta, ainda pode gastar</div>
      <div class="big ${a.pode > 0 ? '' : 'neg'}">${a.diasRestantes > 0 ? `${brl(a.porDia)} <span class="sub">por dia</span>` : brl(a.pode)}</div>
      <div class="sub">${a.diasRestantes > 0 ? `${brl(a.pode)} nos ${a.diasRestantes} dias que faltam` : 'O mês terminou'}${a.pode === 0 ? '. Os gastos previstos já consomem tudo o que sobra depois da meta: reveja os gastos variáveis.' : ''}</div>
      <div class="hr"></div>
      ${linhaValor('Receita prevista', brl(a.recPrev), { sub: d.renda > 0 ? `maior entre o que já entrou (${brl0(a.recAgora)}) e sua renda de referência (${brl0(d.renda)})` : 'sua renda de referência não está definida: usando só o que já entrou' })}
      ${linhaValor('Já gasto', brl(a.despAgora))}
      ${linhaValor('Fixos que ainda vão cair', brl(a.fixosPend))}
      ${linhaValor('Gastos do dia a dia até o fim do mês', brl(a.ritmo * a.diasRestantes), { sub: `no ritmo atual de ${brl(a.ritmo)} por dia` })}
    </div>`;
}

function alertasHtml(S, mes) {
  const d = S.d;
  const gastosMes = S.trans.filter((t) => t.mesRef === mes && t.tipo === 'Despesa');
  const al = [];
  for (const [cat, lim] of Object.entries(S.limites)) {
    const g = -gastosMes.filter((t) => t.cat === cat).reduce((s, t) => s + t.valor, 0);
    const st = statusLimite(g, lim);
    if (st.nivel !== 'ok' && st.nivel !== 'nenhum')
      al.push(`<div class="item" data-go="metas"><span class="chip ${st.nivel === 'estourou' ? 'bad' : 'warn'}">${ICON.alert} ${st.nivel === 'estourou' ? 'Limite' : '80%'}</span><div class="main"><div class="t">${esc(cat)}</div><div class="s">${brl(g)} de ${brl(lim)} (${pct(st.pct)})</div></div></div>`);
  }
  if (mes === d.mesCorrente)
    for (const o of d.persp.orcamento.filter((x) => x.situacao === 'Acima' && !(x.cat in S.limites)).slice(0, 3))
      al.push(`<div class="item" data-ana="categorias"><span class="chip warn">${ICON.alert} Orçamento</span><div class="main"><div class="t">${esc(o.cat)}</div><div class="s">${brl(o.agora)} gastos; o sugerido para cumprir a meta é ${brl(o.orc)}</div></div></div>`);
  const revisar = S.trans.filter((t) => t.cat.includes('(revisar)')).length;
  if (revisar) al.push(`<div class="item" data-go="lancamentos" data-filtro="revisar"><span class="chip">Revisar</span><div class="main"><div class="t">${revisar} lançamentos sem categoria</div><div class="s">Toque para categorizar; o app aprende a regra</div></div></div>`);
  if (d.renda <= 0) al.unshift(`<div class="item" data-go="ajustes"><span class="chip warn">${ICON.alert} Renda</span><div class="main"><div class="t">Defina sua renda mensal</div><div class="s">Usada na previsão, no orçamento e no comprometimento</div></div></div>`);
  return al.length ? `<h2>Atenção</h2><div class="card tight">${al.join('')}</div>` : '';
}

export function render(S) {
  const d = S.d;
  if (d.vazio)
    return top('Finanças', 'Bem-vindo') + `<div class="card empty"><h3>Comece importando seus dados</h3>
      <p>Importe os CSVs de extrato e fatura do C6 e do Nubank, ou registre um gasto à mão. O app categoriza tudo sozinho.</p>
      <div class="row" style="justify-content:center;gap:8px"><button data-go="ajustes">Importar extratos</button><button class="sec" data-go="add">Adicionar gasto</button></div></div>`;

  const meses = mesesSeletor(d);
  const mes = meses.includes(S.ui.inicioMes) ? S.ui.inicioMes : d.mesCorrente;
  const atual = mes === d.mesCorrente;
  const prox = d.comp[0];
  const ultimos = S.trans.filter((t) => t.mesRef === mes && ['Despesa', 'Receita'].includes(t.tipo)).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 5);

  return top('Início', '') +
    `<div class="chips" id="meses">${meses.map((m) => `<button data-mes="${m}" class="${m === mes ? 'on' : ''}">${ymLabel(m)}</button>`).join('')}</div>
    ${resumoHtml(S, mes)}
    ${pagamentoHtml(S, mes)}
    ${atual ? andamentoHtml(S) : metaFechadaHtml(S, mes)}
    ${alertasHtml(S, mes)}
    ${atual && prox ? `<div class="card" data-ana="futuro" style="cursor:pointer"><div class="row"><div><div class="sub">Já comprometido em ${ymLabelLong(prox.mes)}</div><div class="big">${d.renda > 0 ? pct(prox.pct) : brl0(prox.total)}</div></div>
      <div class="sub" style="text-align:right">parcelas ${brl0(prox.parcelas)}<br>fixos ${brl0(prox.fixos)}</div></div>
      ${d.renda > 0 ? `<div class="bar ${prox.pct > 0.6 ? 'bad' : prox.pct > 0.5 ? 'warn' : ''}"><i style="width:${Math.min(prox.pct, 1) * 100}%"></i></div><div class="note">da sua renda de ${brl0(d.renda)}</div>` : ''}</div>` : ''}
    <div class="row"><h2>Lançamentos de ${ymLabel(mes)}</h2><button class="small sec" id="verTodos">Ver todos</button></div>
    <div class="card tight">${ultimos.map((t) => `<div class="item" style="cursor:default"><div class="dot">${iniciais(t.nome)}</div><div class="main"><div class="t">${esc(t.nome)}</div><div class="s">${fmtDM(t.date)} · ${esc(t.cat)}</div></div><div class="v">${valorHtml(t.valor)}</div></div>`).join('') || '<div class="empty">Nenhum lançamento neste mês.</div>'}</div>`;
}

export function bind(view, S, act) {
  if (S.d.vazio) return;
  const mesSel = () => (mesesSeletor(S.d).includes(S.ui.inicioMes) ? S.ui.inicioMes : S.d.mesCorrente);
  view.querySelector('#meses').onclick = (e) => {
    const b = e.target.closest('[data-mes]');
    if (b) { S.ui.inicioMes = b.dataset.mes; act.render(); }
  };
  // atalhos para as abas de Análises já no mês escolhido
  view.querySelectorAll('[data-ana]').forEach((el) => el.addEventListener('click', () => {
    S.ui.anaAba = el.dataset.ana;
    S.ui.anaMes = mesSel();
    act.go('analises');
  }));
  view.querySelector('#verTodos').onclick = () => { S.ui.lanc = { ...(S.ui.lanc || {}), mes: mesSel(), tipo: 'todos', q: '', cat: '' }; act.go('lancamentos'); };
  view.querySelectorAll('[data-filtro]').forEach((el) => el.addEventListener('click', () => { S.ui.lanc = { ...(S.ui.lanc || {}), mes: '', tipo: 'revisar', q: '', cat: '' }; }));
}
