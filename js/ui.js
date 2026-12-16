// Pequenos helpers de interface compartilhados pelas páginas.
import { esc, brl } from './format.js';

const svg = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  home: svg('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 26),
  target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  trend: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', 20),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', 20),
  check: svg('<path d="M5 12l5 5L20 7"/>', 14),
  alert: svg('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', 14),
};

export const top = (titulo, sub = '', acts = true) => `<div class="top"><div><h1>${esc(titulo)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
  ${acts ? `<div class="acts"><button class="icon" data-go="lancamentos" aria-label="Lançamentos">${ICON.list}</button><button class="icon" data-go="ajustes" aria-label="Ajustes">${ICON.gear}</button></div>` : ''}</div>`;

export const options = (lista, valor, vazio = null) =>
  (vazio !== null ? `<option value="">${esc(vazio)}</option>` : '') +
  lista.map((o) => {
    const [v, l] = Array.isArray(o) ? o : [o, o];
    return `<option value="${esc(v)}" ${String(v) === String(valor) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('');

// valor com cor: gasto neutro, receita verde
export const valorHtml = (v) => `<span class="${v > 0 ? 'pos' : ''}">${v > 0 ? '+' : ''}${esc(brl(v))}</span>`;

export const chip = (txt, tipo = '') => `<span class="chip ${tipo}">${esc(txt)}</span>`;
export const iniciais = (s) => esc((String(s).match(/\p{L}/u) || ['?'])[0].toUpperCase());

// converte texto digitado ("1.234,56" ou "12.5") em número
export function lerNumero(s) {
  s = String(s ?? '').trim().replace(/[R$\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return parseFloat(s);
}

export const FORA_DOS_TOTAIS = new Set(['Transferência interna', 'Investimento', 'Pagamento de fatura']);

import { CONFIG } from './config-default.js';
// todas as categorias conhecidas (padrão + as que já aparecem nos dados), em ordem alfabética
export function categorias(S) {
  const base = ['Salário', 'Outras receitas', 'Pix recebido de pessoas', 'Serviços', 'Casa & Decoração', 'Moradia', 'Investimentos',
    'Transferência entre contas', 'Pagamento de fatura', 'Tarifas & Serviços financeiros', 'Outros (revisar)'];
  const set = new Set([...CONFIG.categoriasFixas, ...CONFIG.categoriasVariaveis, ...base, ...S.trans.map((t) => t.cat)]);
  return [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
