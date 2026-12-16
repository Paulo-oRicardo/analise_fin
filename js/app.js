// Estado, ações e roteador do app. Os dados ficam só neste aparelho (IndexedDB).
import * as DB from './db.js';
import { CONFIG } from './config-default.js';
import { decodeBuffer, parseText, assignIds, parseWalletText } from './parsers.js';
import { buildRules, categorizeOne, finalize, suggest } from './categorize.js';
import { reconcile } from './reconcile.js';
import { derive } from './derive.js';
import { todayISO, ym, uid, esc, norm, round2 } from './format.js';
import { ICON } from './ui.js';
import * as inicio from './pages/inicio.js';
import * as lancamentos from './pages/lancamentos.js';
import * as add from './pages/add.js';
import * as analises from './pages/analises.js';
import * as metas from './pages/metas.js';
import * as investir from './pages/investir.js';
import * as ajustes from './pages/ajustes.js';
import * as revisao from './pages/revisao.js';
import * as guia from './pages/guia.js';

const PAGES = { inicio, lancamentos, add, analises, metas, investir, ajustes, revisao, guia };

export const S = {
  trans: [], rules: [], d: null, ui: {},
  settings: { titular: '', empregadores: [], regrasImportadas: [], regrasAprendidas: [], rendaRef: null },
  metaHist: [{ de: '0000-00', valor: CONFIG.metaMensal }],
  limites: {}, objetivos: [], recAj: {}, ignorados: [], walletSeen: [],
  alvos: { ...CONFIG.alvos }, baldesAj: {}, assAj: {}, revisoes: {},
  invest: { ativos: [], cdi: CONFIG.cdiPadrao, ir: CONFIG.irPadrao },
  metaLP: { nome: 'Meta de longo prazo', alvo: 100000, prazo: '' },
};

// ---------- carga e cálculo
async function load() {
  const g = (k, d) => DB.kvGet(k, d);
  const [tx, settings, metaHist, limites, objetivos, invest, metaLP, recAj, ignorados, walletSeen, alvos, baldesAj, assAj, revisoes] = await Promise.all([
    DB.getAllTx(), g('settings', S.settings), g('metaHist', S.metaHist), g('limites', S.limites), g('objetivos', S.objetivos),
    g('invest', S.invest), g('metaLP', S.metaLP), g('recAj', S.recAj), g('ignorados', S.ignorados), g('walletSeen', S.walletSeen),
    g('alvos', S.alvos), g('baldesAj', S.baldesAj), g('assAj', S.assAj), g('revisoes', S.revisoes),
  ]);
  Object.assign(S, { settings: { ...S.settings, ...settings }, metaHist, limites, objetivos, invest, metaLP, recAj, ignorados, walletSeen, alvos, baldesAj, assAj, revisoes });
  S.trans = tx.map(finalize);
  await migrar();
  recompute();
}

export function recompute() {
  S.rules = buildRules(S.settings);
  S.d = derive(S, todayISO());
}

// ---------- ações
const saveKV = async (k, v) => { S[k] = v; await DB.kvSet(k, v); };

// Quando uma versão nova muda a lógica de categorização, reaplica as regras nos lançamentos já guardados.
// Correções feitas à mão (categoria/tipo ajustados) são mantidas.
const REGRAS_VERSAO = 3;
async function migrar() {
  const v = await DB.kvGet('regrasVersao', 0);
  if (v >= REGRAS_VERSAO) return;
  if (S.trans.length) {
    S.rules = buildRules(S.settings);
    await recategorizeAll();
    S.ui.atualizado = true;
  }
  await DB.kvSet('regrasVersao', REGRAS_VERSAO);
}

function recategorizeAll() {
  for (const t of S.trans) { Object.assign(t, categorizeOne(t, S.rules)); finalize(t); }
  return DB.putTx(S.trans);
}

