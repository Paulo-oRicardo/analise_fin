// Análises financeiras: portes de financas.py (parcelas, recorrentes, comprometimento, insights)
// e a nova perspectiva mensal com meta de economia. Funções puras: recebem dados, devolvem números.
import { norm, round2, brl, ym, ymAdd, ymIndex, daysInMonth, pad } from './format.js';
import { metaFor } from './goals.js';

export const isManual = (t) => t.origem === 'Manual' || t.origem === 'Wallet';
const sum = (a) => a.reduce((s, x) => s + x, 0);
const uniq = (a) => [...new Set(a)];

export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const listaMeses = (trans) => uniq(trans.map((t) => t.mesRef)).sort();

// período coberto por cada fonte de CSV (contas e cartões)
export function cobertura(trans) {
  const cob = {};
  for (const t of trans) {
    if (isManual(t)) continue;
    const c = (cob[t.origem] ||= { ini: t.date, fim: t.date, n: 0 });
    if (t.date < c.ini) c.ini = t.date;
    if (t.date > c.fim) c.fim = t.date;
    c.n++;
  }
  return cob;
}

// Meses em que TODAS as fontes cobrem o mês inteiro
export function mesesCompletos(trans, cob = cobertura(trans)) {
  const v = Object.values(cob);
  if (!v.length) return new Set();
  const ini = v.map((c) => c.ini).sort().pop();
  const fim = v.map((c) => c.fim).sort()[0];
  const out = new Set();
  for (const m of listaMeses(trans)) {
    const a = m + '-01', b = `${m}-${pad(daysInMonth(m))}`;
    if (a >= ini.slice(0, 7) + '-01' && b <= addDays(fim, 3)) out.add(m);
  }
  return out;
}

// último mês completo nas CONTAS (mesma regra do financas.py)
export function mesBasePadrao(trans, cob = cobertura(trans)) {
  const meses = listaMeses(trans);
  const contas = Object.entries(cob).filter(([o]) => o.includes('Conta')).map(([, c]) => c);
  if (!contas.length) return meses[meses.length - 1];
  const fim = contas.map((c) => c.fim).sort()[0];
  const ini = contas.map((c) => c.ini).sort().pop();
  const ok = meses.filter((m) => m + '-01' >= ini.slice(0, 7) + '-01' && `${m}-${pad(daysInMonth(m))}` <= addDays(fim, 3));
  return ok[ok.length - 1] || meses[meses.length - 1];
}

// ---------- resumo mensal
export function resumoMensal(trans) {
  const out = {};
  for (const m of listaMeses(trans)) out[m] = { mes: m, rec: 0, desp: 0, invest: 0, salario: 0, nDesp: 0 };
  for (const t of trans) {
    const r = out[t.mesRef];
    if (t.tipo === 'Receita') r.rec += t.valor;
    else if (t.tipo === 'Despesa') { r.desp -= t.valor; r.nDesp++; }
    else if (t.tipo === 'Investimento') r.invest -= t.valor;
    if (t.cat === 'Salário') r.salario += t.valor;
  }
  for (const r of Object.values(out)) {
    r.rec = round2(r.rec); r.desp = round2(r.desp); r.invest = round2(r.invest); r.salario = round2(r.salario);
    r.saldo = round2(r.rec - r.desp);
    r.taxa = r.rec > 0 ? r.saldo / r.rec : 0;
  }
  return out;
}

export function despesasPorCategoria(trans, mes = null) {
  const m = {};
  for (const t of trans) {
    if (t.tipo !== 'Despesa' || (mes && t.mesRef !== mes)) continue;
    m[t.cat] = (m[t.cat] || 0) - t.valor;
  }
  return Object.entries(m).map(([cat, v]) => ({ cat, valor: round2(v) })).sort((a, b) => b.valor - a.valor);
}

export function maioresGastos(trans, mes, n = 10) {
  return trans.filter((t) => t.tipo === 'Despesa' && t.mesRef === mes).sort((a, b) => a.valor - b.valor).slice(0, n);
}

