// Metas: economia mensal (com histórico "vale a partir de"), limites por categoria e objetivos.
import { ym, ymAdd, ymIndex, round2 } from './format.js';

// metaHist: [{de:'AAAA-MM', valor}] ordenado. Antes do primeiro "de", vale o primeiro valor.
export function metaFor(metaHist, mes) {
  if (!metaHist?.length) return 0;
  let v = metaHist[0].valor;
  for (const h of metaHist) if (h.de <= mes) v = h.valor;
  return v;
}

export function setMeta(metaHist, de, valor) {
  const lst = (metaHist || []).filter((h) => h.de !== de);
  lst.push({ de, valor: round2(valor) });
  return lst.sort((a, b) => (a.de < b.de ? -1 : 1));
}

// Limites por categoria: situação do mês
export function statusLimite(gasto, limite) {
  if (!limite || limite <= 0) return { nivel: 'nenhum', pct: 0 };
  const pct = gasto / limite;
  return { nivel: pct >= 1 ? 'estourou' : pct >= 0.8 ? 'alerta' : 'ok', pct };
}

// Objetivo com valor-alvo e prazo (AAAA-MM): quanto guardar por mês
export function objetivoNecessario(obj, hoje) {
  const restante = Math.max(obj.alvo - (obj.guardado || 0), 0);
  const meses = Math.max(ymIndex(obj.prazo) - ymIndex(ym(hoje)), 1);
  return { restante: round2(restante), meses, porMes: round2(restante / meses), pct: obj.alvo > 0 ? Math.min((obj.guardado || 0) / obj.alvo, 1) : 0 };
}
