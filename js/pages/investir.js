import { brl, brl0, esc, pct, ym, ymAdd, ymIndex, ymLabelLong, fmtDMY, todayISO } from '../format.js';
import { top, options, lerNumero } from '../ui.js';
import { linha } from '../charts.js';
import { metaFor } from '../goals.js';
import { movimentos, carteira, taxaMensal, cenario, aporteNecessario, projetar } from '../invest.js';

const TIPOS = ['CDB', 'RDB', 'Tesouro Direto', 'LCI/LCA', 'Fundo', 'Ações / FIIs', 'Poupança', 'Outro'];

function calc(S) {
  const inv = S.invest, movs = movimentos(S.trans);
  const cart = carteira(inv.ativos, movs, inv.cdi, inv.ir);
  const aaLiq = inv.ativos.length && cart.saldo > 0 ? cart.taxaLiquida : inv.cdi * (1 - inv.ir / 100);
  const meta = metaFor(S.metaHist, ym(S.d.hoje));
  const real = Math.max(S.d.guardada?.media || 0, 0);
  const teto = S.d.vazio ? 0 : Math.max(S.d.renda - S.d.fixos - (S.d.comp[0]?.parcelas || 0), 0);
  return { inv, movs, cart, aaLiq, meta, real, teto, VP: cart.saldo, VF: S.metaLP.alvo };
}