// ---------- parcelas
export function extrairParcelas(trans) {
  const grupos = new Map();
  for (const t of trans) {
    if (!t.parcela || t.tipo !== 'Despesa') continue;
    const [k, n] = t.parcela.split('/').map(Number);
    const base = t.descricao.replace(/\s*-\s*Parcela.*$/i, '');
    const chave = [t.origem, norm(base), t.valor, n, t.origem === 'C6 Cartão' ? t.date : ''].join('|');
    const g = grupos.get(chave);
    if (!g || k > g.k) grupos.set(chave, { desc: base, origem: t.origem, cat: t.cat, date: t.date, valor: -t.valor, k, n, mesFatura: t.mesFatura || ym(t.date) });
  }
  const lst = [...grupos.values()].map((p) => ({
    ...p,
    restantes: p.n - p.k,
    valorRestante: round2((p.n - p.k) * p.valor),
    total: round2(p.n * p.valor),
    ultima: ymAdd(p.mesFatura, p.n - p.k),
    ativa: p.k < p.n,
  }));
  lst.sort((a, b) => (a.ativa === b.ativa ? 0 : a.ativa ? -1 : 1) || (a.ultima < b.ultima ? -1 : a.ultima > b.ultima ? 1 : 0) || b.valor - a.valor);
  return lst;
}

// ---------- recorrentes / fixos
export function detectarRecorrentes(trans, cfg, aj = {}) {
  const fixas = new Set(cfg.categoriasFixas), variaveis = new Set(cfg.categoriasVariaveis);
  const g = new Map();
  for (const t of trans) {
    if (t.tipo !== 'Despesa' || t.parcela) continue;
    if (!g.has(t.nome)) g.set(t.nome, []);
    g.get(t.nome).push(t);
  }
  const out = [];
  for (const [nome, lst] of g) {
    const meses = uniq(lst.map((t) => t.mesRef)).sort();
    const cats = new Map();
    for (const t of lst) cats.set(t.cat, (cats.get(t.cat) || 0) - t.valor);
    let cat = null, best = -Infinity;
    for (const [c, v] of cats) if (v > best) { best = v; cat = c; }
    const vals = lst.map((t) => -t.valor);
    const media = sum(vals) / vals.length;
    const sd = vals.length > 1 ? Math.sqrt(sum(vals.map((v) => (v - media) ** 2)) / vals.length) : 0;
    const cv = media > 0 && vals.length > 1 ? sd / media : 0;
    if (!(meses.length >= 2 || fixas.has(cat))) continue;
    const auto = fixas.has(cat) || (meses.length >= 2 && cv < 0.2 && !variaveis.has(cat)) ? 'S' : 'N';
    const a = aj[nome] || {};
    const fixo = a.fixo || auto;
    const mensal = sum(vals) / meses.length;
    const contagem = Math.max(...meses.map((m) => lst.filter((t) => t.mesRef === m).length));
    const dias = lst.map((t) => +t.date.slice(8)).sort((x, y) => x - y);
    const diaTipico = dias[Math.floor((dias.length - 1) / 2)];
    out.push({
      diaTipico, nome, cat, meses: meses.length, ocorr: lst.length, mensal: round2(mensal), fixo, autoFixo: auto,
      ajuste: a.valor ?? null, considerado: fixo === 'S' ? round2(a.valor ?? mensal) : 0, multi: contagem,
      parecidos: Math.max(...vals) > 0 ? Math.min(...vals) / Math.max(...vals) > 0.8 : false,
    });
  }
  out.sort((a, b) => (a.fixo !== 'S') - (b.fixo !== 'S') || b.mensal - a.mensal);
  return out;
}

export const totalFixos = (recorr) => round2(sum(recorr.filter((r) => r.fixo === 'S').map((r) => r.considerado)));

// ---------- renda e comprometimento
// A renda de referência é sempre informada pelo usuário (depósitos de salário podem incluir 13º, retroativos etc.)
export function rendaReferencia(trans, settings) {
  return typeof settings?.rendaRef === 'number' && settings.rendaRef > 0 ? settings.rendaRef : 0;
}

export function comprometimento(parcelas, fixos, renda, hoje, n = 12) {
  const mx = [ym(hoje), ...parcelas.map((p) => p.mesFatura)].sort().pop();
  const inicio = ymAdd(mx, 1);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const mes = ymAdd(inicio, i);
    const mi = ymIndex(mes);
    const par = sum(parcelas.filter((p) => mi > ymIndex(p.mesFatura) && mi <= ymIndex(p.mesFatura) + p.restantes).map((p) => p.valor));
    const total = par + fixos;
    rows.push({ mes, parcelas: round2(par), fixos, total: round2(total), renda, livre: round2(renda - total), pct: renda > 0 ? total / renda : 0 });
  }
  return rows;
}

