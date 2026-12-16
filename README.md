# Finanças (PWA)

App de finanças pessoais que roda no iPhone como um aplicativo instalado. Não há servidor nem conta: **os dados ficam só
no aparelho** (IndexedDB). Este repositório contém apenas o código, sem nenhum dado financeiro.

## O que faz
- **Início**: meta de economia do mês (padrão R$ 1.800, editável), previsão de fechamento e “pode gastar R$ X por dia”.
- **Importar** CSV de extrato e fatura do C6 e do Nubank (reconhece o formato pelo conteúdo; períodos repetidos não duplicam).
- **Adicionar** gasto ou entrada à mão, com categoria sugerida.
- **Apple Wallet**: gastos por aproximação entram sozinhos pelo Atalhos do iOS (veja `atalho/COMO_CONFIGURAR_WALLET.md`; em inglês: `atalho/HOW_TO_SET_UP_WALLET.md`).
- **Categorização automática** por regras; ao corrigir uma categoria o app aprende a regra.
- **Análises**: mensal, receitas por fonte, gastos por categoria, formas de pagamento (crédito × débito × Pix…), maiores gastos, parcelas (quanto falta e até quando), gastos fixos, comprometimento
  dos próximos 12 meses e insights.
- **Clareza**: no Início, “de cada R$ 100 que entraram, para onde foi”, calendário do mês com o gasto variável de cada dia
  e método 50/30/20 (necessidades × desejos × futuro) com seu percentual real.
- **Rotina**: revisão mensal guiada de ~10 minutos, calendário de contas fixas com o dia de vencimento e assinaturas com
  custo anual (“ainda uso?”). Guia “Como usar para poupar” dentro do app.
- **Metas**: economia mensal (com “vale a partir de”), limites por categoria e objetivos com prazo.
- **Investimentos** (proativo): quanto você pode investir por mês (renda − fixos − parcelas − dia a dia), como dividir entre
  reserva de emergência, objetivos e longo prazo (com perfil conservador, moderado ou arrojado), “pague-se primeiro” no dia
  do salário, acompanhamento da reserva (6× gastos essenciais), pontos de atenção na carteira (rende menos que o CDI,
  poupança, limite do FGC, saldo desatualizado), rendimento acima da inflação e meta de longo prazo (ex.: R$ 100 mil) com o
  prazo em vários cenários. Sugestões educativas e genéricas por tipo de produto, sem indicar ativos específicos.
- **Backup** em JSON e exportação dos lançamentos em CSV.

## Publicar no GitHub Pages e instalar no iPhone
1. Em github.com, crie um repositório **público** (ex.: `financas-app`). O Pages gratuito exige repositório público;
   por isso o código não contém dados pessoais.
2. Neste diretório: `git remote add origin https://github.com/SEU-USUARIO/financas-app.git` e `git push -u origin main`.
3. No repositório: **Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save**.
4. Em ~1 minuto o app fica em `https://SEU-USUARIO.github.io/financas-app/`.
5. No iPhone, abra esse endereço no **Safari** → botão Compartilhar → **Adicionar à Tela de Início**.
6. Abra pelo ícone da Tela de Início (é essa a cópia instalada, com dados separados da aba do Safari).
7. Em **Ajustes**, informe seu nome e quem paga seu salário, importe os CSVs e (opcional) as regras de
   `config/regras_categorias.csv` do projeto Python.

Para atualizar o app depois de mudar o código: aumente `VERSION` em `sw.js`, faça `git push` e reabra o app.

## Rodar no computador
`python3 -m http.server 8000` dentro desta pasta e abra http://localhost:8000. Não há etapa de build nem dependências.

## Privacidade
Nada é enviado para fora do aparelho. Backup e exportação são arquivos que você mesmo guarda. Regras pessoais (seu nome,
empregador) ficam em Ajustes, no aparelho, e não no código.

## Estrutura
`js/parsers.js` leitura dos CSVs · `js/categorize.js` regras · `js/reconcile.js` conciliação Wallet × fatura ·
`js/analytics.js` análises · `js/goals.js` metas · `js/invest.js` rendimento e prazo da meta · `js/derive.js` cálculo do
estado · `js/pages/` telas · `sw.js` modo offline.
