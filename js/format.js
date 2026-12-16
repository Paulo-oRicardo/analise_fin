// Formatação e utilidades de texto/data. Datas sempre como string ISO 'AAAA-MM-DD' (sem fuso).
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const BRL0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const brl = (v) => BRL.format(round2(v) + 0);
export const brl0 = (v) => BRL0.format(Math.round(v) + 0);
export const pct = (v, d = 0) => (v * 100).toFixed(d).replace('.', ',') + '%';

export function norm(s) {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

// '1.234,56' | '- 993,96' | '-59.98' -> número
export function numBR(s) {
  s = String(s ?? '').trim().replace(/\s+/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const v = parseFloat(s.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(v) ? v : 0;
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function titleCase(s) {
  return String(s || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/(^|[^\p{L}])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
}

// ---------- datas
export const pad = (n) => String(n).padStart(2, '0');
export const dmyToISO = (s) => {
  const [d, m, y] = s.trim().split('/');
  return `${y}-${pad(+m)}-${pad(+d)}`;
};
export const ym = (iso) => iso.slice(0, 7);
export const ymIndex = (k) => {
  const [y, m] = k.split('-').map(Number);
  return y * 12 + m - 1;
};
export const ymAdd = (k, n) => {
  const t = ymIndex(k) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
};
export const daysInMonth = (k) => {
  const [y, m] = k.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const daysBetween = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86400000);
export const fmtDM = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const fmtDMY = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const ymLabel = (k) => `${MESES[+k.slice(5, 7) - 1]}/${k.slice(2, 4)}`;
export const ymLabelLong = (k) => `${MESES_L[+k.slice(5, 7) - 1]} de ${k.slice(0, 4)}`;
export function weekStart(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  const wd = (d.getUTCDay() + 6) % 7; // segunda = 0
  d.setUTCDate(d.getUTCDate() - wd);
  return d.toISOString().slice(0, 10);
}

// hash de 53 bits (cyrb53) -> hex curto e determinístico
export function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
export const uid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