// ---------- perspectiva mensal e meta de economia
export function perspectiva(trans, ctx) {
  const { metaHist, hoje, cfg, recorr, parcelas, renda, mesBase, cob = cobertura(trans) } = ctx;
  const fixas = new Set(cfg.categoriasFixas);
  const resumo = resumoMensal(trans);
  const completos = mesesCompletos(trans, cob);
  let aE = 0, aM = 0;
  const meses = Object.values(resumo).map((r) => {
    const meta = metaFor(metaHist, r.mes);
    const completo = completos.has(r.mes);
    if (completo) { aE += r.saldo; aM += meta; }
    return {
      mes: r.mes, rec: r.rec, desp: r.desp, eco: r.saldo, meta, dif: round2(r.saldo - meta), pct: meta > 0 ? r.saldo / meta : 0,
      completo, bateu: completo ? r.saldo >= meta : null, acumEco: round2(aE), acumMeta: round2(aM),
    };
  });

  const mesAnd = ym(hoje);
  const meta = metaFor(metaHist, mesAnd);
  const doMes = trans.filter((t) => t.mesRef === mesAnd);
  const catsVar = uniq(trans.filter((t) => t.tipo === 'Despesa' && !t.parcela && !fixas.has(t.cat)).map((t) => t.cat));
  const recAgora = sum(doMes.filter((t) => t.tipo === 'Receita').map((t) => t.valor));
  const despAgora = -sum(doMes.filter((t) => t.tipo === 'Despesa').map((t) => t.valor));
  const nomesLanc = new Set(doMes.filter((t) => t.tipo === 'Despesa').map((t) => t.nome));
  const fixosPend = sum(recorr.filter((r) => r.fixo === 'S' && !nomesLanc.has(r.nome)).map((r) => r.considerado));
  const varAgora = -sum(doMes.filter((t) => t.tipo === 'Despesa' && !t.parcela && catsVar.includes(t.cat)).map((t) => t.valor));
  const dp = +hoje.slice(8, 10), dm = daysInMonth(mesAnd);
  const rit = dp > 0 ? varAgora / dp : 0;
  const recPrev = Math.max(recAgora, renda);
  const despPrev = despAgora + fixosPend + rit * (dm - dp);
  const ecoPrev = recPrev - despPrev;
  const pode = Math.max(recPrev - despAgora - fixosPend - meta, 0);
  const andamento = {
    mes: mesAnd, meta, temDados: doMes.length > 0, recAgora: round2(recAgora), renda, recPrev: round2(recPrev), despAgora: round2(despAgora),
    fixosPend: round2(fixosPend), varAgora: round2(varAgora), diasPassados: dp, diasMes: dm, ritmo: round2(rit),
    despPrev: round2(despPrev), ecoPrev: round2(ecoPrev), gap: round2(ecoPrev - meta), pode: round2(pode),
    porDia: dm > dp ? round2(pode / (dm - dp)) : 0, diasRestantes: dm - dp,
  };

  // orçamento sugerido por categoria variável
  const fixosTot = totalFixos(recorr);
  const parcProx = comprometimento(parcelas, fixosTot, renda, hoje, 1)[0]?.parcelas || 0;
  const disponivel = Math.max(renda - fixosTot - parcProx - meta, 0);
  const gastoCat = (cat, mes) => -sum(trans.filter((t) => t.tipo === 'Despesa' && !t.parcela && t.cat === cat && t.mesRef === mes).map((t) => t.valor));
  const hist = catsVar.map((cat) => ({ cat, hist: gastoCat(cat, mesBase), agora: gastoCat(cat, mesAnd) }));
  const histTot = sum(hist.map((h) => h.hist));
  const orcamento = hist
    .map((h) => ({ ...h, pct: histTot > 0 ? h.hist / histTot : 0, orc: histTot > 0 ? (h.hist / histTot) * disponivel : 0 }))
    .map((h) => ({ ...h, situacao: h.orc <= 0 ? '-' : h.agora > h.orc ? 'Acima' : 'Dentro' }))
    .sort((a, b) => b.hist - a.hist);
  return { meses, andamento, orcamento, disponivel: round2(disponivel), fixosTot, parcProx };
}

// média realmente guardada nos últimos N meses completos (receitas - despesas)
export function mediaGuardada(trans, n = 3) {
  const comp = [...mesesCompletos(trans)].sort().slice(-n);
  if (!comp.length) return { media: 0, meses: [] };
  const r = resumoMensal(trans);
  return { media: round2(sum(comp.map((m) => r[m].saldo)) / comp.length), meses: comp };
}

