// Leitura dos CSVs de C6 e Nubank (conta e cartão). Reconhece o formato pelo conteúdo.
import { norm, numBR, dmyToISO, ym, ymAdd, round2, titleCase, hash } from './format.js';

export function decodeBuffer(buf) {
  let t = new TextDecoder('utf-8').decode(buf);
  if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
  return t.replace(/^﻿/, '');
}

export function splitCSV(line, delim) {
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === delim) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

export function detectKind(lines) {
  const cab = (lines[0] || '').trim();
  if (cab.toUpperCase().includes('EXTRATO DE CONTA CORRENTE C6')) return 'c6conta';
  if (cab.startsWith('Data de Compra;Nome no Cart')) return 'c6fatura';
  if (cab.startsWith('Data,Valor,Identificador,Descri')) return 'nuconta';
  if (cab.startsWith('date,title,amount')) return 'nufatura';
  return null;
}

const dateInName = (name) => {
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(name || '');
  return m ? `${m[1]}-${m[2]}` : null;
};
const parcela = (txt) => {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(txt || '');
  return m ? [+m[1], +m[2]] : null;
};
const rec = (o) => ({ catBanco: '', parcela: '', mesFatura: null, uid: null, cartao: '', ...o });

function c6conta(lines) {
  const i = lines.findIndex((l) => l.startsWith('Data Lan'));
  const out = [];
  for (const l of lines.slice(i + 1)) {
    const r = splitCSV(l, ',');
    if (r.length < 7 || !/^\d{2}\/\d{2}\/\d{4}/.test(r[0])) continue;
    const date = dmyToISO(r[0]);
    const titulo = r[2].trim(), desc = r[3].trim();
    const valor = round2(numBR(r[4]) - numBR(r[5]));
    const t = norm(titulo);
    let descricao, nome, meio;
    if (t.startsWith('DEBITO DE CARTAO')) {
      const loja = desc.split(/\s{2,}/)[0].trim();
      descricao = 'Débito cartão - ' + loja; nome = loja; meio = 'Cartão de débito';
    } else {
      descricao = [t, '', 'TRANSF ENVIADA PIX'].includes(norm(desc)) ? titulo : titulo + ' - ' + desc;
      nome = titulo.replace(/^(Pix enviado para|Pix recebido( c6)? de)\s+(\d+\s+)?/i, '');
      meio = t.includes('PIX') ? 'Pix' : 'Conta corrente';
    }
    out.push(rec({ date, origem: 'C6 Conta', meio, descricao, nome, valor, mesRef: ym(date) }));
  }
  return out;
}

function c6fatura(lines, filename) {
  const venc = dateInName(filename);
  const out = [];
  const head = splitCSV(lines[0], ';');
  const ix = (n) => head.findIndex((h) => h.trim().startsWith(n));
  const [iD, iF, iC, iDesc, iP, iV] = [ix('Data de Compra'), ix('Final do Cart'), ix('Categoria'), ix('Descri'), ix('Parcela'), ix('Valor (em R$)')];
  for (const l of lines.slice(1)) {
    if (!l.trim()) continue;
    const r = splitCSV(l, ';');
    if (!/^\d{2}\/\d{2}\/\d{4}/.test(r[iD] || '')) continue;
    const date = dmyToISO(r[iD]);
    const desc = (r[iDesc] || '').trim();
    const p = parcela((r[iP] || '').trim());
    out.push(rec({
      date, origem: 'C6 Cartão', meio: 'Cartão de crédito final ' + r[iF], cartao: r[iF],
      descricao: desc, nome: desc, valor: round2(-numBR(r[iV])), catBanco: (r[iC] || '').trim(),
      parcela: p ? `${p[0]}/${p[1]}` : '', mesRef: p ? ymAdd(ym(date), p[0] - 1) : ym(date), mesFatura: venc,
    }));
  }
  return out;
}

