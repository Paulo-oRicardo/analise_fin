import { brl, brl0, esc, pct, ym, ymLabel, ymLabelLong } from '../format.js';
import { top, options, lerNumero, chip, categorias } from '../ui.js';
import { barras, barraProgresso } from '../charts.js';
import { metaFor, setMeta, statusLimite, objetivoNecessario } from '../goals.js';
import { CONFIG } from '../config-default.js';
import { grupoDe } from '../analytics.js';

export function render(S) {
  const hoje = S.d.hoje, mesAtual = ym(hoje);
  const meta = metaFor(S.metaHist, mesAtual);
  const p = S.d.vazio ? [] : S.d.persp.meses.slice(-6);
  const completos = p.filter((m) => m.completo);
  const bateu = completos.filter((m) => m.bateu).length;
  const gastoMes = (cat) => -S.trans.filter((t) => t.tipo === 'Despesa' && t.mesRef === mesAtual && t.cat === cat).reduce((s, t) => s + t.valor, 0);
  const lims = Object.entries(S.limites);
  const objs = S.objetivos.map((o) => ({ o, ...objetivoNecessario(o, hoje) }));
  const somaObj = objs.reduce((s, x) => s + x.porMes, 0);

  return top('Metas', '') +
    `<div class="card"><div class="row"><div><div class="sub">Meta de economia por mês</div><div class="big">${brl(meta)}</div></div><button class="sec" id="editMeta">Alterar</button></div>
      ${completos.length ? `<div class="note">${bateu} de ${completos.length} ${completos.length === 1 ? 'mês completo bateu' : 'meses completos bateram'} a meta.</div>` : ''}
      ${p.length ? barras({ labels: p.map((m) => ymLabel(m.mes)), altura: 150, series: [{ nome: 'Economia real', cls: 's1', valores: p.map((m) => m.eco) }, { nome: 'Meta', cls: 's2', valores: p.map((m) => m.meta) }] }) : ''}
      ${S.metaHist.length > 1 ? `<div class="note">Histórico: ${S.metaHist.map((h) => (h.de === '0000-00' ? 'desde o início' : 'a partir de ' + ymLabel(h.de)) + ' ' + brl0(h.valor)).join(' → ')}</div>` : ''}</div>

    <div class="row"><h2>Limites por categoria</h2><button class="small sec" id="addLim">+ Limite</button></div>
    <div class="card tight">${lims.length ? lims.map(([cat, lim]) => {
      const g = gastoMes(cat), st = statusLimite(g, lim);
      const cls = st.nivel === 'estourou' ? 'bad' : st.nivel === 'alerta' ? 'warn' : '';
      return `<div class="item" data-lim="${esc(cat)}"><div class="main"><div class="t">${esc(cat)}</div>${barraProgresso(st.pct, cls)}</div>
        <div class="v">${brl0(g)}<div class="sub">de ${brl0(lim)}</div></div></div>`;
    }).join('') : '<div class="empty">Sem limites. Defina um teto mensal para uma categoria e receba aviso aos 80% e 100%.</div>'}</div>

    <div class="row"><h2>Objetivos</h2><button class="small sec" id="addObj">+ Objetivo</button></div>
    ${objs.map(({ o, restante, meses, porMes, pct: pc }) => `<div class="card" data-obj="${esc(o.id)}" style="cursor:pointer"><div class="row"><div class="t" style="font-weight:700">${esc(o.nome)}</div><b class="num">${brl0(o.alvo)}</b></div>
      ${barraProgresso(pc, pc >= 1 ? 'good' : '')}
      <div class="row sub" style="margin-top:6px"><span>${brl0(o.guardado || 0)} guardados (${pct(pc)})</span><span>até ${ymLabel(o.prazo)}</span></div>
      <div class="sub" style="margin-top:4px">${restante > 0 ? `Guardar <b class="num">${brl(porMes)}</b> por mês durante ${meses} ${meses === 1 ? 'mês' : 'meses'}.` : 'Objetivo atingido.'}</div></div>`).join('') || '<div class="card empty">Nenhum objetivo. Ex.: viagem, reserva de emergência, entrada de um imóvel.</div>'}
    ${objs.length ? `<div class="note">Seus objetivos pedem ${brl(somaObj)} por mês; sua meta de economia é ${brl(meta)}: ${somaObj <= meta ? chipTxt('cabe na meta', 'good') : chipTxt(`passa ${brl(somaObj - meta)} da meta`, 'bad')}.</div>` : ''}
    <div class="row"><h2>Método 50/30/20</h2><button class="small sec" id="edAlvos">Editar</button></div>
    <div class="card"><div class="row"><span class="sub">Necessidades</span><b>${S.d.alvos?.necessidades ?? 50}%</b></div><div class="row"><span class="sub">Desejos</span><b>${S.d.alvos?.desejos ?? 30}%</b></div><div class="row"><span class="sub">Futuro (o que sobra)</span><b>${S.d.alvos?.futuro ?? 20}%</b></div>
      <div class="note">Alvos de referência para a aba 50/30/20. Com um imóvel financiado, é normal as necessidades passarem de 50%: ajuste os percentuais à sua realidade.</div></div>
    <div class="card" data-go="investir" style="cursor:pointer"><div class="row"><div><h3>Meta de longo prazo</h3><div class="sub">${esc(S.metaLP.nome)}: ${brl0(S.metaLP.alvo)}. Veja em quanto tempo você chega lá.</div></div><span class="chip">Investir ›</span></div></div>`;
}
const chipTxt = (t, c) => `<b class="${c === 'good' ? 'pos' : 'neg'}">${t}</b>`;