// ---------- insights em texto
export function gerarInsights(trans, ctx) {
  const { parcelas, recorr, mesBase, renda, meta, cfg, cob = cobertura(trans) } = ctx;
  const fixas = new Set(cfg.categoriasFixas);
  const ins = [];
  const resumo = resumoMensal(trans);
  const base = resumo[mesBase];
  if (!base) return ins;
  const { rec, desp } = base;
  ins.push(['Resumo de ' + mesBase, `Entraram ${brl(rec)} e saíram ${brl(desp)} em despesas: sobra de ${brl(rec - desp)} (${rec ? Math.round((100 * (rec - desp)) / rec) : 0}% da receita).`]);
  if (meta) {
    const eco = rec - desp;
    if (eco >= meta) ins.push(['Meta de economia', `Meta de ${brl(meta)}/mês: em ${mesBase} você guardou ${brl(eco)}, ou seja, ${brl(eco - meta)} acima da meta.`]);
    else {
      const v = {};
      for (const t of trans) if (t.mesRef === mesBase && t.tipo === 'Despesa' && !t.parcela && !fixas.has(t.cat)) v[t.cat] = (v[t.cat] || 0) - t.valor;
      const vt = sum(Object.values(v));
      const cortes = Object.entries(v).sort((a, b) => b[1] - a[1]).slice(0, 3);
      ins.push(['Meta de economia', `Meta de ${brl(meta)}/mês: em ${mesBase} faltaram ${brl(meta - eco)}. Para chegar lá, corte cerca de ${vt ? Math.round((100 * (meta - eco)) / vt) : 0}% dos gastos variáveis, por exemplo em ${cortes.map(([c, x]) => `${c} (${brl(x)})`).join(', ')}.`]);
    }
  }
  const cats = despesasPorCategoria(trans, mesBase);
  if (cats.length && desp) ins.push(['Onde mais se gasta', cats.slice(0, 3).map((c) => `${c.cat}: ${brl(c.valor)} (${Math.round((100 * c.valor) / desp)}%)`).join('; ') + '.']);
  const mg = maioresGastos(trans, mesBase, 3);
  if (mg.length) ins.push(['Maiores gastos do mês', mg.map((t) => `${t.nome} (${brl(-t.valor)}) em ${t.date.slice(8)}/${t.date.slice(5, 7)}`).join('; ') + '.']);
  const comida = sum(cats.filter((c) => c.cat === 'Alimentação - Delivery' || c.cat === 'Alimentação - Restaurantes').map((c) => c.valor));
  if (comida) ins.push(['Comer fora + delivery', `${brl(comida)} no mês (≈ ${brl(comida / 4.3)} por semana), ${desp ? Math.round((100 * comida) / desp) : 0}% do total de despesas.`]);
  const apps = trans.filter((t) => t.mesRef === mesBase && t.tipo === 'Despesa' && ['Uber', '99 (corrida)'].includes(t.nome));
  if (apps.length) ins.push(['Corridas por app', `${apps.length} corridas de Uber/99 somando ${brl(-sum(apps.map((t) => t.valor)))} (média de ${brl(-sum(apps.map((t) => t.valor)) / apps.length)} por corrida).`]);
  const ass = recorr.filter((x) => x.cat === 'Assinaturas & Digitais' && x.fixo === 'S');
  if (ass.length) ins.push(['Assinaturas', `${brl(sum(ass.map((x) => x.mensal)))} por mês em ${ass.length} serviços: ${ass.map((x) => x.nome).join(', ')}.`]);
  const ativas = parcelas.filter((p) => p.ativa);
  if (ativas.length) {
    const ult = ativas.map((p) => p.ultima).sort().pop();
    ins.push(['Parcelas em aberto', `${ativas.length} compras parceladas ainda somam ${brl(sum(ativas.map((p) => p.valorRestante)))} a pagar; a última parcela vence em ${ult.slice(5)}/${ult.slice(0, 4)}. Mensalidade atual de parcelas: ${brl(sum(ativas.map((p) => p.valor)))}.`]);
  }
  for (const p of parcelas.filter((x) => !x.ativa))
    ins.push(['Parcela encerrada', `${p.desc} (${p.n}× de ${brl(p.valor)}) terminou na fatura de ${p.mesFatura.slice(5)}/${p.mesFatura.slice(0, 4)}: libera esse valor nos próximos meses.`]);
  const fixos = totalFixos(recorr), parcMes = sum(ativas.map((p) => p.valor));
  if (renda) ins.push(['Dinheiro comprometido', `Fixos (${brl(fixos)}) + parcelas (${brl(parcMes)}) = ${brl(fixos + parcMes)} por mês, ${Math.round((100 * (fixos + parcMes)) / renda)}% da renda de referência (${brl(renda)}).`]);
  for (const x of recorr) if (x.fixo === 'S' && x.multi > 1 && x.parecidos)
    ins.push(['Verificar', `${x.nome} teve ${x.multi} pagamentos no mesmo mês: confira se é parcela atrasada/adiantada; a média mensal pode estar inflada (ajuste em Fixos).`]);
  const rev = trans.filter((t) => t.cat.includes('(revisar)'));
  if (rev.length) ins.push(['Para revisar', `${rev.length} lançamentos sem categoria clara (${brl(-sum(rev.map((t) => t.valor)))}). Toque no lançamento para categorizar; o app aprende a regra.`]);
  return ins;
}

