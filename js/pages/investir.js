import { brl, brl0, esc, pct, ym, ymAdd, ymIndex, ymLabelLong, fmtDMY, todayISO } from '../format.js';
import { top, options, lerNumero, chip, ICON } from '../ui.js';
import { linha, barraProgresso } from '../charts.js';
import { metaFor } from '../goals.js';
import { CONFIG } from '../config-default.js';
import {
  movimentos, carteira, taxaMensal, cenario, aporteNecessario, projetar,
  capacidade, aporteSugerido, planoAportes, statusReserva, alertasCarteira, diaDoSalario, rendimentoReal,
} from '../invest.js';

const TIPOS = ['CDB', 'RDB', 'Tesouro Direto', 'LCI/LCA', 'Fundo', 'Ações / FIIs', 'Poupança', 'Outro'];
const PERFIS = [['conservador', 'Conservador'], ['moderado', 'Moderado'], ['arrojado', 'Arrojado']];

function calc(S) {
  const inv = { cdi: CONFIG.cdiPadrao, ir: CONFIG.irPadrao, ipca: CONFIG.ipcaPadrao, perfil: CONFIG.perfilPadrao, pctReserva: CONFIG.pctReservaPadrao, ativos: [], ...S.invest };
  const hoje = S.d.hoje, movs = movimentos(S.trans);
  const cart = carteira(inv.ativos, movs, inv.cdi, inv.ir);
  const aaLiq = inv.ativos.length && cart.saldo > 0 ? cart.taxaLiquida : inv.cdi * (1 - inv.ir / 100);
  const meta = metaFor(S.metaHist, ym(hoje));
  const real = Math.max(S.d.guardada?.media || 0, 0);
  const c = { inv, movs, cart, aaLiq, meta, real, VP: cart.saldo, VF: S.metaLP.alvo, hoje, vazio: !!S.d.vazio };
  if (c.vazio) return c;
  c.cap = capacidade(S.trans, S.d, CONFIG);
  c.teto = Math.max(S.d.renda - S.d.fixos - (S.d.comp[0]?.parcelas || 0), 0);
  c.ap = aporteSugerido(c.cap, meta, real);
  const r0 = statusReserva(inv.ativos, S.d.reserva);
  c.plano = planoAportes(c.ap.valor, { reserva: r0, objetivos: S.objetivos, pctReserva: inv.pctReserva, perfil: inv.perfil, hoje });
  c.reserva = statusReserva(inv.ativos, S.d.reserva, c.plano.potes.find((p) => p.id === 'reserva')?.valor || 0);
  c.longoV = c.plano.potes.find((p) => p.id === 'longo')?.valor || 0;
  c.diaSalario = diaDoSalario(S.trans);
  c.aplicadoMes = Math.max(S.d.resumo[S.d.mesCorrente]?.invest || 0, 0);
  c.alertas = alertasCarteira(inv.ativos, inv.cdi, inv.ir, hoje);
  c.real_aa = rendimentoReal(aaLiq, inv.ipca);
  return c;
}

