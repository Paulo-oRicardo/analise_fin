# Logging Apple Wallet purchases automatically

*Versão em português: [COMO_CONFIGURAR_WALLET.md](COMO_CONFIGURAR_WALLET.md)*

Every tap-to-pay purchase made with Apple Wallet triggers a **Shortcuts** automation that appends one line to a file
in iCloud Drive. In the **Finanças** app, the **Ajustes → Sincronizar Wallet** button (*Settings → Sync Wallet*) reads that
file and records the new purchases, already categorized. Purchases are never imported twice. When the card statement
arrives later, the app merges the Wallet purchase with the statement entry (same amount, close dates), so nothing is
counted twice.

> This only works on iPhone, with cards added to Apple Wallet. Purchases made in a bank app, on a website or with the
> physical card don't go through Wallet: record those with **Adicionar** (*Add*) in the app, or import the statement.

## 1. Create the automation (one time, about 3 minutes)

1. Open the **Shortcuts** app → **Automation** tab → **+** → **Create Personal Automation**.
2. Choose **Transaction**.
3. Under **Card**, select the cards you want to track (or all of them). Under **Category**, leave everything selected.
4. Tap **Next** → **Add Action**.
5. Search for **Append to File** and set it up:
   - **File**: the `Shortcuts` folder in iCloud Drive, file name `financas_wallet.txt`
     (if asked, create the file by choosing the destination).
   - **Text**, in this order, with a vertical bar `|` between fields:

     ```
     [Current Date] | [Amount] | [Merchant] | [Card]
     ```

     - `[Current Date]`: tap the variable, choose **Date Format → Custom** and enter `yyyy-MM-dd HH:mm`.
     - `[Amount]`, `[Merchant]` and `[Card]`: tap the text field, choose **Shortcut Input** (the transaction) and, for each
       variable, pick the property **Amount**, **Merchant** and **Card or Pass**. Exact names vary slightly between iOS
       versions.
   - Turn on **Make New Line**.
6. (Optional) Add **Show Notification** with the text `Purchase logged: [Amount] at [Merchant]`.
7. Tap **Next**, **turn off “Ask Before Running”**, and confirm with **Done**.

## 2. What the file looks like

One line per purchase:

```
2026-12-15 13:02|42,90|Cinemark|C6 Card
2026-12-15 19:40|R$ 18,50|Padaria Central|Nubank
```

The app accepts the amount with or without `R$`, using either a comma or a period as the decimal separator. Lines
starting with `#` are ignored.

## 3. Sync in the app

**Finanças → Ajustes → Sincronizar Wallet** (*Settings → Sync Wallet*) → pick `financas_wallet.txt` (Shortcuts folder in
iCloud Drive). iOS doesn't let a web app read files on its own, so syncing takes one tap plus picking the file. You can
sync at any time; anything already imported is skipped.

Alternative without a file: **Colar texto** (*Paste text*). Copy the lines from the file and paste them.

## Troubleshooting

- **Nothing gets written**: check that “Ask Before Running” is off and that the card is selected in the automation.
- **Lines appear, but the app says “0 novas” (0 new)**: the date format isn't `yyyy-MM-dd HH:mm`, or the `|` separators
  are missing.
- **Purchases land in “Outros (revisar)” (Other – review)**: tap the entry, choose the category and keep
  “Sempre categorizar” (*Always categorize*) checked. The app learns the rule and uses it from then on.

## App terms (Portuguese → English)

| In the app | Meaning |
|---|---|
| Ajustes | Settings |
| Sincronizar Wallet | Sync Wallet |
| Colar texto | Paste text |
| Adicionar | Add |
| Lançamentos | Transactions |
| Sempre categorizar | Always categorize |
| Outros (revisar) | Other (review) |