// ---------- visão de um mês inteiro (Início) e receitas (Análises)
const contaDe = (origem) => String(origem || '').replace(/ (Conta|Cartão)$/, '');

// Totais do mês + o que sobrou do mês anterior (só sobra positiva passa adiante)
export function resumoMes(trans, mes, resumo = resumoMensal(trans)) {
  const cur = resumo[mes] || { mes, rec: 0, desp: 0, invest: 0, salario: 0, nDesp: 0, saldo: 0, taxa: 0 };
  const mesAnterior = ymAdd(mes, -1);
  const prev = resumo[mesAnterior];
  const sobraAnterior = prev ? round2(Math.max(prev.saldo, 0)) : 0;
  const internas = trans.filter((t) => t.mesRef === mes && t.tipo === 'Transferência interna');
  return {
    ...cur, mesAnterior, sobraAnterior, disponivel: round2(cur.saldo + sobraAnterior),
    movidoEntreContas: round2(-sum(internas.filter((t) => t.valor < 0).map((t) => t.valor))),
  };
}

// Fontes de receita do mês: quanto veio de cada origem, em que dia e em qual conta caiu
export function fontesReceita(trans, mes) {
  const g = new Map();
  for (const t of trans) {
    if (t.tipo !== 'Receita' || t.mesRef !== mes) continue;
    const x = g.get(t.nome) || { nome: t.nome, cat: t.cat, total: 0, itens: [] };
    x.total += t.valor;
    x.itens.push({ date: t.date, valor: t.valor, conta: contaDe(t.origem) });
    g.set(t.nome, x);
  }
  return [...g.values()]
    .map((x) => ({ ...x, total: round2(x.total), itens: x.itens.sort((a, b) => (a.date < b.date ? -1 : 1)) }))
    .sort((a, b) => b.total - a.total);
}

export function receitasPorDia(trans, mes) {
  return trans
    .filter((t) => t.tipo === 'Receita' && t.mesRef === mes)
    .map((t) => ({ date: t.date, nome: t.nome, cat: t.cat, conta: contaDe(t.origem), valor: t.valor }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.valor - a.valor));
}

