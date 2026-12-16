// Gráficos em SVG/HTML puros (sem bibliotecas). Cores vêm de variáveis CSS (claro/escuro).
import { esc, brl, brl0 } from './format.js';

const W = 340;

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const short = (v) => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1).replace('.', ',') + 'k' : String(Math.round(v)));

// Colunas agrupadas ou empilhadas. series: [{nome, cls:'s1'|'s2', valores:[...]}]
export function barras({ labels, series, altura = 170, empilhado = false, tips = null }) {
  const padL = 34, padB = 20, padT = 8, h = altura - padB - padT;
  const totais = labels.map((_, i) => (empilhado ? series.reduce((s, x) => s + Math.max(x.valores[i], 0), 0) : Math.max(...series.map((x) => x.valores[i]))));
  const minV = Math.min(0, ...series.flatMap((s) => s.valores));
  const maxV = niceMax(Math.max(...totais, 1));
  const span = maxV - minV;
  const y = (v) => padT + h - ((v - minV) / span) * h;
  const gw = (W - padL) / labels.length;
  let svg = `<svg viewBox="0 0 ${W} ${altura}" width="100%" role="img">`;
  for (let k = 0; k <= 3; k++) {
    const v = minV + (span * k) / 3;
    svg += `<line class="grid" x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${padL - 4}" y="${y(v) + 3}" text-anchor="end">${short(v)}</text>`;
  }
  if (minV < 0) svg += `<line x1="${padL}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--text2)" stroke-width="1"/>`;
  labels.forEach((lb, i) => {
    const x0 = padL + gw * i;
    const n = empilhado ? 1 : series.length;
    const bw = Math.min((gw * 0.7) / n, 26);
    const start = x0 + (gw - bw * n) / 2;
    let acc = 0;
    series.forEach((s, j) => {
      const v = s.valores[i];
      const tip = esc(tips ? tips(i, j) : `${lb} · ${s.nome}: ${brl(v)}`);
      if (empilhado) {
        const y1 = y(acc + Math.max(v, 0)), y0 = y(acc);
        if (y0 - y1 > 0.5) svg += `<rect class="${s.cls}" x="${start}" y="${y1}" width="${bw}" height="${Math.max(y0 - y1 - 2, 0.5)}" rx="3" data-tip="${tip}"/>`;
        acc += Math.max(v, 0);
      } else {
        const y1 = y(Math.max(v, 0)), y0 = y(Math.min(v, 0));
        svg += `<rect class="${s.cls}" x="${start + bw * j}" y="${y1}" width="${bw - 2}" height="${Math.max(y0 - y1, 1)}" rx="3" data-tip="${tip}"/>`;
      }
    });
    svg += `<text x="${x0 + gw / 2}" y="${altura - 5}" text-anchor="middle">${esc(lb)}</text>`;
  });
  svg += '</svg>';
  const leg = `<div class="legend">${series.map((s) => `<span><i class="${s.cls}" style="background:var(--${s.cls})"></i>${esc(s.nome)}</span>`).join('')}</div>`;
  return svg + leg;
}

// Linha de evolução com linha-alvo tracejada. pontos: [valor...] mensais; rotulos opcionais para eixo x
export function linha({ pontos, alvo = null, altura = 170, xlab = [] }) {
  const padL = 40, padB = 20, padT = 8, padR = 8, h = altura - padB - padT;
  const maxV = niceMax(Math.max(...pontos, alvo || 0, 1));
  const y = (v) => padT + h - (v / maxV) * h;
  const x = (i) => padL + ((W - padL - padR) * i) / Math.max(pontos.length - 1, 1);
  let svg = `<svg viewBox="0 0 ${W} ${altura}" width="100%" role="img">`;
  for (let k = 0; k <= 3; k++) {
    const v = (maxV * k) / 3;
    svg += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}"/><text x="${padL - 4}" y="${y(v) + 3}" text-anchor="end">${short(v)}</text>`;
  }
  if (alvo) svg += `<line class="tg" x1="${padL}" x2="${W - padR}" y1="${y(alvo)}" y2="${y(alvo)}"/><text x="${W - padR}" y="${y(alvo) - 4}" text-anchor="end">meta ${short(alvo)}</text>`;
  svg += `<path class="ln" d="${pontos.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`;
  const last = pontos.length - 1;
  svg += `<circle cx="${x(last)}" cy="${y(pontos[last])}" r="4" style="fill:var(--s1);stroke:var(--surface);stroke-width:2" data-tip="${esc(brl(pontos[last]))}"/>`;
  xlab.forEach(([i, t]) => (svg += `<text x="${x(i)}" y="${altura - 5}" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${esc(t)}</text>`));
  return svg + '</svg>';
}

