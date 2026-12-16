// Conciliação: um gasto registrado à mão ou pela Wallet reaparece depois na fatura/extrato (CSV).
// Ao importar, juntamos os dois: fica o registro do banco, com a categoria escolhida pelo usuário.
import { norm, daysBetween } from './format.js';

const STOP = new Set(['LTDA', 'S.A', 'SA', 'COMERCIO', 'BRASIL', 'DE', 'DA', 'DO', 'E', 'PAGAMENTOS', 'SAO', 'PAULO', 'BRA', 'BR']);
const tokens = (s) => new Set(norm(s).split(/[^A-Z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w)));

export function nameSimilar(a, b) {
  const A = tokens(a), B = tokens(b);
  for (const w of A) {
    if (B.has(w)) return true;
    for (const v of B) if ((w.length >= 4 && v.startsWith(w.slice(0, 4))) || (v.length >= 4 && w.startsWith(v.slice(0, 4)))) return true;
  }
  return false;
}

// bank: lançamentos novos vindos de CSV; pendentes: manual/wallet ainda não conciliados.
// Retorna [{bank, pendente}] (cada pendente só casa uma vez).
export function reconcile(bank, pendentes, { maxDias = 3, exigeNome = false } = {}) {
  const usados = new Set();
  const pares = [];
  for (const b of bank) {
    if (b.valor >= 0 || b.tipoAuto === 'Pagamento de fatura' || b.tipoAuto === 'Investimento') continue;
    const cands = pendentes
      .filter((p) => !usados.has(p.id) && Math.abs(p.valor - b.valor) < 0.015 && Math.abs(daysBetween(p.date, b.date)) <= maxDias)
      .map((p) => ({
        p,
        score: (nameSimilar(p.descricao + ' ' + p.nome, b.descricao + ' ' + b.nome) ? 0 : 10) +
          (p.cartao && b.cartao && p.cartao.slice(-4) === b.cartao.slice(-4) ? -1 : 0) +
          Math.abs(daysBetween(p.date, b.date)),
      }))
      .sort((x, y) => x.score - y.score);
    const melhor = cands.filter((c) => !exigeNome || c.score < 10);
    if (!melhor.length) continue;
    cands.splice(0, cands.length, ...melhor);
    usados.add(cands[0].p.id);
    pares.push({ bank: b, pendente: cands[0].p });
  }
  return pares;
}