// Dinheiro que só mudou de uma conta sua para outra: não é receita nem gasto
export function entreContas(trans, mes) {
  return trans
    .filter((t) => t.tipo === 'Transferência interna' && t.mesRef === mes)
    .map((t) => ({ date: t.date, rota: t.nome, conta: contaDe(t.origem), valor: t.valor }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

// ---------- formas de pagamento (crédito x débito x Pix…)
// Ordem fixa = cor fixa de cada forma em todos os gráficos
export const FORMAS = [
  ['Crédito', 's1'], ['Débito', 's2'], ['Pix', 's3'], ['Boleto', 's4'], ['Débito automático', 's5'],
  ['Dinheiro', 's6'], ['Aproximação (Wallet)', 's7'], ['Outros', 's0'],
];
export const corForma = (f) => (FORMAS.find(([n]) => n === f) || FORMAS[FORMAS.length - 1])[1];

export function formaPagamento(t) {
  const m = norm(`${t.meio} ${t.descricao}`);
  if (String(t.origem).endsWith('Cartão') || m.includes('CARTAO DE CREDITO')) return 'Crédito';
  if (/CARTAO DE DEBITO|COMPRA NO DEBITO|DEBITO CARTAO/.test(m)) return 'Débito';
  if (t.origem === 'Wallet' || /WALLET|APPLE PAY/.test(m)) return 'Aproximação (Wallet)';
  if (/\bPIX\b/.test(m)) return 'Pix';
  if (m.includes('BOLETO')) return 'Boleto';
  if (m.includes('DINHEIRO')) return 'Dinheiro';
  if (/CONTA CORRENTE|DEBITO EM CONTA/.test(m)) return 'Débito automático';
  return 'Outros';
}

// Qual cartão/conta (para separar C6 final 7981, C6 final 4621, Nubank…)
function meioDetalhe(t) {
  const fim = /final (\d{4})/.exec(t.meio);
  const base = String(t.origem).replace(/ (Conta|Cartão)$/, '');
  return fim ? `${base} final ${fim[1]}` : t.origem === 'Manual' ? 'Registrado à mão' : base;
}

const topN = (map, n) => [...map].map(([nome, valor]) => ({ nome, valor: round2(valor) })).sort((a, b) => b.valor - a.valor).slice(0, n);

// Gastos do mês (ou de todo o período, mes = null) agrupados por forma de pagamento
export function porFormaPagamento(trans, mes = null) {
  const g = new Map();
  for (const t of trans) {
    if (t.tipo !== 'Despesa' || (mes && t.mesRef !== mes)) continue;
    const f = formaPagamento(t);
    const x = g.get(f) || { forma: f, cor: corForma(f), total: 0, n: 0, cats: new Map(), lojas: new Map(), meios: new Map() };
    const v = -t.valor;
    x.total += v; x.n++;
    x.cats.set(t.cat, (x.cats.get(t.cat) || 0) + v);
    x.lojas.set(t.nome, (x.lojas.get(t.nome) || 0) + v);
    x.meios.set(meioDetalhe(t), (x.meios.get(meioDetalhe(t)) || 0) + v);
    g.set(f, x);
  }
  const total = sum([...g.values()].map((x) => x.total));
  const formas = [...g.values()]
    .map((x) => ({ forma: x.forma, cor: x.cor, total: round2(x.total), n: x.n, ticket: round2(x.total / x.n), pct: total > 0 ? x.total / total : 0,
      cats: topN(x.cats, 5), lojas: topN(x.lojas, 3), meios: topN(x.meios, 4) }))
    .sort((a, b) => b.total - a.total);
  return { total: round2(total), formas };
}

// Evolução mês a mês por forma de pagamento
export function formasPorMes(trans) {
  const meses = listaMeses(trans);
  const usadas = FORMAS.map(([f]) => f).filter((f) => trans.some((t) => t.tipo === 'Despesa' && formaPagamento(t) === f));
  const val = Object.fromEntries(usadas.map((f) => [f, Object.fromEntries(meses.map((m) => [m, 0]))]));
  for (const t of trans) if (t.tipo === 'Despesa') val[formaPagamento(t)][t.mesRef] -= t.valor;
  return { meses, series: usadas.map((f) => ({ forma: f, cor: corForma(f), valores: meses.map((m) => round2(val[f][m])) })) };
}


// ---------- clareza: "de cada R$ 100", 50/30/20, calendário do mês
export function cadaCem(trans, mes, resumo = resumoMensal(trans)) {
  const r = resumo[mes] || { rec: 0, desp: 0 };
  const cats = despesasPorCategoria(trans, mes);
  const base = r.rec > 0 ? r.rec : r.desp;
  const itens = cats.map((c) => ({ cat: c.cat, valor: c.valor, por100: base > 0 ? (100 * c.valor) / base : 0 }));
  const sobra = round2(r.rec - r.desp);
  return { rec: r.rec, desp: r.desp, sobra, sobraPor100: r.rec > 0 ? (100 * sobra) / r.rec : 0, itens, temReceita: r.rec > 0 };
}

export const grupoDe = (cat, mapa) => (mapa[cat] === 'necessidades' ? 'necessidades' : 'desejos');

export function baldes(trans, mes, mapa, alvos, resumo = resumoMensal(trans)) {
  const r = resumo[mes] || { rec: 0, desp: 0, invest: 0 };
  const cats = despesasPorCategoria(trans, mes);
  const v = { necessidades: 0, desejos: 0 };
  for (const c of cats) v[grupoDe(c.cat, mapa)] += c.valor;
  const futuro = Math.max(r.rec - r.desp, 0);
  const pct = (x) => (r.rec > 0 ? x / r.rec : 0);
  const grupos = [
    { id: 'necessidades', nome: 'Necessidades', valor: round2(v.necessidades), pct: pct(v.necessidades), alvo: alvos.necessidades / 100 },
    { id: 'desejos', nome: 'Desejos', valor: round2(v.desejos), pct: pct(v.desejos), alvo: alvos.desejos / 100 },
    { id: 'futuro', nome: 'Futuro (o que sobrou)', valor: round2(futuro), pct: pct(futuro), alvo: alvos.futuro / 100 },
  ];
  const maiorNec = cats.filter((c) => grupoDe(c.cat, mapa) === 'necessidades')[0] || null;
  const nec = grupos[0];
  let diag = 'Sem receita neste mês para comparar.';
  if (r.rec > 0) {
    const partes = [`Necessidades usam ${Math.round(nec.pct * 100)}% da renda (alvo ${alvos.necessidades}%)`];
    if (maiorNec && nec.pct > nec.alvo) partes[0] += `: ${maiorNec.cat} sozinho é ${Math.round(pct(maiorNec.valor) * 100)}%`;
    partes.push(`desejos ${Math.round(grupos[1].pct * 100)}% (alvo ${alvos.desejos}%)`);
    partes.push(r.rec - r.desp >= 0 ? `sobrou ${Math.round(grupos[2].pct * 100)}% (alvo ${alvos.futuro}%)` : `faltou ${Math.round((100 * (r.desp - r.rec)) / r.rec)}% da renda`);
    diag = partes.join('; ') + '.';
  }
  return { rec: r.rec, grupos, investido: r.invest, diag, maiorNec };
}

// Gasto de cada dia do mês. "Variável" = fora das categorias fixas e sem parcela (mesma regra da previsão).
export function gastosPorDia(trans, mes, cfg, hoje = null) {
  const fixas = new Set(cfg.categoriasFixas);
  const n = daysInMonth(mes);
  const dias = Array.from({ length: n }, (_, i) => ({ dia: i + 1, date: `${mes}-${pad(i + 1)}`, total: 0, variavel: 0, itens: [] }));
  for (const t of trans) {
    if (t.tipo !== 'Despesa' || t.mesRef !== mes || t.parcela) continue;
    const d = dias[+t.date.slice(8) - 1];
    if (!d) continue;
    const v = -t.valor;
    d.total += v;
    if (!fixas.has(t.cat)) d.variavel += v;
    d.itens.push({ nome: t.nome, cat: t.cat, valor: v, fixo: fixas.has(t.cat) });
  }
  const limite = hoje && ym(hoje) === mes ? +hoje.slice(8, 10) : n;
  let semGasto = 0;
  for (const d of dias) {
    d.total = round2(d.total); d.variavel = round2(d.variavel);
    d.itens.sort((a, b) => b.valor - a.valor);
    d.passou = d.dia <= limite;
    if (d.passou && d.variavel === 0) semGasto++;
  }
  const mesPrimeiro = new Date(mes + '-01T12:00:00Z').getUTCDay();
  return { dias, diasSemGasto: semGasto, diasContados: limite, offset: (mesPrimeiro + 6) % 7, maxVar: Math.max(...dias.map((d) => d.variavel), 0) };
}

// ---------- rotina: agenda de contas fixas, assinaturas e revisão mensal
export function agendaFixos(recorr, trans, mes, hoje) {
  const lancados = new Set(trans.filter((t) => t.tipo === 'Despesa' && t.mesRef === mes).map((t) => t.nome));
  const atual = ym(hoje) === mes, passado = mes < ym(hoje), diaHoje = +hoje.slice(8, 10);
  return recorr.filter((r) => r.fixo === 'S').map((r) => {
    const pago = lancados.has(r.nome);
    const status = pago ? 'pago' : passado ? 'não lançado' : !atual ? 'a vencer' : r.diaTipico < diaHoje ? 'atrasado' : r.diaTipico === diaHoje ? 'vence hoje' : 'a vencer';
    return { nome: r.nome, cat: r.cat, dia: r.diaTipico, valor: r.considerado, status };
  }).sort((a, b) => a.dia - b.dia || b.valor - a.valor);
}

// aj: {nome: 'uso' | 'cancelar'}
export function assinaturas(recorr, aj = {}) {
  const itens = recorr.filter((r) => r.cat === 'Assinaturas & Digitais').map((r) => {
    const mensal = r.fixo === 'S' ? r.considerado : r.mensal;
    return { nome: r.nome, mensal: round2(mensal), anual: round2(mensal * 12), decisao: aj[r.nome] || '' };
  });
  const cancelar = itens.filter((i) => i.decisao === 'cancelar');
  return {
    itens, mensalTotal: round2(sum(itens.map((i) => i.mensal))), anualTotal: round2(sum(itens.map((i) => i.anual))),
    economiaAnual: round2(sum(cancelar.map((i) => i.anual))), pendentes: itens.filter((i) => !i.decisao).length,
  };
}

// Mês que o usuário deve revisar agora: o anterior, nos primeiros 10 dias do mês
export function mesParaRevisar(hoje, meses) {
  const ant = ymAdd(ym(hoje), -1);
  return +hoje.slice(8, 10) <= 10 && meses.includes(ant) ? ant : null;
}

export function revisaoMensal(S, mes, hoje) {
  const { trans, d } = S;
  const meta = metaFor(S.metaHist, mes), r = d.resumo[mes];
  const revisar = trans.filter((t) => t.mesRef === mes && t.cat.includes('(revisar)')).length;
  // categoria que mais subiu contra a média dos meses anteriores
  const ant = d.meses.filter((m) => m < mes);
  const atual = Object.fromEntries(despesasPorCategoria(trans, mes).map((c) => [c.cat, c.valor]));
  let maior = null;
  if (ant.length) {
    for (const [cat, v] of Object.entries(atual)) {
      const media = sum(ant.map((m) => despesasPorCategoria(trans, m).find((c) => c.cat === cat)?.valor || 0)) / ant.length;
      if (v - media > (maior?.dif || 0)) maior = { cat, valor: v, media: round2(media), dif: round2(v - media) };
    }
  }
  const ass = d.assinaturas;
  const passos = [
    { id: 'dados', titulo: 'Extratos e faturas completos', ok: d.completos.has(mes), rota: 'ajustes',
      detalhe: d.completos.has(mes) ? 'Os extratos e as faturas cobrem o mês inteiro.' : 'Faltam extratos ou faturas deste mês. Importe o que falta para os números ficarem certos.' },
    { id: 'revisar', titulo: 'Categorizar o que ficou sem categoria', ok: revisar === 0, rota: 'lancamentos', filtro: 'revisar',
      detalhe: revisar === 0 ? 'Nenhum lançamento pendente.' : `${revisar} ${revisar === 1 ? 'lançamento' : 'lançamentos'} em "(revisar)".` },
    { id: 'meta', titulo: 'Ver se bateu a meta de economia', ok: !!r && r.saldo >= meta, rota: 'metas', info: true,
      detalhe: r ? (r.saldo >= meta ? `Guardou ${brl(r.saldo)}: ${brl(r.saldo - meta)} acima da meta.` : `Guardou ${brl(r.saldo)}: faltaram ${brl(meta - r.saldo)} para a meta de ${brl(meta)}.`) : 'Sem dados deste mês.' },
    { id: 'subiu', titulo: 'Entender o que mais subiu', ok: true, rota: 'analises', aba: 'categorias', info: true,
      detalhe: maior ? `${maior.cat}: ${brl(maior.valor)}, ${brl(maior.dif)} acima da média dos meses anteriores (${brl(maior.media)}).` : 'Nada subiu em relação à média dos meses anteriores.' },
    { id: 'assinaturas', titulo: 'Rever as assinaturas', ok: ass.itens.length === 0 || ass.pendentes === 0, rota: 'analises', aba: 'fixos',
      detalhe: ass.itens.length === 0 ? 'Nenhuma assinatura encontrada.' : ass.pendentes === 0 ? `Todas revisadas. Cancelar economiza ${brl(ass.economiaAnual)} por ano.` : `${ass.pendentes} de ${ass.itens.length} ainda sem decisão ("ainda uso?").` },
    { id: 'limite', titulo: 'Definir um limite para o mês que começa', ok: Object.keys(S.limites).length > 0, rota: 'metas',
      detalhe: Object.keys(S.limites).length ? `${Object.keys(S.limites).length} limite(s) definido(s).` : 'Escolha 1 ou 2 categorias que mais pesam e defina um teto mensal.' },
  ];
  const feitos = passos.filter((p) => p.ok).length;
  return { mes, passos, feitos, total: passos.length, concluida: !!S.revisoes?.[mes], maior };
}

// Reserva de emergência: meses de gastos essenciais (necessidades) no mês de referência
export function reservaEmergencia(trans, mes, mapa, meses = 6) {
  const essenciais = sum(despesasPorCategoria(trans, mes).filter((c) => grupoDe(c.cat, mapa) === 'necessidades').map((c) => c.valor));
  return { essenciais: round2(essenciais), meses, alvo: round2(essenciais * meses) };
}