function nuconta(lines) {
  const out = [];
  for (const l of lines.slice(1)) {
    if (!l.trim()) continue;
    const r = splitCSV(l, ',');
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test((r[0] || '').trim())) continue;
    const date = dmyToISO(r[0]);
    const desc = r.slice(3).join(',').trim();
    const partes = desc.split(' - ').map((x) => x.trim());
    const nome = partes.length > 1 && /^(Transfer|Pagamento de boleto|Compra no d)/.test(desc) ? partes[1] : partes[0];
    const meio = desc.includes('Pix') ? 'Pix' : desc.includes('boleto') ? 'Boleto' : 'Conta corrente';
    out.push(rec({ date, origem: 'Nubank Conta', meio, descricao: desc, nome, valor: round2(numBR(r[1])), mesRef: ym(date), uid: (r[2] || '').trim() || null }));
  }
  return out;
}

function nufatura(lines, filename) {
  const venc = dateInName(filename);
  const out = [];
  for (const l of lines.slice(1)) {
    if (!l.trim()) continue;
    const r = splitCSV(l, ',');
    if (!/^\d{4}-\d{2}-\d{2}$/.test((r[0] || '').trim())) continue;
    const date = r[0].trim();
    const titulo = (r[1] || '').trim();
    const p = /parcela/i.test(titulo) ? parcela(titulo) : null;
    const base = titulo.replace(/\s*-\s*Parcela.*$/i, '');
    out.push(rec({
      date, origem: 'Nubank Cartão', meio: 'Cartão de crédito Nubank', descricao: titulo, nome: base,
      valor: round2(-numBR(r[2])), parcela: p ? `${p[0]}/${p[1]}` : '', mesRef: ym(date), mesFatura: venc,
    }));
  }
  return out;
}

export function parseText(text, filename = '') {
  const lines = text.split(/\r?\n/);
  const kind = detectKind(lines);
  if (!kind) return null;
  const fn = { c6conta, c6fatura, nuconta, nufatura }[kind];
  return { kind, recs: fn(lines, filename) };
}

// Chave de deduplicação: mesma chave + ordem dentro do arquivo = mesmo lançamento
export function recKey(r) {
  return r.uid ? `${r.origem}|${r.uid}` : `${r.origem}|${r.date}|${norm(r.descricao)}|${r.valor.toFixed(2)}|${r.parcela}`;
}

// Atribui ids determinísticos. Reimportar o mesmo arquivo (ou outro com período sobreposto) gera os mesmos ids.
export function assignIds(recs, filename) {
  const cont = new Map();
  return recs.map((r) => {
    const k = recKey(r);
    const n = cont.get(k) || 0;
    cont.set(k, n + 1);
    return { ...r, id: 'c' + hash(k + '#' + n), arquivo: filename, source: 'csv', nomeOrig: r.nome };
  });
}

// ---------- Apple Wallet (fila de texto gravada pelo Atalhos)
// Linha: AAAA-MM-DD HH:MM|valor|loja|cartão   (data pode vir em dd/mm/aaaa)
export function parseWalletText(text) {
  const out = [];
  const vistas = new Map(); // linhas idênticas (mesmo minuto, valor e loja) continuam sendo compras distintas
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const p = line.split('|').map((x) => x.trim());
    if (p.length < 3) continue;
    let date;
    const m1 = /(\d{4})-(\d{2})-(\d{2})/.exec(p[0]);
    const m2 = /(\d{2})\/(\d{2})\/(\d{4})/.exec(p[0]);
    if (m1) date = `${m1[1]}-${m1[2]}-${m1[3]}`;
    else if (m2) date = `${m2[3]}-${m2[2]}-${m2[1]}`;
    else continue;
    const valor = Math.abs(numBR(p[1]));
    if (!valor) continue;
    const ocorrencia = vistas.get(line) || 0;
    vistas.set(line, ocorrencia + 1);
    const loja = p[2] || 'Wallet';
    out.push(rec({
      date, origem: 'Wallet', meio: 'Apple Wallet' + (p[3] ? ' - ' + p[3] : ''), cartao: p[3] || '',
      descricao: loja, nome: titleCase(loja), valor: -round2(valor), mesRef: ym(date),
      id: 'w' + hash(line + '#' + ocorrencia), source: 'wallet', arquivo: 'wallet', nomeOrig: loja,
    }));
  }
  return out;
}
