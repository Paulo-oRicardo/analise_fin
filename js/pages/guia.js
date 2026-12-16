import { brl, brl0, esc, ymLabelLong, ym } from '../format.js';
import { top } from '../ui.js';
import { metaFor } from '../goals.js';

const passo = (n, titulo, corpo) => `<div class="step"><div class="n">${n}</div><div style="flex:1"><div style="font-weight:700">${titulo}</div><div class="sub" style="font-size:14px;margin-top:2px">${corpo}</div></div></div>`;

export function render(S) {
  const d = S.d, vazio = d.vazio;
  const meta = metaFor(S.metaHist, ym(d.hoje));
  const rs = vazio ? null : d.reserva;
  const reservaTxt = rs && rs.essenciais > 0
    ? `Em ${ymLabelLong(d.mesBase)}, seus gastos essenciais (necessidades) foram <b>${brl0(rs.essenciais)}</b>: uma reserva de 6 meses seria <b>${brl0(rs.alvo)}</b>. Para quem é CLT, 6 meses é a referência; autônomos costumam guardar de 9 a 12.`
    : 'A referência é guardar 6 meses dos seus gastos essenciais (moradia, contas, mercado, transporte, saúde). Autônomos costumam guardar de 9 a 12 meses.';
  return top('Como usar para poupar', 'Um passo de cada vez', false) +
    `<div class="card"><div class="sub" style="font-size:14px">Não precisa ser perfeito. O que mais funciona é <b>ver para onde o dinheiro vai</b> e <b>separar a economia antes de gastar</b>. O app faz a parte chata; você decide.</div></div>
    <div class="card tight">
      ${passo(1, 'Primeira semana: junte os dados', 'Em Ajustes, importe os extratos e faturas e informe sua renda mensal (sem 13º nem retroativos). Depois abra Lançamentos → Revisar e categorize o que o app não reconheceu. Ele aprende e não pergunta de novo.')}
      ${passo(2, 'Olhe o mês inteiro, não gasto por gasto', 'No Início, escolha o mês e veja <b>Entrou, Saiu e Sobrou</b>. O card “De cada R$ 100” mostra para onde foi cada real, e o calendário mostra os dias em que você gastou do dia a dia.')}
      ${passo(3, 'Compare com o método 50/30/20', 'Em Análises → 50/30/20, veja quanto da renda vai para necessidades, desejos e futuro. É uma bússola, não uma regra: com imóvel financiado, as necessidades passam de 50% e tudo bem. O que importa é saber o número.')}
      ${passo(4, 'Pague-se primeiro', `No dia em que o salário cai, <b>aplique a meta antes de gastar</b>${meta ? ` (hoje ${brl0(meta)} por mês)` : ''}. O que sobra é o que você tem para viver no mês. Quem espera sobrar para guardar, em geral não guarda. Se der para automatizar no banco, melhor ainda.`)}
      ${passo(5, 'Monte a reserva de emergência primeiro', reservaTxt)}
      ${passo(6, 'Conheça seus fixos e assinaturas', 'Em Análises → Fixos, veja quanto custam as contas fixas e em que dia vencem. Em Assinaturas, marque “uso” ou “cancelar”: o app mostra quanto cada uma custa por ano.')}
      ${passo(7, 'Escolha só 1 ou 2 limites', 'Em Metas, defina um teto mensal para as categorias que mais pesam (por exemplo restaurantes ou delivery). Poucos limites que você cumpre valem mais do que muitos que você ignora.')}
      ${passo(8, 'Espere 72 horas antes de compras grandes', 'Para compra não essencial, espere 3 dias. Se a vontade passar, você economizou; se continuar, compre sem culpa. Registre depois em Adicionar.')}
      ${passo(9, 'Faça a revisão mensal', 'Nos primeiros dias do mês, o Início chama você para a <b>Revisão</b>: confere os dados, mostra o que subiu, a meta e as assinaturas, e pede um limite para o mês novo. Leva uns 10 minutos.')}
    </div>
    <div class="card"><h3>Como ler cada tela</h3>
      <div class="note"><b>Início:</b> o mês em resumo e a previsão até o fim do mês.<br><b>Análises:</b> detalhes por receita, gasto, categoria, forma de pagamento, parcelas e fixos.<br><b>Metas:</b> economia mensal, limites e objetivos.<br><b>Investir:</b> quanto você já tem e em quanto tempo chega na meta de longo prazo.</div></div>
    <div class="row" style="gap:8px"><button class="sec" style="flex:1" data-go="revisao">Abrir a revisão do mês</button><button style="flex:1" data-go="inicio">Ir para o Início</button></div>
    <div class="note" style="margin-top:12px">Referências: método 50/30/20 (Elizabeth Warren), “pague-se primeiro”, reserva de 3 a 12 meses de gastos essenciais conforme o tipo de renda, e a regra das 72 horas contra compras por impulso.</div>`;
}

export function bind() {}
