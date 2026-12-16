import { brl, esc, fmtDMY } from '../format.js';
import { top, lerNumero } from '../ui.js';
import { parseRulesCSV } from '../categorize.js';

export function render(S) {
  const st = S.settings, n = S.trans.length;
  const cob = S.d.cob || {};
  return top('Ajustes', '', false) +
    `<div class="grid2"><button class="sec" data-go="revisao">Revisão do mês</button><button class="sec" data-go="guia">Como poupar</button></div>
    <div class="card"><h3>Importar extratos e faturas (CSV)</h3>
      <div class="sub">C6 (conta e fatura) e Nubank (conta e fatura). Pode misturar arquivos e repetir períodos: o app não duplica.</div>
      <button class="block" id="impBtn" style="margin-top:10px">Escolher arquivos…</button>
      <input id="impFiles" type="file" accept=".csv,text/csv" multiple hidden>
      <div id="impRes" class="note"></div>
      ${Object.keys(cob).length ? `<div class="note">${Object.entries(cob).map(([o, c]) => `${esc(o)}: ${fmtDMY(c.ini)} a ${fmtDMY(c.fim)}`).join('<br>')}</div>` : ''}</div>

    <div class="card"><h3>Gastos da Apple Wallet</h3>
      <div class="sub">O Atalhos do iPhone grava cada pagamento por aproximação num arquivo do iCloud Drive. Toque abaixo e escolha esse arquivo: os gastos novos entram já categorizados.</div>
      <div class="row" style="gap:8px;margin-top:10px"><button id="walBtn" style="flex:1">Sincronizar Wallet</button><button class="sec" id="walPaste">Colar texto</button></div>
      <input id="walFile" type="file" accept=".txt,.csv,text/plain" hidden>
      <div id="walRes" class="note">Guia de configuração: pasta atalho/ do projeto (COMO_CONFIGURAR_WALLET.md).</div></div>

    <div class="card"><h3>Seus dados pessoais (só neste aparelho)</h3>
      <label class="f">Seu nome completo (para reconhecer transferências entre suas contas)<input id="titular" value="${esc(st.titular)}" placeholder="Como aparece nos extratos"></label>
      <label class="f">Quem paga seu salário (separe por vírgula)<input id="emp" value="${esc((st.empregadores || []).join(', '))}" placeholder="Nome do pagador como aparece no extrato"></label>
      <label class="f">Renda mensal de referência (R$)<input id="renda" inputmode="decimal" value="${st.rendaRef ? String(st.rendaRef).replace('.', ',') : ''}" placeholder="Ex.: salário mensal normal"></label>
      <div class="note">Informe um valor típico, sem 13º nem retroativos. Sem ele, a previsão do mês usa só o que já entrou e o orçamento sugerido fica zerado.</div>
      <button class="block" id="salvarPessoal" style="margin-top:8px">Salvar e recategorizar</button></div>

    <div class="card"><h3>Regras de categorização</h3>
      <div class="sub">${st.regrasImportadas.length} importadas · ${st.regrasAprendidas.length} aprendidas com suas correções.</div>
      <div class="row" style="gap:8px;margin-top:10px"><button class="sec" id="regImp" style="flex:1">Importar regras (CSV)</button>${st.regrasAprendidas.length ? '<button class="sec" id="regList">Ver aprendidas</button>' : ''}</div>
      <input id="regFile" type="file" accept=".csv,text/csv,text/plain" hidden>
      <div class="note">Formato: padrao;categoria;tipo;nome (o mesmo de config/regras_categorias.csv). A primeira regra que casar vence; as aprendidas têm prioridade.</div></div>

    <div class="card"><h3>Backup</h3><div class="sub">${n} lançamentos guardados neste aparelho.</div>
      <div class="grid2" style="margin-top:10px"><button class="sec" id="bkExp">Exportar backup</button><button class="sec" id="bkImp">Restaurar backup</button></div>
      <button class="sec block" id="csvExp" style="margin-top:8px">Exportar lançamentos (CSV)</button>
      <input id="bkFile" type="file" accept=".json,application/json" hidden></div>

    <div class="card"><h3>Apagar tudo</h3><div class="sub">Remove todos os lançamentos e configurações deste aparelho.</div>
      <button class="danger block" id="wipe" style="margin-top:10px">Apagar todos os dados</button></div>
    <div class="note" style="text-align:center">Finanças · versão 1.0 · nenhum dado sai do seu iPhone</div>`;
}

const baixar = (nome, conteudo, tipo) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