export const act = {
  async saveKV(k, v) { await saveKV(k, v); recompute(); render(); },
  async saveSettings(patch, recat = false) {
    await saveKV('settings', { ...S.settings, ...patch });
    S.rules = buildRules(S.settings);
    if (recat) await recategorizeAll();
    recompute(); render();
  },
  async addTx({ valor, tipo, loja, date, forma, cat, parcelas = 1 }) {
    const v = round2(Math.abs(valor)) * (tipo === 'Receita' ? 1 : -1);
    const base = { id: uid(), date, origem: 'Manual', meio: forma, descricao: loja, nomeOrig: loja, valor: v, catBanco: '', parcela: parcelas > 1 ? `1/${parcelas}` : '', mesRef: ym(date), mesFatura: parcelas > 1 ? ym(date) : null, uid: null, cartao: '', source: 'manual', arquivo: 'manual' };
    const c = categorizeOne(base, S.rules);
    const t = finalize({ ...base, ...c, catAj: cat && cat !== c.catAuto ? cat : '', tipoAj: tipo === 'Receita' && c.tipoAuto !== 'Receita' ? 'Receita' : '' });
    S.trans.push(t);
    await DB.putTx([t]);
    recompute();
    return t;
  },
  async updateTx(id, patch, aprender = false) {
    const t = S.trans.find((x) => x.id === id);
    if (!t) return;
    Object.assign(t, patch);
    if (aprender && patch.catAj) {
      const padrao = (t.nomeOrig && norm(t.nomeOrig).length >= 3 ? t.nomeOrig : t.descricao).trim();
      const aprendidas = [{ padrao, cat: patch.catAj, tipo: patch.tipoAj || '', nome: t.nome }, ...S.settings.regrasAprendidas.filter((r) => r.padrao !== padrao)];
      await saveKV('settings', { ...S.settings, regrasAprendidas: aprendidas });
      S.rules = buildRules(S.settings);
      await recategorizeAll();
    } else {
      finalize(t);
      await DB.putTx([t]);
    }
    recompute(); render();
  },
  async deleteTx(id) {
    const t = S.trans.find((x) => x.id === id);
    if (!t) return;
    if (t.source === 'csv') await saveKV('ignorados', [...S.ignorados, id]); // não volta numa reimportação
    S.trans = S.trans.filter((x) => x.id !== id);
    await DB.delTx([id]);
    recompute(); render();
  },
  // CSVs de extrato/fatura
  async importFiles(files) {
    const existentes = new Set(S.trans.map((t) => t.id)), ign = new Set(S.ignorados);
    const novos = [], resumo = [], naoReconhecidos = [];
    for (const f of files) {
      const p = parseText(decodeBuffer(await f.arrayBuffer()), f.name);
      if (!p) { naoReconhecidos.push(f.name); continue; }
      const recs = assignIds(p.recs, f.name);
      const frescos = recs.filter((r) => !existentes.has(r.id) && !ign.has(r.id));
      frescos.forEach((r) => existentes.add(r.id));
      novos.push(...frescos);
      resumo.push({ nome: f.name, total: recs.length, novos: frescos.length });
    }
    novos.forEach((r) => finalize(Object.assign(r, categorizeOne(r, S.rules))));
    const pend = S.trans.filter((t) => t.source === 'manual' || t.source === 'wallet');
    const pares = reconcile(novos, pend);
    for (const { bank, pendente } of pares) {
      if (!bank.catAj && pendente.cat !== bank.catAuto) bank.catAj = pendente.cat;
      if (!bank.tipoAj && pendente.tipo !== bank.tipoAuto && pendente.tipo === 'Receita') bank.tipoAj = pendente.tipo;
      finalize(bank);
    }
    const removidos = new Set(pares.map((p) => p.pendente.id));
    S.trans = S.trans.filter((t) => !removidos.has(t.id)).concat(novos);
    await DB.delTx([...removidos]);
    await DB.putTx(novos);
    recompute(); render();
    return { resumo, naoReconhecidos, conciliados: pares.length, novos: novos.length };
  },
  // fila de gastos da Apple Wallet gravada pelo Atalhos
  async syncWallet(texto) {
    const lidos = parseWalletText(texto);
    const seen = new Set(S.walletSeen), ign = new Set(S.ignorados);
    const novos = lidos.filter((r) => !seen.has(r.id) && !ign.has(r.id));
    novos.forEach((r) => finalize(Object.assign(r, categorizeOne(r, S.rules))));
    // se a compra já veio pela fatura em CSV, não duplica
    const csv = S.trans.filter((t) => t.source === 'csv' && t.valor < 0);
    const jaNoBanco = new Set(reconcile(csv, novos, { exigeNome: true }).map((p) => p.pendente.id));
    const adicionar = novos.filter((r) => !jaNoBanco.has(r.id));
    await saveKV('walletSeen', [...S.walletSeen, ...novos.map((r) => r.id)]);
    S.trans.push(...adicionar);
    await DB.putTx(adicionar);
    recompute(); render();
    return { lidos: lidos.length, novos: adicionar.length, repetidos: lidos.length - novos.length, jaNoBanco: jaNoBanco.size };
  },
  recategorizeAll: async () => { await recategorizeAll(); recompute(); render(); },
  async wipe() { await DB.clearAll(); location.reload(); },
  suggest: (texto, valor) => suggest(texto, S.rules, valor),
  render: () => render(),
  go: (rota) => { location.hash = '#/' + rota; },
  toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('on');
    clearTimeout(act._tt); act._tt = setTimeout(() => el.classList.remove('on'), 2800);
  },
  modal(html) {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="sheet">${html}</div>`;
    m.classList.add('on');
    return m.firstElementChild;
  },
  closeModal() { document.getElementById('modal').classList.remove('on'); },
  exportAll: () => DB.exportAll(),
  importAll: async (obj) => { await DB.importAll(obj); await load(); render(); },
};

// ---------- roteador
const TABS = [['inicio', 'Início', ICON.home], ['analises', 'Análises', ICON.chart], ['add', 'Adicionar', ICON.plus], ['metas', 'Metas', ICON.target], ['investir', 'Investir', ICON.trend]];

function rota() {
  const h = location.hash.replace(/^#\/?/, '') || 'inicio';
  const [nome, qs = ''] = h.split('?');
  return { nome: PAGES[nome] ? nome : 'inicio', params: Object.fromEntries(new URLSearchParams(qs)) };
}

export function render() {
  const { nome, params } = rota();
  const view = document.getElementById('view');
  const page = PAGES[nome];
  try {
    view.innerHTML = page.render(S, params);
    view.onclick = null;
    page.bind(view, S, act, params);
  } catch (e) {
    view.innerHTML = `<div class="card"><h3>Algo deu errado</h3><div class="sub">${esc(e.message)}</div></div>`;
    console.error(e);
  }
  document.getElementById('tabs').innerHTML = `<div class="in">${TABS.map(([k, l, ic]) => `<a href="#/${k}" class="${k === nome ? 'on' : ''} ${k === 'add' ? 'plus' : ''}">${k === 'add' ? `<span>${ic}</span>` : ic}${l}</a>`).join('')}</div>`;
  // "ir para" genérico
  view.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => act.go(b.dataset.go)));
}

// dica ao tocar numa barra do gráfico
function setupTip() {
  const tip = document.getElementById('tip');
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-tip]');
    if (!el) { tip.style.display = 'none'; return; }
    tip.textContent = el.dataset.tip;
    tip.style.display = 'block';
    const r = el.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
    clearTimeout(setupTip._t); setupTip._t = setTimeout(() => (tip.style.display = 'none'), 3000);
  });
  document.getElementById('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') act.closeModal(); });
}

export async function start() {
  setupTip();
  await load();
  window.addEventListener('hashchange', () => { act.closeModal(); render(); scrollTo(0, 0); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && todayISO() !== S.d?.hoje) { recompute(); render(); } });
  render();
  if (S.ui.atualizado) act.toast('App atualizado: seus lançamentos foram mantidos e recategorizados');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // quando uma versão nova é instalada, recarrega uma vez para já usar o código novo
    const jaTinha = !!navigator.serviceWorker.controller;
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (jaTinha && !recarregou) { recarregou = true; location.reload(); } });
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
start();