const anosMeses = (n) => { n = Math.ceil(n); const a = Math.floor(n / 12), m = n % 12; return [a ? `${a} ${a === 1 ? 'ano' : 'anos'}` : '', m ? `${m} ${m === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean).join(' e ') || 'agora'; };

function cenarios(S, c) {
  const livre = S.ui.invLivre ?? Math.round(c.meta / 50) * 50;
  const cards = [['Pela sua meta de economia', c.meta], ['Média real guardada (3 meses)', c.real], ['Valor livre', livre]].map(([t, A]) => {
    const r = cenario(c.VF, c.VP, A, c.aaLiq, S.d.hoje);
    return `<div class="card"><div class="row"><div><div class="sub">${t}</div><div class="big">${brl0(A)}<span class="sub">/mês</span></div></div>
      <div style="text-align:right">${r.alcanca ? `<b>${ymLabelLong(r.data)}</b><div class="sub">em ${anosMeses(r.meses)}</div>` : '<b class="neg">Não chega</b><div class="sub">aumente o aporte</div>'}</div></div></div>`;
  }).join('');
  const sel = livre, r = cenario(c.VF, c.VP, sel, c.aaLiq, S.d.hoje);
  const n = r.alcanca ? Math.min(Math.ceil(r.meses) + 6, 600) : 120;
  const pts = projetar(c.VP, sel, taxaMensal(c.aaLiq), n);
  const passo = Math.max(1, Math.floor(n / 4));
  const xlab = [[0, 'hoje'], ...[1, 2, 3].map((k) => [k * passo, ym(ymAdd(ym(S.d.hoje), k * passo)).slice(2).replace('-', '/')]), [n, ymAdd(ym(S.d.hoje), n).slice(2).replace('-', '/')]];
  return `${cards}<div class="card"><h3>Evolução com ${brl0(sel)}/mês</h3>${linha({ pontos: pts, alvo: c.VF, xlab })}
    <div class="note">Aportes no fim de cada mês, rendimento líquido de ${c.aaLiq.toFixed(1).replace('.', ',')}% a.a. (taxa da carteira menos ${S.invest.ir}% de IR). Projeção, não garantia.</div></div>`;
}

export function render(S) {
  const c = calc(S), inv = S.invest;
  const livre = S.ui.invLivre ?? Math.round(c.meta / 50) * 50;
  const maxSl = Math.max(5000, Math.ceil((c.meta * 2) / 500) * 500, Math.ceil((c.real * 1.5) / 500) * 500);
  const desejo = S.metaLP.prazo;
  let inverso = '';
  if (desejo && c.VF > c.VP) {
    const n = ymIndex(desejo) - ymIndex(ym(S.d.hoje));
    if (n > 0) {
      const A = aporteNecessario(c.VF, c.VP, n, taxaMensal(c.aaLiq));
      inverso = `<div class="card"><div class="sub">Para ter ${brl0(c.VF)} até ${ymLabelLong(desejo)}</div><div class="big">${brl(A)}<span class="sub">/mês</span></div>
        <div class="sub">${A <= c.meta ? 'Cabe na sua meta de economia.' : `São ${brl(A - c.meta)} a mais que a meta de ${brl0(c.meta)}.`}${c.teto ? ` Máximo teórico (renda − fixos − parcelas): ${brl0(c.teto)}.` : ''}</div></div>`;
    }
  }
  return top('Investimentos', '') +
    `<div class="card"><div class="grid3">
      <div><div class="sub">Patrimônio</div><div class="big" style="font-size:22px">${brl0(c.cart.saldo)}</div></div>
      <div><div class="sub">Aportado</div><div class="big" style="font-size:22px">${brl0(c.cart.aportado)}</div></div>
      <div><div class="sub">Rendimento</div><div class="big ${c.cart.rend >= 0 ? 'pos' : 'neg'}" style="font-size:22px">${brl0(c.cart.rend)}</div></div></div>
      <div class="note">Rendimento = saldo atual − (aportes líquidos dos extratos + o que você já tinha aplicado antes dos dados).</div></div>
    <div class="row"><h2>Meus ativos</h2><button class="small sec" id="addAtivo">+ Ativo</button></div>
    ${c.cart.linhas.map((l) => `<div class="card" data-ativo="${esc(l.a.id)}" style="cursor:pointer"><div class="row"><div><div class="t" style="font-weight:700">${esc(l.a.nome)}</div><div class="sub">${esc(l.a.tipo)} · ${esc(l.a.inst || '')} · ${l.a.taxaTipo === 'cdi' ? l.a.taxa + '% do CDI' : l.a.taxa + '% a.a.'}</div></div>
      <div style="text-align:right"><div class="num" style="font-weight:700">${brl(l.a.saldo || 0)}</div><div class="sub ${l.rend >= 0 ? 'pos' : 'neg'}">${l.rend >= 0 ? '+' : ''}${brl(l.rend)} (${pct(l.pct, 1)})</div></div></div>
      <div class="sub" style="margin-top:4px">${l.a.hist?.length ? 'Saldo atualizado em ' + fmtDMY(l.a.hist[l.a.hist.length - 1].data) : ''}</div></div>`).join('') ||
      '<div class="card empty">Cadastre seus investimentos (CDB, RDB, Tesouro…) e atualize o saldo de vez em quando para acompanhar o rendimento.</div>'}
    ${c.movs.length ? `<div class="card"><h3>Movimentações detectadas nos extratos</h3>${c.movs.map((m) => `<div class="row sub" style="padding:4px 0"><span>${esc(m.nome)}</span><span>aplicou ${brl0(m.aportes)} · resgatou ${brl0(m.resgates)} · líquido <b>${brl0(m.liquido)}</b></span></div>`).join('')}</div>` : ''}
    <div class="card"><h3>Parâmetros</h3><div class="grid2">
      <label class="f">CDI (% a.a.)<input id="cdi" inputmode="decimal" value="${String(inv.cdi).replace('.', ',')}"></label>
      <label class="f">IR sobre rendimento (%)<input id="ir" inputmode="decimal" value="${String(inv.ir).replace('.', ',')}"></label></div>
      <div class="note">O CDI inicial é só um exemplo: coloque o valor atual. Os 15% de IR valem para aplicações acima de 2 anos; em prazos menores é maior.</div></div>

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
    <div id="cen">${cenarios(S, c)}</div>`;
}

export function bind(view, S, act) {
  const salvarInv = (patch) => act.saveKV('invest', { ...S.invest, ...patch });
  const num = (id) => lerNumero(view.querySelector('#' + id).value);
  view.querySelector('#cdi').onchange = () => { const v = num('cdi'); if (Number.isFinite(v) && v >= 0) salvarInv({ cdi: v }); };
  view.querySelector('#ir').onchange = () => { const v = num('ir'); if (Number.isFinite(v) && v >= 0 && v < 100) salvarInv({ ir: v }); };
  const lp = () => act.saveKV('metaLP', { nome: view.querySelector('#lpn').value.trim() || 'Meta de longo prazo', alvo: Number.isFinite(num('lpa')) && num('lpa') > 0 ? num('lpa') : S.metaLP.alvo, prazo: view.querySelector('#lpp').value });
  ['lpn', 'lpa', 'lpp'].forEach((id) => (view.querySelector('#' + id).onchange = lp));
  view.querySelector('#liv').oninput = (e) => {
    S.ui.invLivre = +e.target.value;
    view.querySelector('#lv').textContent = brl0(S.ui.invLivre);
    view.querySelector('#cen').innerHTML = cenarios(S, calc(S));
  };

  const ativo = (a) => {
    const novo = !a;
    a = a || { id: 'a' + Date.now(), nome: '', tipo: 'CDB', inst: '', saldo: '', taxaTipo: 'cdi', taxa: 100, vinculo: '', aportadoAntes: 0, hist: [] };
    const movs = movimentos(S.trans);
    const sh = act.modal(`<h3>${novo ? 'Novo ativo' : esc(a.nome)}</h3>
      <label class="f">Nome<input id="an" value="${esc(a.nome)}" placeholder="CDB 100% CDI"></label>
      <div class="grid2"><label class="f">Tipo<select id="at">${options(TIPOS, a.tipo)}</select></label><label class="f">Instituição<input id="ai" value="${esc(a.inst)}" placeholder="C6, Nubank…"></label></div>
      <label class="f">Saldo atual (R$)<input id="as" inputmode="decimal" value="${a.saldo === '' ? '' : String(a.saldo).replace('.', ',')}"></label>
      <div class="grid2"><label class="f">Rende<select id="att">${options([['cdi', '% do CDI'], ['aa', '% ao ano']], a.taxaTipo)}</select></label><label class="f">Taxa<input id="ax" inputmode="decimal" value="${String(a.taxa).replace('.', ',')}"></label></div>
      <label class="f">Vincular movimentações dos extratos<select id="av">${options(movs.map((m) => m.nome), a.vinculo, 'Nenhuma')}</select></label>
      <label class="f">Já aplicado antes dos extratos (R$)<input id="aa" inputmode="decimal" value="${String(a.aportadoAntes || 0).replace('.', ',')}"></label>
      <div class="note">Para o rendimento, o app soma o que você aplicou (extratos + valor anterior) e compara com o saldo atual.</div>
      <div class="row" style="margin-top:14px;gap:8px">${novo ? '' : '<button class="danger" id="ad">Excluir</button>'}<button id="asv" style="flex:1">Salvar</button></div>`);
    sh.querySelector('#asv').onclick = async () => {
      const saldo = lerNumero(sh.querySelector('#as').value), nome = sh.querySelector('#an').value.trim();
      if (!nome || !Number.isFinite(saldo)) return act.toast('Informe nome e saldo');
      const hist = [...(a.hist || [])];
      if (!hist.length || hist[hist.length - 1].saldo !== saldo) hist.push({ data: todayISO(), saldo });
      const n = { ...a, nome, tipo: sh.querySelector('#at').value, inst: sh.querySelector('#ai').value.trim(), saldo, taxaTipo: sh.querySelector('#att').value, taxa: lerNumero(sh.querySelector('#ax').value) || 0, vinculo: sh.querySelector('#av').value, aportadoAntes: lerNumero(sh.querySelector('#aa').value) || 0, hist };
      act.closeModal();
      await salvarInv({ ativos: novo ? [...S.invest.ativos, n] : S.invest.ativos.map((x) => (x.id === a.id ? n : x)) });
    };
    const d = sh.querySelector('#ad');
    if (d) d.onclick = async () => { act.closeModal(); await salvarInv({ ativos: S.invest.ativos.filter((x) => x.id !== a.id) }); };
  };
  view.querySelector('#addAtivo').onclick = () => ativo(null);
  view.querySelectorAll('[data-ativo]').forEach((el) => (el.onclick = () => ativo(S.invest.ativos.find((x) => x.id === el.dataset.ativo))));
}
