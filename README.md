# GLX Calculator

Costing, pricing, discount and multi-currency quotation system (Next.js App Router + MongoDB).

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # checks the maths against the worked example (€37.00 cost, €94.35 price, €57.35 profit)
npm run build && npm start   # production
```

Settings live in `.env.local` (never commit it; `.gitignore` already excludes it). See `.env.example`.
In MongoDB Atlas, allow your computer's / server's IP under **Network Access**, or the app can't connect.

## Using it

- **Customer view** (default): dimensions, tape edges, quantity, discount (% or amount, two-way synced), currency switcher, original price, savings, final unit price and grand total. No costs or margins ever reach the browser in this mode; the server does the maths.
- **Admin drawer**: press **Ctrl + Shift + H** or click **Advanced Settings** (top right), then enter the 4-digit PIN.
  **The first PIN is `1234` (from `ADMIN_DEFAULT_PIN`). Change it in Admin → Company → Change admin PIN.**
  - *Costs & Labor*: sand paper rate, tape rate, tape measured by height × edges **or** full perimeter, manufacturer base, labor per item **or** per m², extra overheads (each per item or per m²).
  - *Pricing*: default markup (3×), max discount %, minimum profit margin warning, optional pricing tiers (e.g. Wholesale 2.2×).
  - *Currency*: base currency (changing it converts all costs and rates so prices stay the same), currencies table, locked custom rates, and **Fetch live rates** (open.er-api.com, updates only unlocked rates).
  - *Company*: name, address, phone, email, VAT no., logo and footer for the PDF; PIN change; rate change history.
  - While unlocked, an **Internal margin** box shows the cost split, net profit and margin, with a red warning under the profit floor.
- **Saved quotes**: search/filter, quote numbers `QT-2026-001`. Each quote stores a snapshot of the rates and exchange rate used, so later rate changes don't alter it. **PDF** shows only the customer prices.

## Collections

`SystemSettings`, `Quotes`, `RateHistoryLogs`, `Counters` (quote numbering), in the database named by `MONGODB_DB` (default `glx_calculator`).

## Formulas

1. Area m² = Length cm × Height cm ÷ 10,000 (fixes the `10,000 ÷ cm²` error in Book12.xlsx)
2. Sand paper = m² × rate; Tape = Height × edges × rate (or 2 × (L + H) × rate)
3. Unit cost = sand paper + tape + manufacturer base + labor + overheads
4. List price = unit cost × markup; Final = list − discount; Profit = final − unit cost
5. Display amount = base amount × exchange rate
