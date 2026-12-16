import { brl, brl0, esc, pct, ymLabel, ymLabelLong } from '../format.js';
import { top, options, chip, iniciais, lerNumero } from '../ui.js';
import { barras, hbarras, barraProgresso, pilha } from '../charts.js';
import { despesasPorCategoria, maioresGastos, fontesReceita, receitasPorDia, entreContas, resumoMes, porFormaPagamento, formasPorMes } from '../analytics.js';
import { fmtDM } from '../format.js';

const ABAS = [['mensal', 'Mensal'], ['receitas', 'Receitas'], ['categorias', 'Gastos'], ['pagamento', 'Pagamento'], ['parcelas', 'Parcelas'], ['fixos', 'Fixos'], ['futuro', 'Futuro'], ['insights', 'Insights']];

function mensal(S) {
  const p = S.d.persp.meses;
  const labels = p.map((m) => ymLabel(m.mes));
  return `<div class="card"><h3>Receitas x despesas</h3>${barras({ labels, series: [
      { nome: 'Receitas', cls: 's1', valores: p.map((m) => m.rec) }, { nome: 'Despesas', cls: 's2', valores: p.map((m) => m.desp) }] })}</div>
    <div class="card"><h3>Economia x meta</h3>${barras({ labels, series: [
      { nome: 'Economia real', cls: 's1', valores: p.map((m) => m.eco) }, { nome: 'Meta', cls: 's2', valores: p.map((m) => m.meta) }] })}
      <div class="note">Meses marcados como parciais não têm todos os extratos/faturas e não contam como “meta batida”.</div></div>
    <div class="card tight">${p.slice().reverse().map((m) => `<div class="item" style="cursor:default"><div class="main"><div class="t">${ymLabelLong(m.mes)}</div>
      <div class="s">Receitas ${brl0(m.rec)} · Despesas ${brl0(m.desp)}</div></div>
      <div style="text-align:right"><div class="num" style="font-weight:700">${brl0(m.eco)}</div>
      ${m.completo ? (m.bateu ? chip('Meta batida', 'good') : chip(`Faltou ${brl0(-m.dif)}`, 'bad')) : chip('Parcial')}</div></div>`).join('')}</div>`;
}

const mesAnalise = (S) => {
  const meses = S.d.meses.slice().reverse();
  if (!meses.includes(S.ui.anaMes)) S.ui.anaMes = meses.includes(S.d.mesBase) ? S.d.mesBase : meses[0];
  return [S.ui.anaMes, meses];
};

