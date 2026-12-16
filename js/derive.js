// Calcula tudo o que as telas mostram a partir do estado (lançamentos, metas, ajustes). Função pura.
import { CONFIG } from './config-default.js';
import * as A from './analytics.js';
import { metaFor } from './goals.js';
import { ym } from './format.js';

export const mapaBaldes = (S) => ({ ...CONFIG.baldes, ...(S.baldesAj || {}) });
export const alvosDe = (S) => ({ ...CONFIG.alvos, ...(S.alvos || {}) });

export function derive(S, hoje) {
  if (!S.trans.length) return { vazio: true, hoje, mesCorrente: ym(hoje) };
  const cob = A.cobertura(S.trans);
  const mesBase = A.mesBasePadrao(S.trans, cob);
  const parcelas = A.extrairParcelas(S.trans);
  const recorr = A.detectarRecorrentes(S.trans, CONFIG, S.recAj);
  const renda = A.rendaReferencia(S.trans, S.settings, mesBase);
  const fixos = A.totalFixos(recorr);
  const comp = A.comprometimento(parcelas, fixos, renda, hoje, CONFIG.mesesProjecao);
  const persp = A.perspectiva(S.trans, { metaHist: S.metaHist, hoje, cfg: CONFIG, recorr, parcelas, renda, mesBase, cob });
  const meta = metaFor(S.metaHist, ym(hoje));
  const meses = A.listaMeses(S.trans);
  const d = {
    vazio: false, hoje, mesCorrente: ym(hoje), cob, mesBase, meses, completos: A.mesesCompletos(S.trans, cob),
    resumo: A.resumoMensal(S.trans), parcelas, recorr, renda, fixos, comp, persp, meta,
    guardada: A.mediaGuardada(S.trans, 3),
    insights: A.gerarInsights(S.trans, { parcelas, recorr, mesBase, renda, meta, cfg: CONFIG, cob }),
    mapa: mapaBaldes(S), alvos: alvosDe(S),
    assinaturas: A.assinaturas(recorr, S.assAj || {}),
    mesRevisar: A.mesParaRevisar(hoje, meses),
  };
  d.agenda = A.agendaFixos(recorr, S.trans, ym(hoje), hoje);
  d.reserva = A.reservaEmergencia(S.trans, mesBase, d.mapa, 6);
  // a revisão usa o estado já calculado
  d.revisaoDe = (mes) => A.revisaoMensal({ ...S, d }, mes, hoje);
  d.revisao = d.mesRevisar && !(S.revisoes || {})[d.mesRevisar] ? d.revisaoDe(d.mesRevisar) : null;
  return d;
}
