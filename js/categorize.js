// Categorização por regras (primeira que casar vence), idêntica à do financas.py.
import { norm, titleCase } from './format.js';
import { CONFIG } from './config-default.js';
import { DEFAULT_RULES } from './rules-default.js';

// CSV de regras: padrao;categoria;tipo;nome  (linhas com # são comentários)
export function parseRulesCSV(text) {
  const out = [];
  for (const raw of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const l = raw.trim();
    if (!l || l.startsWith('#')) continue;
    const [padrao, cat, tipo, nome] = l.split(';').map((x) => (x ?? '').trim());
    if (!padrao || padrao.toLowerCase() === 'padrao' || !cat) continue;
    out.push({ padrao, cat, tipo: tipo || '', nome: nome || '' });
  }
  return out;
}

function compile(rule) {
  let test;
  if (rule.padrao.toLowerCase().startsWith('re:')) {
    const rx = new RegExp(rule.padrao.slice(3), 'i');
    test = (t) => rx.test(t);
  } else {
    const p = norm(rule.padrao);
    test = (t) => t.includes(p);
  }
  return { ...rule, test };
}

// Monta a lista final: aprendidas > importadas > titular/empregadores > padrão
export function buildRules(settings = {}) {
  const dyn = [];
  if (settings.titular && norm(settings.titular).length > 5)
    dyn.push({ padrao: settings.titular, cat: 'Transferência entre contas', tipo: 'Transferência interna', nome: 'Contas próprias' });
  for (const e of settings.empregadores || [])
    if (norm(e).length > 2) dyn.push({ padrao: e, cat: 'Salário', tipo: 'Receita', nome: e + ' (salário)' });
  return [...(settings.regrasAprendidas || []), ...(settings.regrasImportadas || []), ...dyn, ...DEFAULT_RULES].map(compile);
}

export function categorizeOne(r, rules, mapaBanco = CONFIG.mapaBanco) {
  const texto = norm(r.descricao);
  let cat = '', tipo = '', nome = '';
  for (const ru of rules) {
    if (ru.test(texto)) { cat = ru.cat; tipo = ru.tipo; nome = ru.nome; break; }
  }
  if (!cat && r.catBanco && r.catBanco !== '-') cat = mapaBanco[r.catBanco] || r.catBanco;
  if (!cat) cat = r.valor < 0 ? 'Outros (revisar)' : 'Outras receitas';
  if (!tipo) tipo = r.valor < 0 || String(r.origem).endsWith('Cartão') ? 'Despesa' : 'Receita';
  return { catAuto: cat, tipoAuto: tipo, nome: nome || titleCase(r.nome) };
}

// Preenche cat/tipo "efetivos" (ajuste do usuário vence o automático)
export function finalize(t) {
  t.cat = t.catAj || t.catAuto;
  t.tipo = t.tipoAj || t.tipoAuto;
  return t;
}

// Sugere categoria para algo digitado à mão (loja)
export function suggest(texto, rules, valor = -1) {
  const r = { descricao: texto, nome: texto, valor, origem: 'Manual', catBanco: '' };
  const c = categorizeOne(r, rules);
  return { cat: c.catAuto, tipo: valor > 0 ? 'Receita' : c.tipoAuto, nome: c.nome };
}