function receitas(S) {
  const [mes, meses] = mesAnalise(S);
  const r = resumoMes(S.trans, mes, S.d.resumo);
  const fontes = fontesReceita(S.trans, mes), dias = receitasPorDia(S.trans, mes), mov = entreContas(S.trans, mes);
  const nomeAnt = ymLabelLong(r.mesAnterior).split(' de ')[0];
  return `<select id="anaMes">${options(meses.map((m) => [m, ymLabelLong(m)]), mes)}</select>
    <div class="card"><div class="sub">Entrou em ${ymLabelLong(mes)}</div><div class="big pos">${brl(r.rec)}</div>
      <div class="sub">${fontes.length} ${fontes.length === 1 ? 'fonte' : 'fontes'} · ${dias.length} ${dias.length === 1 ? 'entrada' : 'entradas'}${r.sobraAnterior > 0 ? ` · ↪ mais ${brl(r.sobraAnterior)} que sobraram de ${nomeAnt}` : ''}</div>
      ${fontes.length ? `<div class="hr"></div>${hbarras(fontes.map((f) => ({ rotulo: f.nome, valor: f.total })), { total: r.rec, cor: 'good' })}` : ''}</div>

    ${fontes.length ? `<h2>De cada fonte</h2>${fontes.map((f) => `<div class="card"><div class="row"><div><div style="font-weight:700">${esc(f.nome)}</div><div class="sub">${esc(f.cat)}</div></div><b class="num pos">${brl(f.total)}</b></div>
      ${f.itens.map((i) => `<div class="row sub" style="padding-top:5px"><span>${fmtDM(i.date)} · caiu no ${esc(i.conta)}</span><span class="num">${brl(i.valor)}</span></div>`).join('')}</div>`).join('')}` : '<div class="card empty">Nenhuma receita neste mês.</div>'}

    ${dias.length ? `<h2>Dia a dia</h2><div class="card tight">${dias.map((x) => `<div class="item" style="cursor:default"><div class="dot">${x.date.slice(8)}</div><div class="main"><div class="t">${esc(x.nome)}</div><div class="s">${fmtDM(x.date)} · entrou no ${esc(x.conta)}</div></div><div class="v pos">+${brl(x.valor)}</div></div>`).join('')}</div>` : ''}

    ${mov.length ? `<h2>Entre suas contas</h2><div class="card tight">${mov.map((x) => `<div class="item dim" style="cursor:default;opacity:.8"><div class="dot">⇄</div><div class="main"><div class="t">${esc(x.rota)}</div><div class="s">${fmtDM(x.date)} · registrado no extrato ${esc(x.conta)}</div></div><div class="v">${brl(Math.abs(x.valor))}</div></div>`).join('')}</div>
      <div class="note">Dinheiro que só mudou de uma conta sua para outra. Não entra como receita nem como gasto. A mesma transferência pode aparecer duas vezes: na saída de uma conta e na entrada da outra.</div>` : ''}`;
}

function pagamento(S) {
  const [mes, meses] = mesAnalise(S);
  const { total, formas } = porFormaPagamento(S.trans, mes);
  const cred = formas.find((f) => f.forma === 'Crédito'), deb = formas.find((f) => f.forma === 'Débito');
  const evo = formasPorMes(S.trans);
  const destaque = cred || deb
    ? `<div class="grid2" style="margin-top:10px">
        <div class="kpi"><div class="l"><span class="sw" style="background:var(--s1)"></span>Crédito</div><div class="v">${brl0(cred?.total || 0)}</div><div class="sub">${cred ? `${cred.n} compras · ${pct(cred.pct)}` : 'sem compras'}</div></div>
        <div class="kpi"><div class="l"><span class="sw" style="background:var(--s2)"></span>Débito</div><div class="v">${brl0(deb?.total || 0)}</div><div class="sub">${deb ? `${deb.n} compras · ${pct(deb.pct)}` : 'sem compras'}</div></div></div>`
    : '';
  const cartao = (f) => `<div class="card"><div class="row"><div style="font-weight:700"><span class="sw" style="background:var(--${f.cor})"></span>${esc(f.forma)}</div><b class="num">${brl(f.total)}</b></div>
      <div class="sub">${pct(f.pct)} dos gastos · ${f.n} ${f.n === 1 ? 'lançamento' : 'lançamentos'} · média de ${brl(f.ticket)}</div>
      ${f.meios.length > 1 || f.forma === 'Crédito' ? `<div class="note" style="margin:6px 0 0">${f.meios.map((m) => `${esc(m.nome)}: <b>${brl0(m.valor)}</b>`).join(' · ')}</div>` : ''}
      <div class="hr" style="margin:8px 0"></div><div class="sub">Onde foi usado</div>
      ${hbarras(f.cats.map((c) => ({ rotulo: c.nome, valor: c.valor })), { total: f.total, corVar: f.cor })}
      <div class="note">Mais usado em: ${f.lojas.map((l) => `${esc(l.nome)} (${brl0(l.valor)})`).join(', ')}</div></div>`;
  return `<select id="anaMes">${options(meses.map((m) => [m, ymLabelLong(m)]), mes)}</select>
    <div class="card"><div class="row"><h3 style="margin:0">Como você pagou em ${ymLabelLong(mes)}</h3><b class="num">${brl(total)}</b></div>
      ${formas.length ? pilha(formas.map((f) => ({ rotulo: f.forma, valor: f.total, cor: f.cor }))) : '<div class="empty">Nenhum gasto neste mês.</div>'}
      ${destaque}</div>
    ${formas.map(cartao).join('')}
    ${evo.meses.length > 1 ? `<div class="card"><h3>Mês a mês</h3>${barras({ labels: evo.meses.map(ymLabel), empilhado: true, series: evo.series.map((s) => ({ nome: s.forma, cls: s.cor, valores: s.valores })) })}
      <div class="note">Crédito conta no mês de cada parcela. Pagamento de fatura e transferências entre suas contas não entram aqui, para não contar a mesma compra duas vezes.</div></div>` : ''}`;
}