export function bind(view, S, act) {
  const hoje = S.d.hoje;
  view.querySelector('#editMeta').onclick = () => {
    const mes = ym(hoje);
    const meses = [mes, ...[1, 2, 3].map((n) => { const [y, m] = mes.split('-').map(Number); const t = y * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; })];
    const sh = act.modal(`<h3>Meta de economia mensal</h3>
      <label class="f">Valor por mês (R$)<input id="mv" inputmode="decimal" value="${String(metaFor(S.metaHist, mes)).replace('.', ',')}" style="font-size:24px;font-weight:700"></label>
      <label class="f">Vale a partir de<select id="md">${options(meses.map((m) => [m, ymLabelLong(m)]), mes)}</select></label>
      <div class="note">Meses anteriores mantêm a meta que tinham; o histórico “economia x meta” não muda. O novo valor atualiza na hora o “pode gastar por dia”, os orçamentos e o prazo da meta de longo prazo.</div>
      <button class="block" id="ms" style="margin-top:12px">Salvar meta</button>`);
    sh.querySelector('#ms').onclick = async () => {
      const v = lerNumero(sh.querySelector('#mv').value);
      if (!Number.isFinite(v) || v < 0) return act.toast('Valor inválido');
      act.closeModal();
      await act.saveKV('metaHist', setMeta(S.metaHist, sh.querySelector('#md').value, v));
      act.toast('Meta atualizada');
    };
  };

  const limite = (cat) => {
    const atual = S.limites[cat] ?? '';
    const sh = act.modal(`<h3>Limite mensal</h3><label class="f">Categoria<select id="lc">${options(categorias(S), cat || '')}</select></label>
      <label class="f">Limite (R$/mês)<input id="lv" inputmode="decimal" value="${String(atual).replace('.', ',')}" placeholder="500,00"></label>
      <div class="row" style="margin-top:14px;gap:8px">${cat ? '<button class="danger" id="ld">Remover</button>' : ''}<button id="ls" style="flex:1">Salvar</button></div>`);
    sh.querySelector('#ls').onclick = async () => {
      const v = lerNumero(sh.querySelector('#lv').value);
      if (!Number.isFinite(v) || v <= 0) return act.toast('Informe um valor');
      const l = { ...S.limites }; if (cat) delete l[cat]; l[sh.querySelector('#lc').value] = v;
      act.closeModal(); await act.saveKV('limites', l);
    };
    const d = sh.querySelector('#ld');
    if (d) d.onclick = async () => { const l = { ...S.limites }; delete l[cat]; act.closeModal(); await act.saveKV('limites', l); };
  };
  view.querySelector('#addLim').onclick = () => limite('');
  view.querySelectorAll('[data-lim]').forEach((el) => (el.onclick = () => limite(el.dataset.lim)));

  const objetivo = (o) => {
    const novo = !o;
    o = o || { id: 'o' + Date.now(), nome: '', alvo: '', prazo: '', guardado: 0 };
    const sh = act.modal(`<h3>${novo ? 'Novo objetivo' : 'Objetivo'}</h3>
      <label class="f">Nome<input id="on" value="${esc(o.nome)}" placeholder="Viagem, reserva de emergência…"></label>
      <label class="f">Valor-alvo (R$)<input id="oa" inputmode="decimal" value="${o.alvo === '' ? '' : String(o.alvo).replace('.', ',')}"></label>
      <label class="f">Prazo<input id="op" type="month" value="${esc(o.prazo)}"></label>
      <label class="f">Já guardado (R$)<input id="og" inputmode="decimal" value="${String(o.guardado || 0).replace('.', ',')}"></label>
      <div class="row" style="margin-top:14px;gap:8px">${novo ? '' : '<button class="danger" id="od">Excluir</button>'}<button id="os" style="flex:1">Salvar</button></div>`);
    sh.querySelector('#os').onclick = async () => {
      const alvo = lerNumero(sh.querySelector('#oa').value), prazo = sh.querySelector('#op').value, nome = sh.querySelector('#on').value.trim();
      if (!nome || !Number.isFinite(alvo) || alvo <= 0 || !prazo) return act.toast('Preencha nome, valor e prazo');
      const novoObj = { ...o, nome, alvo, prazo, guardado: lerNumero(sh.querySelector('#og').value) || 0 };
      act.closeModal();
      await act.saveKV('objetivos', novo ? [...S.objetivos, novoObj] : S.objetivos.map((x) => (x.id === o.id ? novoObj : x)));
    };
    const d = sh.querySelector('#od');
    if (d) d.onclick = async () => { act.closeModal(); await act.saveKV('objetivos', S.objetivos.filter((x) => x.id !== o.id)); };
  };
  view.querySelector('#addObj').onclick = () => objetivo(null);
  view.querySelector('#edAlvos').onclick = () => {
    const al = S.d.alvos || CONFIG.alvos, mapa = S.d.mapa || CONFIG.baldes;
    const cats = categorias(S).filter((c) => !['Salário', 'Outras receitas', 'Pix recebido de pessoas', 'Pagamento de fatura', 'Transferência entre contas', 'Investimentos'].includes(c));
    const sh = act.modal(`<h3>Método 50/30/20</h3><div class="grid3">
      <label class="f">Necess. %<input id="an1" type="number" inputmode="numeric" value="${al.necessidades}"></label>
      <label class="f">Desejos %<input id="an2" type="number" inputmode="numeric" value="${al.desejos}"></label>
      <label class="f">Futuro %<input id="an3" type="number" inputmode="numeric" value="${al.futuro}"></label></div>
      <div class="note" id="soma"></div>
      <h3 style="margin-top:14px">O que é necessidade?</h3><div class="note">Marque as categorias que você considera necessidade. As demais contam como desejo.</div>
      ${cats.map((c) => `<label style="display:flex;gap:8px;align-items:center;padding:6px 0;font-size:15px"><input type="checkbox" data-cat="${esc(c)}" ${grupoDe(c, mapa) === 'necessidades' ? 'checked' : ''}> ${esc(c)}</label>`).join('')}
      <button class="block" id="alvSalvar" style="margin-top:12px">Salvar</button>`);
    const soma = () => { const t = ['an1', 'an2', 'an3'].reduce((s, id) => s + (+sh.querySelector('#' + id).value || 0), 0); sh.querySelector('#soma').innerHTML = t === 100 ? 'Soma 100% ✓' : `<span class="neg">Soma ${t}%: precisa dar 100%.</span>`; return t; };
    ['an1', 'an2', 'an3'].forEach((id) => (sh.querySelector('#' + id).oninput = soma)); soma();
    sh.querySelector('#alvSalvar').onclick = async () => {
      if (soma() !== 100) return act.toast('Os percentuais precisam somar 100%');
      const ajuste = {};
      sh.querySelectorAll('[data-cat]').forEach((c) => { ajuste[c.dataset.cat] = c.checked ? 'necessidades' : 'desejos'; });
      act.closeModal();
      await act.saveKV('baldesAj', ajuste);
      await act.saveKV('alvos', { necessidades: +sh.querySelector('#an1').value, desejos: +sh.querySelector('#an2').value, futuro: +sh.querySelector('#an3').value });
      act.toast('Alvos atualizados');
    };
  };
  view.querySelectorAll('[data-obj]').forEach((el) => (el.onclick = (e) => { if (!e.target.closest('[data-go]')) objetivo(S.objetivos.find((x) => x.id === el.dataset.obj)); }));
}
