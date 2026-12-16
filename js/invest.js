// Investimentos: rendimento da carteira e meta de longo prazo (prazo e aporte necessário).
import { round2, ymAdd, ym } from './format.js';

// Movimentações de investimento detectadas nos extratos (aplicação = saiu da conta)
export function movimentos(trans) {
  const m = new Map();
  for (const t of trans) {
    if (t.tipo !== 'Investimento') continue;
    const x = m.get(t.nome) || { nome: t.nome, aportes: 0, resgates: 0 };
    if (t.valor < 0) x.aportes -= t.valor; else x.resgates += t.valor;
    m.set(t.nome, x);
  }
  return [...m.values()].map((x) => ({ ...x, aportes: round2(x.aportes), resgates: round2(x.resgates), liquido: round2(x.aportes - x.resgates) }));
}

export const taxaAnual = (a, cdi) => (a.taxaTipo === 'cdi' ? (cdi * (a.taxa || 0)) / 100 : a.taxa || 0);

// Rendimento = saldo atual − (aportado antes do período + aportes líquidos vinculados)
export function rendimento(a, movs) {
  const mv = movs.find((x) => x.nome === a.vinculo);
  const aportado = (a.aportadoAntes || 0) + (mv ? mv.liquido : 0);
  const rend = (a.saldo || 0) - aportado;
  return { aportado: round2(aportado), rend: round2(rend), pct: aportado > 0 ? rend / aportado : 0 };
}

export function carteira(ativos, movs, cdi, irPct) {
  const linhas = ativos.map((a) => ({ a, ...rendimento(a, movs), taxa: taxaAnual(a, cdi) }));
  const saldo = linhas.reduce((s, l) => s + (l.a.saldo || 0), 0);
  const aportado = linhas.reduce((s, l) => s + l.aportado, 0);
  const taxaBruta = saldo > 0 ? linhas.reduce((s, l) => s + l.taxa * (l.a.saldo || 0), 0) / saldo : cdi;
  return {
    linhas, saldo: round2(saldo), aportado: round2(aportado), rend: round2(saldo - aportado),
    taxaBruta, taxaLiquida: taxaBruta * (1 - irPct / 100),
  };
}

export const taxaMensal = (aa) => Math.pow(1 + aa / 100, 1 / 12) - 1;

// Meses para chegar em VF começando com VP, aporte A (fim de cada mês) e taxa mensal i
// n = ln((VF·i + A) / (VP·i + A)) / ln(1 + i)
export function prazoMeses(VF, VP, A, i) {
  if (VP >= VF) return 0;
  if (i === 0) return A > 0 ? (VF - VP) / A : Infinity;
  const num = VF * i + A, den = VP * i + A;
  if (den <= 0 || num <= 0) return Infinity;
  const n = Math.log(num / den) / Math.log(1 + i);
  return n > 0 && Number.isFinite(n) ? n : Infinity;
}

// Aporte mensal necessário para chegar em VF em n meses: A = (VF − VP(1+i)^n)·i / ((1+i)^n − 1)
export function aporteNecessario(VF, VP, n, i) {
  if (n <= 0) return Math.max(VF - VP, 0);
  if (i === 0) return Math.max((VF - VP) / n, 0);
  const f = Math.pow(1 + i, n);
  return Math.max(((VF - VP * f) * i) / (f - 1), 0);
}

// Evolução mês a mês do patrimônio
export function projetar(VP, A, i, meses) {
  const pts = [VP];
  for (let m = 1; m <= meses; m++) pts.push(pts[m - 1] * (1 + i) + A);
  return pts;
}

export function cenario(VF, VP, A, aaLiquida, hoje) {
  const i = taxaMensal(aaLiquida);
  const n = prazoMeses(VF, VP, A, i);
  return { aporte: A, meses: n, alcanca: Number.isFinite(n), data: Number.isFinite(n) ? ymAdd(ym(hoje), Math.ceil(n)) : null };
}
