// Investimentos: rendimento da carteira e meta de longo prazo (prazo e aporte necessário).
import { round2, ymAdd, ym, ymIndex, daysBetween, brl, norm } from './format.js';
import { objetivoNecessario } from './goals.js';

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


// ====================================================================================================
// Seção proativa: quanto investir, onde colocar cada parte e o que melhorar. Educativo e genérico:
// só tipos de produto, nunca nomes de ativos. Não é recomendação personalizada.
// ====================================================================================================
const sum = (a) => a.reduce((s, x) => s + x, 0);

// O quanto sobra por mês depois das contas: renda − fixos − parcelas − gasto médio do dia a dia
export function capacidade(trans, d, cfg) {
  const fixas = new Set(cfg.categoriasFixas);
  const meses = [...d.completos].sort().slice(-3);
  const base = meses.length ? meses : [d.mesBase];
  const variavelMes = (m) => -sum(trans.filter((t) => t.tipo === 'Despesa' && t.mesRef === m && !t.parcela && !fixas.has(t.cat)).map((t) => t.valor));
  const variavel = round2(sum(base.map(variavelMes)) / base.length);
  const parcelas = d.comp?.[0]?.parcelas || 0;
  const usaRenda = d.renda > 0;
  const livre = usaRenda ? round2(d.renda - d.fixos - parcelas - variavel) : null;
  return { renda: d.renda, fixos: d.fixos, parcelas, variavel, livre, usaRenda, mesesBase: base };
}

export function aporteSugerido(cap, meta, guardada) {
  const media = Math.max(guardada || 0, 0);
  if (cap.livre != null && cap.livre > 0) {
    if (meta <= cap.livre) return { valor: round2(meta), base: 'meta', folga: round2(cap.livre - meta), motivo: `Sua meta de ${brl(meta)} cabe: depois das contas sobram ${brl(cap.livre)}.` };
    return { valor: cap.livre, base: 'capacidade', folga: 0, motivo: `Sua meta é ${brl(meta)}, mas depois das contas sobram ${brl(cap.livre)}: é o que dá para investir sem faltar dinheiro.` };
  }
  if (cap.livre != null) return { valor: round2(media), base: 'media', folga: 0, motivo: `Pelas suas contas não sobra nada depois de fixos, parcelas e gastos do dia a dia (${brl(cap.livre)}). Sugerimos o que você realmente guardou (${brl(media)}). Veja o 50/30/20 para achar onde cortar.` };
  return { valor: round2(media), base: 'media', folga: 0, motivo: `Sem renda informada, usamos o que você realmente guardou nos últimos meses (${brl(media)}). Informe a renda em Ajustes para um valor mais preciso.` };
}

// Onde colocar o dinheiro de cada finalidade (textos genéricos por tipo de produto)
export function ondeInvestir(finalidade, meses, perfil = 'moderado') {
  if (finalidade === 'reserva')
    return { produtos: 'Liquidez diária: Tesouro Selic, ou CDB/RDB de pelo menos 100% do CDI com resgate imediato', porque: 'A reserva precisa estar disponível no mesmo dia e não pode oscilar. Prefira instituição coberta pelo FGC.' };
  if (finalidade === 'objetivo') {
    if (meses <= 12) return { produtos: 'Tesouro Selic, ou CDB/RDB/LCI/LCA com vencimento antes do prazo', porque: 'Prazo curto: segurança e previsibilidade vêm antes do rendimento.' };
    if (meses <= 36) return { produtos: 'CDB/LCI/LCA vencendo perto da data do objetivo, ou Tesouro Prefixado para travar a taxa', porque: 'Com 1 a 3 anos, vale casar o vencimento com a data em que você vai precisar do dinheiro.' };
    return { produtos: 'Tesouro IPCA+ ou CDB/LCI/LCA longos', porque: 'Prazo longo: títulos que protegem da inflação ajudam a manter o poder de compra.' };
  }
  // longo prazo: depende do perfil
  if (perfil === 'conservador') return { produtos: '100% renda fixa: Tesouro IPCA+, CDB/LCI/LCA longos', porque: 'Perfil conservador: sem oscilação de bolsa.' };
  if (perfil === 'arrojado') return { produtos: 'Cerca de 60% renda fixa (IPCA+) e 40% fundos de índice amplos (ETFs) ou FIIs', porque: 'Perfil arrojado: mais risco em troca de mais retorno esperado no longo prazo.' };
  return { produtos: 'Cerca de 80% renda fixa (IPCA+/CDB) e 20% fundos de índice amplos (ETFs) ou FIIs', porque: 'Perfil moderado: a maior parte protegida, uma fatia pequena em renda variável. Só depois de a reserva estar completa.' };
}

// Reserva de emergência: o que já está marcado como reserva contra o alvo (6× necessidades)
export function statusReserva(ativos, reserva, aporteReserva = 0) {
  const marcados = ativos.filter((a) => a.finalidade === 'reserva');
  const tem = round2(sum(marcados.map((a) => a.saldo || 0)));
  const alvo = reserva?.alvo || 0;
  const falta = round2(Math.max(alvo - tem, 0));
  const completa = alvo > 0 && falta === 0;
  const meses = completa ? 0 : aporteReserva > 0 ? Math.ceil(falta / aporteReserva) : Infinity;
  return { tem, alvo, falta, completa, meses, pct: alvo > 0 ? Math.min(tem / alvo, 1) : 0, temMarcado: marcados.length > 0, mesesCobertura: reserva?.essenciais > 0 ? tem / reserva.essenciais : 0 };
}

