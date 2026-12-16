# Registrar gastos da Apple Wallet automaticamente

*English version: [HOW_TO_SET_UP_WALLET.md](HOW_TO_SET_UP_WALLET.md)*

Cada pagamento por aproximação feito na Apple Wallet dispara uma automação do app **Atalhos** que grava uma linha
num arquivo do iCloud Drive. No app **Finanças**, o botão **Ajustes → Sincronizar Wallet** lê esse arquivo e registra
os gastos novos, já categorizados. Gastos repetidos não duplicam, e quando a fatura chega o app junta o gasto da
Wallet com o lançamento da fatura (mesmo valor, datas próximas).

> Funciona só no iPhone, com cartões adicionados à Apple Wallet. Compras no app/site do banco ou com o cartão físico
> não passam pela Wallet: para elas, use **Adicionar** no app ou importe a fatura.

## 1. Criar a automação (uma vez só, uns 3 minutos)

1. Abra o app **Atalhos** → aba **Automação** → **+** → **Criar Automação Pessoal**.
2. Escolha **Transação**.
3. Em **Cartão**, selecione os cartões que você quer acompanhar (ou todos). Em **Categoria**, deixe tudo marcado.
4. Toque em **Seguinte** → **Adicionar Ação**.
5. Procure **Adicionar ao Arquivo** (*Append to File*) e configure:
   - **Arquivo**: a pasta `Atalhos` do iCloud Drive, arquivo `financas_wallet.txt`
     (se pedir, crie o arquivo escolhendo o destino).
   - **Texto**, nesta ordem e com a barra vertical `|` entre os campos:

     ```
     [Data Atual] | [Valor] | [Comerciante] | [Cartão]
     ```

     - `[Data Atual]`: toque na variável, escolha **Formato de Data → Personalizado** e use `yyyy-MM-dd HH:mm`.
     - `[Valor]`, `[Comerciante]` e `[Cartão]`: toque no campo de texto, escolha **Entrada de Atalho** (a transação) e,
       em cada variável, a propriedade **Valor** (*Amount*), **Comerciante** (*Merchant*) e **Cartão ou Passe**
       (*Card or Pass*). Os nomes exatos mudam um pouco entre versões do iOS.
   - Ligue **Criar Nova Linha** (*Make New Line*).
6. (Opcional) Adicione **Mostrar Notificação** com o texto `Gasto registrado: [Valor] em [Comerciante]`.
7. Toque em **Seguinte**, **desligue “Perguntar Antes de Executar”** e confirme com **Concluir**.

## 2. Como fica o arquivo

Uma linha por pagamento:

```
2026-12-15 13:02|42,90|Cinemark|Cartão C6
2026-12-15 19:40|R$ 18,50|Padaria Central|Nubank
```

O app aceita valor com ou sem `R$`, com vírgula ou ponto. Linhas começando com `#` são ignoradas.

## 3. Sincronizar no app

**Finanças → Ajustes → Sincronizar Wallet** → escolha `financas_wallet.txt` (pasta Atalhos do iCloud Drive).
O iOS não deixa um app web ler arquivos sozinho, por isso é um toque e a escolha do arquivo. Dá para sincronizar a
qualquer momento; o que já foi importado é ignorado.

Alternativa sem arquivo: **Colar texto** (copie as linhas do arquivo e cole).

## Se algo não funcionar

- **Nada é gravado**: confirme que “Perguntar antes de executar” está desligado e que o cartão está marcado na automação.
- **Aparecem linhas, mas o app diz “0 novas”**: o formato de data não está como `yyyy-MM-dd HH:mm`, ou faltam as barras `|`.
- **Gastos na categoria “Outros (revisar)”**: toque no lançamento, escolha a categoria e deixe marcado “Sempre
  categorizar”; o app aprende e usa daí para frente.
