import { brl, esc, fmtDMY, ymLabel, ymLabelLong } from '../format.js';
import { top, options, valorHtml, iniciais, chip, categorias, FORA_DOS_TOTAIS } from '../ui.js';
import { CONFIG } from '../config-default.js';

const TIPO_CHIPS = [['todos', 'Todos'], ['despesa', 'Despesas'], ['receita', 'Receitas'], ['outros', 'Entre contas e outros'], ['revisar', 'Revisar']];

function filtros(S) {
  const f = (S.ui.lanc ||= { mes: undefined, q: '', tipo: 'todos', cat: '' });
  if (f.mes === undefined) f.mes = S.d.meses?.includes(S.d.mesCorrente) ? S.d.mesCorrente : S.d.meses?.[S.d.meses.length - 1] || '';
  return f;
}

function filtrar(S) {
  const f = filtros(S), q = f.q.trim().toLowerCase();
  return S.trans
    .filter((t) => !f.mes || t.mesRef === f.mes)
    .filter((t) => (f.tipo === 'despesa' ? t.tipo === 'Despesa' : f.tipo === 'receita' ? t.tipo === 'Receita' : f.tipo === 'outros' ? FORA_DOS_TOTAIS.has(t.tipo) : f.tipo === 'revisar' ? t.cat.includes('(revisar)') : true))
    .filter((t) => !f.cat || t.cat === f.cat)
    .filter((t) => !q || (t.nome + ' ' + t.descricao + ' ' + t.cat).toLowerCase().includes(q))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function listaHtml(S) {
  const lst = filtrar(S);
  if (!lst.length) return '<div class="empty">Nenhum lançamento com esses filtros.</div>';
  let html = '', dia = '';
  const tot = lst.filter((t) => t.tipo === 'Despesa').reduce((s, t) => s - t.valor, 0);
  for (const t of lst) {
    if (t.date !== dia) { dia = t.date; html += `<div class="day">${fmtDMY(dia)}</div>`; }
    const fora = FORA_DOS_TOTAIS.has(t.tipo);
    const pend = t.source !== 'csv';
    html += `<div class="item ${fora ? 'dim' : ''}" data-id="${esc(t.id)}"><div class="dot">${iniciais(t.nome)}</div>
      <div class="main"><div class="t">${esc(t.nome)}${t.parcela ? `<span class="tag">${esc(t.parcela)}</span>` : ''}${pend ? `<span class="tag">${t.source === 'wallet' ? 'Wallet' : 'manual'}</span>` : ''}</div>
      <div class="s">${esc(t.cat)}${fora ? ' · não conta como gasto nem receita' : ''} · ${esc(t.meio)}</div></div>
      <div class="v">${valorHtml(t.valor)}</div></div>`;
  }
  return `<div class="note">${lst.length} lançamentos · despesas: ${brl(tot)}</div><div class="card tight">${html}</div>`;
}

export function render(S) {
  if (S.d.vazio) return top('Lançamentos', '', false) + '<div class="card empty">Nenhum lançamento ainda. Importe extratos em Ajustes ou adicione um gasto.</div>';
  const f = filtros(S);
  return top('Lançamentos', '', false) +
    `<div class="row" style="gap:8px"><select id="mes">${options([['', 'Todos os meses'], ...S.d.meses.slice().reverse().map((m) => [m, ymLabelLong(m)])], f.mes)}</select>
      <select id="cat">${options(categorias(S), f.cat, 'Todas as categorias')}</select></div>
    <input id="q" type="search" placeholder="Buscar loja, categoria…" value="${esc(f.q)}" style="margin:8px 0">
    <div class="chips" id="chips">${TIPO_CHIPS.map(([k, l]) => `<button data-tipo="${k}" class="${f.tipo === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="lista">${listaHtml(S)}</div>`;
}

export function editar(S, act, id) {
  const t = S.trans.find((x) => x.id === id);
  if (!t) return;
  const sheet = act.modal(`<h3>${esc(t.nome)}</h3>
    <div class="sub">${fmtDMY(t.date)} · ${esc(t.origem)} · ${esc(t.meio)}${t.parcela ? ' · parcela ' + esc(t.parcela) : ''}</div>
    <div class="big" style="margin:6px 0">${valorHtml(t.valor)}</div>
    <div class="note">${esc(t.descricao)}</div>
    <label class="f">Categoria<select id="ecat">${options(categorias(S), t.cat)}</select></label>
    <label class="f">Tipo<select id="etipo">${options(CONFIG.tipos, t.tipo)}</select></label>
    <div class="note">Receita e Despesa entram nos totais. Transferência interna, Investimento e Pagamento de fatura ficam de fora para não contar duas vezes.</div>
    <label class="f" style="display:flex;gap:8px;align-items:center;text-transform:none;font-size:14px"><input type="checkbox" id="elearn" checked> Sempre categorizar “${esc(t.nomeOrig || t.nome)}” assim</label>
    <div class="row" style="margin-top:14px;gap:8px"><button class="danger" id="edel">Excluir</button><button id="esave" style="flex:1">Salvar</button></div>`);
  sheet.querySelector('#esave').onclick = async () => {
    const cat = sheet.querySelector('#ecat').value, tipo = sheet.querySelector('#etipo').value;
    const mudouCat = cat !== t.cat, mudouTipo = tipo !== t.tipo;
    act.closeModal();
    if (mudouCat || mudouTipo)
      await act.updateTx(id, { catAj: mudouCat ? cat : t.catAj || '', tipoAj: mudouTipo ? tipo : t.tipoAj || '' }, sheet.querySelector('#elearn').checked && mudouCat);
    act.toast('Salvo');
  };
  sheet.querySelector('#edel').onclick = async () => {
    if (!confirm('Excluir este lançamento?')) return;
    act.closeModal();
    await act.deleteTx(id);
    act.toast('Excluído');
  };
}

export function bind(view, S, act) {
  const f = filtros(S);
  const refresh = () => { view.querySelector('#lista').innerHTML = listaHtml(S); };
  if (S.d.vazio) return;
  view.querySelector('#mes').onchange = (e) => { f.mes = e.target.value; refresh(); };
  view.querySelector('#cat').onchange = (e) => { f.cat = e.target.value; refresh(); };
  view.querySelector('#q').oninput = (e) => { f.q = e.target.value; refresh(); };
  view.querySelector('#chips').onclick = (e) => {
    const b = e.target.closest('[data-tipo]');
    if (!b) return;
    f.tipo = b.dataset.tipo;
    view.querySelectorAll('#chips button').forEach((x) => x.classList.toggle('on', x === b));
    refresh();
  };
  view.querySelector('#lista').onclick = (e) => {
    const it = e.target.closest('[data-id]');
    if (it) editar(S, act, it.dataset.id);
  };
}