export function bind(view, S, act) {
  const $ = (id) => view.querySelector('#' + id);

  $('impBtn').onclick = () => $('impFiles').click();
  $('impFiles').onchange = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    $('impRes').textContent = 'Importando…';
    const r = await act.importFiles(files);
    const msg = (r.resumo.map((x) => `${x.nome}: ${x.novos} novos de ${x.total}`).join(' · ')) + (r.naoReconhecidos.length ? ` · não reconhecidos: ${r.naoReconhecidos.join(', ')}` : '') + (r.conciliados ? ` · ${r.conciliados} conciliados com gastos já registrados` : '');
    act.toast(`${r.novos} lançamentos novos`);
    const res = view.querySelector('#impRes');
    if (res) res.textContent = msg;
  };

  const sync = async (texto) => {
    const r = await act.syncWallet(texto);
    act.toast(r.novos ? `${r.novos} gastos da Wallet registrados` : 'Nada novo na Wallet');
    const el = view.querySelector('#walRes');
    if (el) el.textContent = `${r.lidos} linhas lidas · ${r.novos} novas · ${r.repetidos} já importadas${r.jaNoBanco ? ` · ${r.jaNoBanco} já constavam nos extratos` : ''}`;
  };
  $('walBtn').onclick = () => $('walFile').click();
  $('walFile').onchange = async (e) => { const f = e.target.files[0]; if (f) await sync(await f.text()); };
  $('walPaste').onclick = () => {
    const sh = act.modal(`<h3>Colar gastos da Wallet</h3><div class="note">Uma linha por gasto: AAAA-MM-DD HH:MM|valor|loja|cartão</div><textarea id="wt" rows="6" placeholder="2026-12-15 13:02|42,90|Cinemark|Cartão C6"></textarea><button class="block" id="wo" style="margin-top:10px">Registrar</button>`);
    sh.querySelector('#wo').onclick = async () => { const t = sh.querySelector('#wt').value; act.closeModal(); await sync(t); };
  };

  $('salvarPessoal').onclick = async () => {
    const renda = lerNumero($('renda').value);
    await act.saveSettings({ titular: $('titular').value.trim(), empregadores: $('emp').value.split(',').map((x) => x.trim()).filter(Boolean), rendaRef: Number.isFinite(renda) && renda > 0 ? renda : null }, true);
    act.toast('Salvo e recategorizado');
  };

  $('regImp').onclick = () => $('regFile').click();
  $('regFile').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const regras = parseRulesCSV(await f.text());
    if (!regras.length) return act.toast('Nenhuma regra válida no arquivo');
    await act.saveSettings({ regrasImportadas: regras }, true);
    act.toast(`${regras.length} regras importadas e aplicadas`);
  };
  const lst = view.querySelector('#regList');
  if (lst) lst.onclick = () => {
    const sh = act.modal(`<h3>Regras aprendidas</h3>${S.settings.regrasAprendidas.map((r, i) => `<div class="item" style="cursor:default"><div class="main"><div class="t">${esc(r.padrao)}</div><div class="s">→ ${esc(r.cat)}</div></div><button class="small danger" data-i="${i}">Remover</button></div>`).join('')}`);
    sh.onclick = async (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      act.closeModal();
      await act.saveSettings({ regrasAprendidas: S.settings.regrasAprendidas.filter((_, i) => i !== +b.dataset.i) }, true);
    };
  };

  $('bkExp').onclick = async () => baixar(`financas-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await act.exportAll()), 'application/json');
  $('bkImp').onclick = () => $('bkFile').click();
  $('bkFile').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f || !confirm('Restaurar o backup substitui os dados atuais. Continuar?')) return;
    try { await act.importAll(JSON.parse(await f.text())); act.toast('Backup restaurado'); } catch (err) { act.toast('Backup inválido'); }
  };
  $('csvExp').onclick = () => {
    const linhas = [['data', 'origem', 'estabelecimento', 'descricao', 'categoria', 'tipo', 'valor', 'parcela'].join(';')]
      .concat(S.trans.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map((t) => [t.date, t.origem, t.nome, t.descricao, t.cat, t.tipo, String(t.valor).replace('.', ','), t.parcela].map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')));
    baixar('lancamentos.csv', '﻿' + linhas.join('\n'), 'text/csv');
  };
  $('wipe').onclick = () => { if (confirm('Apagar TODOS os dados deste aparelho? Isso não pode ser desfeito.') && confirm('Tem certeza? Exporte um backup antes se quiser guardar.')) act.wipe(); };
}