// Divide o aporte em potes. A soma dos potes é sempre igual ao aporte.
export function planoAportes(valor, { reserva, objetivos = [], pctReserva = 70, perfil = 'moderado', hoje }) {
  const cents = (x) => Math.round(x * 100);
  let total = cents(valor);
  const potes = [];
  const reservaV = reserva && !reserva.completa && reserva.falta > 0 ? Math.min(Math.round(total * pctReserva / 100), cents(reserva.falta)) : 0;
  let resto = total - reservaV;
  if (reservaV > 0) potes.push({ id: 'reserva', nome: 'Reserva de emergência', valor: reservaV / 100, ...ondeInvestir('reserva') });
  // objetivos com prazo: proporcional ao que cada um precisa por mês, nunca além disso
  const need = objetivos.map((o) => ({ o, n: objetivoNecessario(o, hoje) })).filter((x) => x.n.restante > 0);
  const needTotal = sum(need.map((x) => cents(x.n.porMes)));
  const paraObj = Math.min(resto, needTotal);
  let usado = 0;
  need.forEach((x, i) => {
    const parte = i === need.length - 1 ? paraObj - usado : Math.floor((paraObj * cents(x.n.porMes)) / needTotal);
    usado += parte;
    if (parte > 0) potes.push({ id: 'obj-' + x.o.id, nome: x.o.nome, valor: parte / 100, necessario: x.n.porMes, ...ondeInvestir('objetivo', x.n.meses) });
  });
  resto -= paraObj;
  if (resto > 0) potes.push({ id: 'longo', nome: 'Longo prazo', valor: resto / 100, ...ondeInvestir('longo', null, perfil) });
  return { potes, total: potes.reduce((s, p) => s + cents(p.valor), 0) / 100 };
}

// "Pague-se primeiro": dia do mês em que o salário costuma cair (mediana do primeiro depósito de cada mês)
export function diaDoSalario(trans) {
  const porMes = new Map();
  for (const t of trans) {
    if (t.cat !== 'Salário' || t.valor <= 0) continue;
    const d = +t.date.slice(8);
    porMes.set(t.mesRef, Math.min(porMes.get(t.mesRef) ?? 99, d));
  }
  const dias = [...porMes.values()].sort((a, b) => a - b);
  return dias.length ? dias[Math.floor((dias.length - 1) / 2)] : null;
}

export const rendimentoReal = (aaLiquidaPct, ipcaPct) => ((1 + aaLiquidaPct / 100) / (1 + ipcaPct / 100) - 1) * 100;

// Pontos de atenção na carteira
export function alertasCarteira(ativos, cdi, irPct, hoje) {
  const al = [];
  for (const a of ativos) {
    if (['CDB', 'RDB'].includes(a.tipo) && taxaAnual(a, cdi) < cdi * 0.99)
      al.push({ nivel: 'warn', titulo: `${a.nome} rende menos que o CDI`, texto: `Rende ${taxaAnual(a, cdi).toFixed(1).replace('.', ',')}% ao ano contra ${cdi.toFixed(1).replace('.', ',')}% do CDI. Procure pelo menos 100% do CDI, ou resgate e aplique em outro produto de mesma liquidez.` });
    if (a.tipo === 'Poupança') {
      const poup = 6.17; // 0,5% ao mês (≈ 6,17% a.a.) + TR, quando a Selic está acima de 8,5%
      if (cdi * (1 - irPct / 100) > poup)
        al.push({ nivel: 'warn', titulo: `${a.nome}: poupança rende menos`, texto: `Com a taxa atual, a poupança rende cerca de ${poup.toFixed(1).replace('.', ',')}% ao ano mais a TR, abaixo de 100% do CDI líquido (${(cdi * (1 - irPct / 100)).toFixed(1).replace('.', ',')}%). Tesouro Selic ou CDB de liquidez diária costumam render mais com o mesmo resgate.` });
    }
    const ult = a.hist?.length ? a.hist[a.hist.length - 1].data : null;
    if (ult && daysBetween(hoje, ult) > 60)
      al.push({ nivel: 'info', titulo: `Atualize o saldo de ${a.nome}`, texto: `O último saldo é de ${Math.floor(daysBetween(hoje, ult) / 30)} meses atrás: o rendimento calculado pode estar desatualizado.` });
  }
  const porInst = new Map();
  for (const a of ativos) if (a.inst) porInst.set(norm(a.inst), { nome: a.inst, saldo: (porInst.get(norm(a.inst))?.saldo || 0) + (a.saldo || 0) });
  for (const x of porInst.values())
    if (x.saldo > 250000) al.push({ nivel: 'warn', titulo: `Mais de R$ 250 mil em ${x.nome}`, texto: 'O FGC cobre até R$ 250 mil por CPF em cada instituição. Acima disso, divida entre instituições.' });
  if (ativos.length && !ativos.some((a) => a.finalidade === 'reserva'))
    al.push({ nivel: 'info', titulo: 'Marque qual ativo é sua reserva de emergência', texto: 'Toque num ativo e escolha a finalidade "Reserva de emergência" para o app acompanhar quanto falta.' });
  return al;
}
