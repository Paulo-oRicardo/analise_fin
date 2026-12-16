import { esc, todayISO } from '../format.js';
import { top, options, lerNumero, categorias } from '../ui.js';

const FORMAS = ['Cartão de crédito', 'Cartão de débito', 'Pix', 'Dinheiro', 'Apple Pay / Wallet', 'Boleto', 'Outro'];

export function render(S, params) {
  const v = params.valor || '', loja = params.loja || '';
  return top('Adicionar', 'Registre um gasto ou uma entrada', false) +
    `<form class="card" id="f" autocomplete="off">
      <div class="seg" id="tipo"><button type="button" class="on" data-v="Despesa">Gasto</button><button type="button" data-v="Receita">Entrada</button></div>
      <label class="f">Valor (R$)<input id="valor" inputmode="decimal" placeholder="0,00" value="${esc(v)}" style="font-size:28px;font-weight:700" required></label>
      <label class="f">Onde / o quê<input id="loja" placeholder="Ex.: Padaria, Uber, Mercado…" value="${esc(loja)}" required></label>
      <label class="f">Categoria <span id="sug" class="muted" style="text-transform:none;font-weight:400"></span><select id="cat"></select></label>
      <div class="grid2"><label class="f">Data<input id="data" type="date" value="${todayISO()}" required></label>
      <label class="f">Forma<select id="forma">${options(FORMAS, 'Cartão de crédito')}</select></label></div>
      <label class="f">Parcelas<input id="parc" type="number" min="1" max="48" value="1" inputmode="numeric"></label>
      <button class="block" style="margin-top:16px" type="submit">Salvar</button>
    </form>
    <div class="note">Quando a fatura ou o extrato chegar, o app reconhece este lançamento (mesmo valor, datas próximas) e junta os dois, sem contar em dobro.</div>`;
}

export function bind(view, S, act) {
  const $ = (id) => view.querySelector('#' + id);
  let tipo = 'Despesa', catEscolhida = '';
  const cats = categorias(S);
  const preencherCats = (sugerida) => {
    $('cat').innerHTML = options(cats, catEscolhida || sugerida);
    $('sug').textContent = sugerida && !catEscolhida ? `(sugerida: ${sugerida})` : '';
  };
  const sugerir = () => {
    const val = lerNumero($('valor').value);
    const s = act.suggest($('loja').value, tipo === 'Receita' ? 1 : -1);
    preencherCats($('loja').value.trim().length > 1 ? s.cat : tipo === 'Receita' ? 'Outras receitas' : 'Outros (revisar)');
    return val;
  };
  preencherCats('');
  sugerir();
  $('tipo').onclick = (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    tipo = b.dataset.v;
    view.querySelectorAll('#tipo button').forEach((x) => x.classList.toggle('on', x === b));
    sugerir();
  };
  $('loja').oninput = sugerir;
  $('cat').onchange = (e) => { catEscolhida = e.target.value; $('sug').textContent = ''; };
  $('f').onsubmit = async (e) => {
    e.preventDefault();
    const valor = lerNumero($('valor').value);
    if (!Number.isFinite(valor) || valor <= 0) return act.toast('Informe um valor maior que zero');
    const t = await act.addTx({ valor, tipo, loja: $('loja').value.trim(), date: $('data').value, forma: $('forma').value, cat: $('cat').value, parcelas: Math.max(1, +$('parc').value || 1) });
    act.toast(`${tipo === 'Receita' ? 'Entrada' : 'Gasto'} registrado em ${t.cat}`);
    act.go('lancamentos');
  };
}