const anosMeses = (n) => { n = Math.ceil(n); const a = Math.floor(n / 12), m = n % 12; return [a ? `${a} ${a === 1 ? 'ano' : 'anos'}` : '', m ? `${m} ${m === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean).join(' e ') || 'agora'; };

// ---------- seção proativa
function planoHtml(S, c) {
  if (c.vazio) return `<div class="card empty">Importe seus extratos em Ajustes para o app calcular quanto você pode investir por mês.</div>`;
  const { cap, ap, plano } = c;
  const conta = cap.usaRenda ? `<div class="hr"></div>
    <div class="row sub"><span>Renda mensal</span><b class="num">${brl(cap.renda)}</b></div>
    <div class="row sub"><span>− Contas fixas</span><b class="num">${brl(cap.fixos)}</b></div>
    <div class="row sub"><span>− Parcelas do próximo mês</span><b class="num">${brl(cap.parcelas)}</b></div>
    <div class="row sub"><span>− Dia a dia (média de ${cap.mesesBase.length} ${cap.mesesBase.length === 1 ? 'mês' : 'meses'})</span><b class="num">${brl(cap.variavel)}</b></div>
    <div class="row" style="font-weight:700"><span>= Sobra por mês</span><b class="num ${cap.livre < 0 ? 'neg' : 'pos'}">${brl(cap.livre)}</b></div>` : '';
  const progresso = ap.valor > 0 ? `<div class="hr"></div><div class="row"><span class="sub">Já aplicado em ${ymLabelLong(S.d.mesCorrente).split(' de ')[0]}</span><b class="num">${brl(c.aplicadoMes)} de ${brl(ap.valor)}</b></div>${barraProgresso(c.aplicadoMes / ap.valor, c.aplicadoMes >= ap.valor ? 'good' : '')}
    <div class="note">Aplicações detectadas nos extratos (CDB, RDB…). Para entrar aqui, importe o extrato depois de aplicar.</div>` : '';
  const potes = plano.potes.length ? `<h3 style="margin:14px 0 4px">Como dividir</h3>${plano.potes.map((p) => `<div class="card" style="margin:8px 0"><div class="row"><div style="font-weight:700">${esc(p.nome)}</div><b class="num">${brl(p.valor)}</b></div>
      <div style="font-size:14px;margin-top:4px">${esc(p.produtos)}</div><div class="note" style="margin-top:2px">${esc(p.porque)}</div></div>`).join('')}` : '';
  const salario = ap.valor > 0 ? `<div class="card" style="border-color:var(--accent)"><div style="font-weight:700">Pague-se primeiro</div>
    <div class="sub" style="font-size:14px">${c.diaSalario ? `No dia ${c.diaSalario}, quando o salário cair,` : 'Assim que o salário cair,'} aplique <b>${brl(ap.valor)}</b> antes de gastar com qualquer outra coisa. O que sobra é o que você tem para viver no mês.</div></div>` : '';
  return `<div class="card"><div class="sub">Você pode investir por mês</div><div class="big">${brl(ap.valor)}</div>
      <div class="sub" style="font-size:14px;margin-top:4px">${esc(ap.motivo)}</div>${conta}${progresso}</div>
    <div class="seg" id="perfil" style="margin-top:6px">${PERFIS.map(([k, l]) => `<button data-p="${k}" class="${c.inv.perfil === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="note">Perfil para o longo prazo. A reserva de emergência é sempre em liquidez diária, em qualquer perfil.</div>
    ${potes}${salario}`;
}

function reservaHtml(S, c) {
  if (c.vazio) return '';
  const r = c.reserva, rs = S.d.reserva;
  return `<h2>Reserva de emergência</h2><div class="card">
    <div class="row"><div><div class="sub">Você tem</div><div class="big">${brl0(r.tem)}</div></div><div style="text-align:right"><div class="sub">Alvo (6× gastos essenciais)</div><b class="num">${brl0(r.alvo)}</b></div></div>
    ${barraProgresso(r.pct, r.completa ? 'good' : '')}
    <div class="row sub" style="margin-top:6px"><span>${r.completa ? 'Reserva completa ✓' : `Faltam ${brl0(r.falta)}`}</span><span>${r.completa ? '' : Number.isFinite(r.meses) ? `completa em ~${r.meses} ${r.meses === 1 ? 'mês' : 'meses'}` : 'sem aporte para a reserva'}</span></div>
    <div class="note">Seus gastos essenciais são ${brl0(rs.essenciais)}/mês (necessidades do 50/30/20). Sua reserva cobre ${r.mesesCobertura.toFixed(1).replace('.', ',')} ${r.mesesCobertura === 1 ? 'mês' : 'meses'}.</div>
    ${r.temMarcado ? '' : `<button class="sec block" id="marcarReserva" style="margin-top:8px">${c.inv.ativos.length ? 'Marcar qual ativo é a reserva' : 'Cadastre um ativo e marque como reserva'}</button>`}</div>`;
}

function alertasHtml(c) {
  if (c.vazio || !c.alertas.length) return '';
  return `<h2>Pontos de atenção</h2><div class="card tight">${c.alertas.map((a) => `<div class="item" style="cursor:default;align-items:flex-start"><span class="chip ${a.nivel === 'warn' ? 'warn' : ''}">${ICON.alert}</span><div class="main"><div class="t" style="white-space:normal">${esc(a.titulo)}</div><div class="s" style="white-space:normal">${esc(a.texto)}</div></div></div>`).join('')}</div>`;
}

const ENTENDA = `<details class="card"><summary style="font-weight:700;cursor:pointer">Entenda antes de investir</summary>
  <div class="note" style="font-size:13px">
  <b>Imposto de renda (CDB, RDB, Tesouro):</b> tabela regressiva sobre o rendimento: 22,5% até 180 dias, 20% de 181 a 360 dias, 17,5% de 361 a 720 dias e 15% acima de 720 dias. O IR só é cobrado no resgate.<br><br>
  <b>FGC:</b> protege até R$ 250 mil por CPF em cada instituição (CDB, RDB, LCI, LCA). Tesouro Direto tem garantia do governo federal.<br><br>
  <b>LCI e LCA:</b> hoje são isentas de IR para pessoa física, mas as regras para novas emissões mudam a partir de 2027, e a carência varia por produto. Confira as condições com a instituição antes de aplicar.<br><br>
  <b>Liquidez:</b> a reserva de emergência precisa poder ser resgatada no mesmo dia. Um CDB que só libera no vencimento não serve de reserva.<br><br>
  <b>Inflação:</b> o que importa é o rendimento <i>real</i>, depois da inflação. Se o investimento rende menos que a inflação, você perde poder de compra.<br><br>
  <b>Aviso:</b> estas sugestões são educativas e genéricas por tipo de produto. Não são recomendação personalizada de investimento e não indicam ativos específicos.</div></details>`;

function cenarios(S, c) {
  const livre = S.ui.invLivre ?? Math.round(c.meta / 50) * 50;
  const lista = [...(c.longoV > 0 ? [['Pelo seu plano (pote de longo prazo)', c.longoV]] : []), ['Pela sua meta de economia', c.meta], ['Média real guardada (3 meses)', c.real], ['Valor livre', livre]];
  const cards = lista.map(([t, A]) => {
    const r = cenario(c.VF, c.VP, A, c.aaLiq, S.d.hoje);
    return `<div class="card"><div class="row"><div><div class="sub">${t}</div><div class="big">${brl0(A)}<span class="sub">/mês</span></div></div>
      <div style="text-align:right">${r.alcanca ? `<b>${ymLabelLong(r.data)}</b><div class="sub">em ${anosMeses(r.meses)}</div>` : '<b class="neg">Não chega</b><div class="sub">aumente o aporte</div>'}</div></div></div>`;
  }).join('');
  const sel = livre, r = cenario(c.VF, c.VP, sel, c.aaLiq, S.d.hoje);
  const n = r.alcanca ? Math.min(Math.ceil(r.meses) + 6, 600) : 120;
  const pts = projetar(c.VP, sel, taxaMensal(c.aaLiq), n);
  const passo = Math.max(1, Math.floor(n / 4));
  const xlab = [[0, 'hoje'], ...[1, 2, 3].map((k) => [k * passo, ymAdd(ym(S.d.hoje), k * passo).slice(2).replace('-', '/')]), [n, ymAdd(ym(S.d.hoje), n).slice(2).replace('-', '/')]];
  return `${cards}<div class="card"><h3>Evolução com ${brl0(sel)}/mês</h3>${linha({ pontos: pts, alvo: c.VF, xlab })}
    <div class="note">Aportes no fim de cada mês, rendimento líquido de ${c.aaLiq.toFixed(1).replace('.', ',')}% a.a. (taxa da carteira menos ${c.inv.ir}% de IR). Projeção, não garantia.</div></div>`;
}

export function render(S) {
  const c = calc(S), inv = c.inv;
  const livre = S.ui.invLivre ?? Math.round(c.meta / 50) * 50;
  const maxSl = Math.max(5000, Math.ceil((c.meta * 2) / 500) * 500, Math.ceil((c.real * 1.5) / 500) * 500);
  const desejo = S.metaLP.prazo;
  let inverso = '';
  if (desejo && c.VF > c.VP) {
    const n = ymIndex(desejo) - ymIndex(ym(S.d.hoje));
    if (n > 0) {
      const A = aporteNecessario(c.VF, c.VP, n, taxaMensal(c.aaLiq));
      const refer = c.vazio ? c.meta : c.ap.valor;
      inverso = `<div class="card"><div class="sub">Para ter ${brl0(c.VF)} até ${ymLabelLong(desejo)}</div><div class="big">${brl(A)}<span class="sub">/mês</span></div>
        <div class="sub">${A <= refer ? 'Cabe no que você pode investir por mês.' : `São ${brl(A - refer)} a mais do que o aporte sugerido de ${brl0(refer)}.`}${c.teto ? ` Máximo teórico (renda − fixos − parcelas): ${brl0(c.teto)}.` : ''}</div></div>`;
    }
  }
  const finalidadeNome = (f) => (f === 'reserva' ? 'Reserva' : f === 'longo' ? 'Longo prazo' : f?.startsWith('obj-') ? (S.objetivos.find((o) => 'obj-' + o.id === f)?.nome || 'Objetivo') : '');
  return top('Investimentos', '') +
    `<h2 style="margin-top:6px">Seu plano deste mês</h2>${planoHtml(S, c)}
    ${reservaHtml(S, c)}${alertasHtml(c)}
    <h2>Sua carteira</h2>
    <div class="card"><div class="grid3">
      <div><div class="sub">Patrimônio</div><div class="big" style="font-size:22px">${brl0(c.cart.saldo)}</div></div>
      <div><div class="sub">Aportado</div><div class="big" style="font-size:22px">${brl0(c.cart.aportado)}</div></div>
      <div><div class="sub">Rendimento</div><div class="big ${c.cart.rend >= 0 ? 'pos' : 'neg'}" style="font-size:22px">${brl0(c.cart.rend)}</div></div></div>
      ${c.cart.saldo > 0 ? `<div class="note">Rende ${c.aaLiq.toFixed(1).replace('.', ',')}% ao ano líquido de IR, ou <b>${c.real_aa.toFixed(1).replace('.', ',')}% acima da inflação</b> (IPCA de ${String(inv.ipca).replace('.', ',')}%).</div>` : ''}
      <div class="note">Rendimento = saldo atual − (aportes líquidos dos extratos + o que você já tinha aplicado antes dos dados).</div></div>
    <div class="row"><h2>Meus ativos</h2><button class="small sec" id="addAtivo">+ Ativo</button></div>
    ${c.cart.linhas.map((l) => `<div class="card" data-ativo="${esc(l.a.id)}" style="cursor:pointer"><div class="row"><div><div class="t" style="font-weight:700">${esc(l.a.nome)} ${l.a.finalidade ? `<span class="tag">${esc(finalidadeNome(l.a.finalidade))}</span>` : ''}</div><div class="sub">${esc(l.a.tipo)} · ${esc(l.a.inst || '')} · ${l.a.taxaTipo === 'cdi' ? l.a.taxa + '% do CDI' : l.a.taxa + '% a.a.'}${l.a.liquidez === 'vencimento' ? ' · só no vencimento' : l.a.liquidez === 'diaria' ? ' · liquidez diária' : ''}</div></div>
      <div style="text-align:right"><div class="num" style="font-weight:700">${brl(l.a.saldo || 0)}</div><div class="sub ${l.rend >= 0 ? 'pos' : 'neg'}">${l.rend >= 0 ? '+' : ''}${brl(l.rend)} (${pct(l.pct, 1)})</div></div></div>
      <div class="sub" style="margin-top:4px">${l.a.hist?.length ? 'Saldo atualizado em ' + fmtDMY(l.a.hist[l.a.hist.length - 1].data) : ''}</div></div>`).join('') ||
      '<div class="card empty">Cadastre seus investimentos (CDB, RDB, Tesouro…) e atualize o saldo de vez em quando para acompanhar o rendimento.</div>'}
    ${c.movs.length ? `<div class="card"><h3>Movimentações detectadas nos extratos</h3>${c.movs.map((m) => `<div class="row sub" style="padding:4px 0"><span>${esc(m.nome)}</span><span>aplicou ${brl0(m.aportes)} · resgatou ${brl0(m.resgates)} · líquido <b>${brl0(m.liquido)}</b></span></div>`).join('')}</div>` : ''}

    <h2>Meta de longo prazo</h2>
    <div class="card"><div class="grid2"><label class="f">Nome<input id="lpn" value="${esc(S.metaLP.nome)}"></label>
      <label class="f">Valor-alvo (R$)<input id="lpa" inputmode="decimal" value="${String(S.metaLP.alvo).replace('.', ',')}"></label></div>
      <div class="row" style="margin-top:8px"><span class="sub">Patrimônio atual</span><b class="num">${brl(c.VP)}</b></div>
      <div class="row"><span class="sub">Faltam</span><b class="num">${brl(Math.max(c.VF - c.VP, 0))}</b></div>
      <div class="row"><span class="sub">Já guardado nos últimos 3 meses completos</span><b class="num">${brl(c.real)}/mês</b></div>
      <label class="f">Quero chegar até (opcional)<input id="lpp" type="month" value="${esc(S.metaLP.prazo || '')}"></label></div>
    ${inverso}
    <label class="f" style="display:block;margin:12px 2px 0">Quanto guardar por mês: <b id="lv" style="text-transform:none;color:var(--text)">${brl0(livre)}</b></label>
    <input id="liv" type="range" min="0" max="${maxSl}" step="50" value="${Math.min(livre, maxSl)}">
    <div id="cen">${cenarios(S, c)}</div>

    <div class="card"><h3>Parâmetros</h3><div class="grid3">
      <label class="f">CDI % a.a.<input id="cdi" inputmode="decimal" value="${String(inv.cdi).replace('.', ',')}"></label>
      <label class="f">IPCA % a.a.<input id="ipca" inputmode="decimal" value="${String(inv.ipca).replace('.', ',')}"></label>
      <label class="f">IR %<input id="ir" inputmode="decimal" value="${String(inv.ir).replace('.', ',')}"></label></div>
      <label class="f">Parte do aporte para a reserva, enquanto ela não estiver completa (%)<input id="pctRes" inputmode="numeric" value="${inv.pctReserva}"></label>
      <div class="note">CDI e IPCA iniciais são exemplos: coloque os valores atuais. Os 15% de IR valem para aplicações acima de 2 anos; em prazos menores é maior.</div></div>
    ${ENTENDA}`;
}

export function bind(view, S, act) {
  const salvarInv = (patch) => act.saveKV('invest', { ...S.invest, ...patch });
  const num = (id) => lerNumero(view.querySelector('#' + id).value);
  const campo = (id, chave, ok = (v) => v >= 0) => { view.querySelector('#' + id).onchange = () => { const v = num(id); if (Number.isFinite(v) && ok(v)) salvarInv({ [chave]: v }); }; };
  campo('cdi', 'cdi'); campo('ipca', 'ipca'); campo('ir', 'ir', (v) => v >= 0 && v < 100); campo('pctRes', 'pctReserva', (v) => v >= 0 && v <= 100);
  const lp = () => act.saveKV('metaLP', { nome: view.querySelector('#lpn').value.trim() || 'Meta de longo prazo', alvo: Number.isFinite(num('lpa')) && num('lpa') > 0 ? num('lpa') : S.metaLP.alvo, prazo: view.querySelector('#lpp').value });
  ['lpn', 'lpa', 'lpp'].forEach((id) => (view.querySelector('#' + id).onchange = lp));
  view.querySelector('#liv').oninput = (e) => {
    S.ui.invLivre = +e.target.value;
    view.querySelector('#lv').textContent = brl0(S.ui.invLivre);
    view.querySelector('#cen').innerHTML = cenarios(S, calc(S));
  };
  const perfil = view.querySelector('#perfil');
  if (perfil) perfil.onclick = (e) => { const b = e.target.closest('[data-p]'); if (b) salvarInv({ perfil: b.dataset.p }); };

  const ativo = (a) => {
    const novo = !a;
    a = a || { id: 'a' + Date.now(), nome: '', tipo: 'CDB', inst: '', saldo: '', taxaTipo: 'cdi', taxa: 100, vinculo: '', aportadoAntes: 0, hist: [], finalidade: '', liquidez: '', vencimento: '' };
    const movs = movimentos(S.trans);
    const finalidades = [['', 'Sem finalidade'], ['reserva', 'Reserva de emergência'], ['longo', 'Longo prazo'], ...S.objetivos.map((o) => ['obj-' + o.id, 'Objetivo: ' + o.nome])];
    const sh = act.modal(`<h3>${novo ? 'Novo ativo' : esc(a.nome)}</h3>
      <label class="f">Nome<input id="an" value="${esc(a.nome)}" placeholder="CDB 100% CDI"></label>
      <div class="grid2"><label class="f">Tipo<select id="at">${options(TIPOS, a.tipo)}</select></label><label class="f">Instituição<input id="ai" value="${esc(a.inst)}" placeholder="C6, Nubank…"></label></div>
      <label class="f">Saldo atual (R$)<input id="as" inputmode="decimal" value="${a.saldo === '' ? '' : String(a.saldo).replace('.', ',')}"></label>
      <div class="grid2"><label class="f">Rende<select id="att">${options([['cdi', '% do CDI'], ['aa', '% ao ano']], a.taxaTipo)}</select></label><label class="f">Taxa<input id="ax" inputmode="decimal" value="${String(a.taxa).replace('.', ',')}"></label></div>
      <label class="f">Para que serve este dinheiro<select id="af">${options(finalidades, a.finalidade || '')}</select></label>
      <div class="grid2"><label class="f">Resgate<select id="al">${options([['', 'Não sei'], ['diaria', 'Liquidez diária'], ['vencimento', 'Só no vencimento']], a.liquidez || '')}</select></label><label class="f">Vencimento<input id="av2" type="month" value="${esc(a.vencimento || '')}"></label></div>
      <label class="f">Vincular movimentações dos extratos<select id="av">${options(movs.map((m) => m.nome), a.vinculo, 'Nenhuma')}</select></label>
      <label class="f">Já aplicado antes dos extratos (R$)<input id="aa" inputmode="decimal" value="${String(a.aportadoAntes || 0).replace('.', ',')}"></label>
      <div class="note">Para o rendimento, o app soma o que você aplicou (extratos + valor anterior) e compara com o saldo atual. A finalidade "Reserva" faz o saldo contar para a reserva de emergência.</div>
      <div class="row" style="margin-top:14px;gap:8px">${novo ? '' : '<button class="danger" id="ad">Excluir</button>'}<button id="asv" style="flex:1">Salvar</button></div>`);
    sh.querySelector('#asv').onclick = async () => {
      const saldo = lerNumero(sh.querySelector('#as').value), nome = sh.querySelector('#an').value.trim();
      if (!nome || !Number.isFinite(saldo)) return act.toast('Informe nome e saldo');
      const hist = [...(a.hist || [])];
      if (!hist.length || hist[hist.length - 1].saldo !== saldo) hist.push({ data: todayISO(), saldo });
      const n = { ...a, nome, tipo: sh.querySelector('#at').value, inst: sh.querySelector('#ai').value.trim(), saldo, taxaTipo: sh.querySelector('#att').value, taxa: lerNumero(sh.querySelector('#ax').value) || 0, vinculo: sh.querySelector('#av').value, aportadoAntes: lerNumero(sh.querySelector('#aa').value) || 0, finalidade: sh.querySelector('#af').value, liquidez: sh.querySelector('#al').value, vencimento: sh.querySelector('#av2').value, hist };
      act.closeModal();
      await salvarInv({ ativos: novo ? [...S.invest.ativos, n] : S.invest.ativos.map((x) => (x.id === a.id ? n : x)) });
    };
    const d = sh.querySelector('#ad');
    if (d) d.onclick = async () => { act.closeModal(); await salvarInv({ ativos: S.invest.ativos.filter((x) => x.id !== a.id) }); };
  };
  view.querySelector('#addAtivo').onclick = () => ativo(null);
  view.querySelectorAll('[data-ativo]').forEach((el) => (el.onclick = () => ativo(S.invest.ativos.find((x) => x.id === el.dataset.ativo))));
  const mr = view.querySelector('#marcarReserva');
  if (mr) mr.onclick = () => {
    if (!S.invest.ativos.length) return ativo(null);
    const sh = act.modal(`<h3>Qual ativo é sua reserva de emergência?</h3><div class="note">Escolha o de liquidez diária que você usaria numa emergência.</div>
      ${S.invest.ativos.map((x) => `<div class="item" data-r="${esc(x.id)}"><div class="main"><div class="t">${esc(x.nome)}</div><div class="s">${esc(x.tipo)} · ${brl(x.saldo || 0)}</div></div></div>`).join('')}`);
    sh.onclick = async (e) => {
      const it = e.target.closest('[data-r]');
      if (!it) return;
      act.closeModal();
      await salvarInv({ ativos: S.invest.ativos.map((x) => (x.id === it.dataset.r ? { ...x, finalidade: 'reserva' } : x)) });
      act.toast('Ativo marcado como reserva');
    };
  };
}