function categorias(S) {
  const [mes, meses] = mesAnalise(S);
  const cats = despesasPorCategoria(S.trans, mes), total = cats.reduce((s, c) => s + c.valor, 0);
  const mg = maioresGastos(S.trans, mes, 10);
  return `<select id="anaMes">${options(meses.map((m) => [m, ymLabelLong(m)]), mes)}</select>
    <div class="card"><div class="row"><h3>Para onde foi o dinheiro</h3><b class="num">${brl(total)}</b></div>${hbarras(cats.slice(0, 12).map((c) => ({ rotulo: c.cat, valor: c.valor })), { total })}</div>
    <h2>10 maiores gastos</h2><div class="card tight">${mg.map((t) => `<div class="item" style="cursor:default"><div class="dot">${iniciais(t.nome)}</div><div class="main"><div class="t">${esc(t.nome)}</div><div class="s">${t.date.slice(8)}/${t.date.slice(5, 7)} · ${esc(t.cat)}</div></div><div class="v">${brl(-t.valor)}</div></div>`).join('')}</div>`;
}

function parcelas(S) {
  const ps = S.d.parcelas, at = ps.filter((p) => p.ativa), qt = ps.filter((p) => !p.ativa);
  const mensalAt = at.reduce((s, p) => s + p.valor, 0), saldo = at.reduce((s, p) => s + p.valorRestante, 0);
  const ult = at.map((p) => p.ultima).sort().pop();
  const card = (p) => `<div class="card"><div class="row"><div><div class="t" style="font-weight:700">${esc(p.desc)}</div><div class="sub">${esc(p.origem)} · ${esc(p.cat)}</div></div><div class="num" style="font-weight:700">${brl(p.valor)}<span class="sub">/mês</span></div></div>
    ${barraProgresso(p.k / p.n, p.ativa ? '' : 'good')}
    <div class="row sub" style="margin-top:6px"><span>${p.k} de ${p.n} pagas</span><span>${p.ativa ? `faltam ${p.restantes} · ${brl(p.valorRestante)} · até ${ymLabel(p.ultima)}` : 'quitada'}</span></div></div>`;
  return `<div class="grid3"><div class="kpi"><div class="l">Por mês</div><div class="v">${brl0(mensalAt)}</div></div>
    <div class="kpi"><div class="l">A pagar</div><div class="v">${brl0(saldo)}</div></div>
    <div class="kpi"><div class="l">Termina</div><div class="v">${ult ? ymLabel(ult) : '-'}</div></div></div>
    ${at.map(card).join('') || '<div class="empty">Nenhuma parcela em aberto.</div>'}
    ${qt.length ? `<h2>Já quitadas</h2>${qt.map(card).join('')}` : ''}`;
}