// Anel de progresso. pct pode passar de 1 (mantém cheio).
export function anel(pct, centro, sub, estado = 'ok') {
  const r = 52, c = 2 * Math.PI * r, p = Math.max(0, Math.min(pct, 1));
  const cor = estado === 'bad' ? 'var(--bad)' : estado === 'good' ? 'var(--good)' : 'var(--s1)';
  return `<svg class="ring" viewBox="0 0 140 140" width="150" height="150" role="img">
    <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--soft)" stroke-width="13"/>
    <circle cx="70" cy="70" r="${r}" fill="none" stroke="${cor}" stroke-width="13" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 70 70)"/>
    <text x="70" y="68" text-anchor="middle" style="font:700 19px -apple-system,Arial;fill:var(--text)">${esc(centro)}</text>
    <text x="70" y="86" text-anchor="middle" style="font:11px -apple-system,Arial">${esc(sub)}</text></svg>`;
}

// Ranking horizontal (HTML). itens: [{rotulo, valor, extra?}]
export function hbarras(itens, { fmt = brl, total = null, cor = '', corVar = '' } = {}) {
  const max = Math.max(...itens.map((i) => i.valor), 1);
  return itens
    .map((i) => `<div class="hb"><span>${esc(i.rotulo)}</span><span class="num">${fmt(i.valor)}${total ? ` <span class="muted">· ${Math.round((100 * i.valor) / total)}%</span>` : ''}</span>
      <div class="b bar ${cor}"><i style="${corVar ? `background:var(--${corVar});` : ''}width:${Math.max((i.valor / max) * 100, 1.5)}%"></i></div></div>`)
    .join('');
}

export const barraProgresso = (pct, classe = '') => `<div class="bar ${classe}"><i style="width:${Math.max(0, Math.min(pct, 1)) * 100}%"></i></div>`;
export { brl0 };

// Barra 100% empilhada + legenda com valor e %: para "bater o olho" na divisão de um total.
// itens: [{rotulo, valor, cor:'s1'…, pct}]
export function pilha(itens, { maxLegenda = 8 } = {}) {
  const tot = itens.reduce((s, i) => s + i.valor, 0) || 1;
  const barra = `<div class="stack" role="img" aria-label="${esc(itens.map((i) => `${i.rotulo} ${Math.round((100 * i.valor) / tot)}%`).join(', '))}">${itens
    .map((i) => `<i style="width:${(100 * i.valor) / tot}%;background:var(--${i.cor})" data-tip="${esc(`${i.rotulo}: ${brl(i.valor)} (${Math.round((100 * i.valor) / tot)}%)`)}"></i>`)
    .join('')}</div>`;
  const leg = itens.slice(0, maxLegenda)
    .map((i) => `<div class="row" style="padding:4px 0;font-size:14px"><span><span class="sw" style="background:var(--${i.cor})"></span>${esc(i.rotulo)}</span>
      <span class="num"><b>${brl(i.valor)}</b> <span class="muted">· ${Math.round((100 * i.valor) / tot)}%</span></span></div>`)
    .join('');
  return barra + leg;
}

// Barra de progresso com marcador no alvo (ex.: 50/30/20). pct e alvo em fração (0.5 = 50%).
export function barraAlvo(pct, alvo, cor = 's1') {
  const escala = Math.max(pct, alvo, 0.01) * 1.15;
  return `<div class="bar alvo" role="img" aria-label="${Math.round(pct * 100)}% com alvo de ${Math.round(alvo * 100)}%"><i style="width:${(pct / escala) * 100}%;background:var(--${cor})"></i><u style="left:${(alvo / escala) * 100}%"></u></div>`;
}

// Calendário do mês: cada dia colorido pelo gasto variável (um só tom, do claro ao escuro).
export function calendario(g) {
  const nivel = (v) => (v <= 0 || g.maxVar <= 0 ? 0 : Math.min(4, Math.ceil((v / g.maxVar) * 4)));
  const nomes = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const dica = (d) => {
    const base = `${String(d.dia).padStart(2, '0')}: ${d.total ? brl(d.total) + ' em gastos' : 'sem gastos'}`;
    return base + (d.itens.length ? ' · ' + d.itens.slice(0, 3).map((i) => `${i.nome} ${brl0(i.valor)}`).join(', ') : '');
  };
  const vazios = Array.from({ length: g.offset }, () => '<span class="cal-d vazio"></span>').join('');
  const dias = g.dias.map((d) => `<span class="cal-d n${d.passou ? nivel(d.variavel) : 0} ${d.passou ? '' : 'futuro'} ${d.passou && d.variavel === 0 ? 'zero' : ''}" data-tip="${esc(dica(d))}">${d.dia}</span>`).join('');
  return `<div class="cal">${nomes.map((n) => `<span class="cal-h">${n}</span>`).join('')}${vazios}${dias}</div>
    <div class="legend" style="align-items:center"><span>menos</span>${[0, 1, 2, 3, 4].map((n) => `<span class="cal-d n${n}" style="width:16px;height:16px;aspect-ratio:auto;border-radius:4px"></span>`).join('')}<span>mais gasto variável</span></div>`;
}