function fixos(S) {
  const r = S.d.recorr;
  const linha = (x) => `<div class="item" style="cursor:default" data-nome="${esc(x.nome)}"><div class="main"><div class="t">${esc(x.nome)}</div><div class="s">${esc(x.cat)} · ${x.meses} ${x.meses === 1 ? 'mês' : 'meses'} · média ${brl(x.mensal)}${x.multi > 1 && x.parecidos ? ' · vários pagamentos no mês' : ''}</div></div>
    <div class="col" style="align-items:flex-end;gap:4px"><input class="vfix" inputmode="decimal" placeholder="${x.mensal.toFixed(2).replace('.', ',')}" value="${x.ajuste != null ? String(x.ajuste).replace('.', ',') : ''}" style="width:96px;padding:6px 8px;text-align:right" ${x.fixo === 'S' ? '' : 'disabled'}>
    <label style="font-size:12px"><input type="checkbox" class="fx" ${x.fixo === 'S' ? 'checked' : ''}> fixo</label></div></div>`;
  return `<div class="card"><div class="row"><div><div class="sub">Gastos fixos por mês</div><div class="big">${brl(S.d.fixos)}</div></div></div>
    <div class="note">Detectados automaticamente (aparecem em 2 meses ou mais, ou são de categoria fixa). Marque “fixo” ou corrija o valor mensal: isso alimenta o comprometimento e o orçamento. Deixe o valor vazio para usar a média.</div></div>
    <div class="card tight">${r.map(linha).join('')}</div>`;
}

function futuro(S) {
  const c = S.d.comp;
  return `<div class="card"><h3>Dinheiro comprometido nos próximos meses</h3>${barras({ labels: c.map((m) => ymLabel(m.mes)), empilhado: true, series: [
      { nome: 'Parcelas', cls: 's2', valores: c.map((m) => m.parcelas) }, { nome: 'Fixos', cls: 's1', valores: c.map((m) => m.fixos) }] })}
    <div class="note">Renda de referência: ${brl(S.d.renda)}. Fixos se repetem todo mês; parcelas seguem o calendário das faturas.</div></div>
    <div class="card scroll"><table class="t"><tr><th>Mês</th><th>Parcelas</th><th>Fixos</th><th>% renda</th><th>Livre</th></tr>
    ${c.map((m) => `<tr><td>${ymLabel(m.mes)}</td><td>${brl0(m.parcelas)}</td><td>${brl0(m.fixos)}</td><td class="${m.pct > 0.6 ? 'neg' : ''}">${pct(m.pct)}</td><td>${brl0(m.livre)}</td></tr>`).join('')}</table></div>`;
}

function insights(S) {
  return S.d.insights.map(([t, x]) => `<div class="card"><h3>${esc(t)}</h3><div>${esc(x)}</div></div>`).join('') + `<div class="note">Calculado sobre ${ymLabelLong(S.d.mesBase)}, o último mês com extratos completos.</div>`;
}

export function render(S) {
  if (S.d.vazio) return top('Análises', '') + '<div class="card empty">Importe seus extratos em Ajustes para ver as análises.</div>';
  const aba = (S.ui.anaAba ||= 'mensal');
  const corpo = ({ mensal, receitas, categorias, pagamento, parcelas, fixos, futuro, insights }[aba] || mensal)(S);
  return top('Análises', '') + `<div class="seg" id="abas">${ABAS.map(([k, l]) => `<button data-aba="${k}" class="${aba === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="corpo">${corpo}</div>`;
}

export function bind(view, S, act) {
  if (S.d.vazio) return;
  view.querySelector('#abas').onclick = (e) => {
    const b = e.target.closest('[data-aba]');
    if (b) { S.ui.anaAba = b.dataset.aba; act.render(); }
  };
  const sel = view.querySelector('#anaMes');
  if (sel) sel.onchange = (e) => { S.ui.anaMes = e.target.value; act.render(); };
  const salvar = async (nome, patch) => act.saveKV('recAj', { ...S.recAj, [nome]: { ...(S.recAj[nome] || {}), ...patch } });
  view.querySelectorAll('.fx').forEach((c) => c.addEventListener('change', () => salvar(c.closest('[data-nome]').dataset.nome, { fixo: c.checked ? 'S' : 'N' })));
  view.querySelectorAll('.vfix').forEach((i) => i.addEventListener('change', () => {
    const v = lerNumero(i.value);
    salvar(i.closest('[data-nome]').dataset.nome, { valor: Number.isFinite(v) ? v : null });
  }));
}
