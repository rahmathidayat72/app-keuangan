# Keuangan Keluarga: Family Finance Tracker

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Telegram](https://img.shields.io/badge/Telegram_Bot-26A5E4?style=flat-square&logo=telegram&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)

A personal and family finance app with two front doors: a **Telegram bot** for recording transactions in seconds, and a **web dashboard** for budgets, savings goals, and reports. The bot uses AI to turn a plain-text message or a photo of a receipt into a transaction.

## Features

- **Telegram bot input**: send a message like "makan siang 35rb" or a receipt photo; AI extracts the amount, category, and wallet, then asks you to confirm
- **Household workspaces**: one shared space per family, with admin and member roles
- **Wallets & categories**: track balances across multiple wallets (for example cash, bank, and e-wallet)
- **Pockets (budget envelopes)**: set a budget per category and watch how much is used in real time
- **Savings goals**: set targets and record contributions
- **Dashboard & charts**: income vs. expense and pocket progress
- **Reports**: weekly and monthly recaps sent through Telegram, plus Excel export
- **Data safety**: soft delete with a trash bin for restoring data, and an activity log as an audit trail

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling & charts | Tailwind CSS v4, Recharts |
| Database | PostgreSQL with Prisma ORM |
| Auth | NextAuth.js (Google sign-in and credentials) |
| Telegram bot | grammY (webhook mode) |
| AI | Google Gemini, with OpenRouter as a fallback, for text and receipt parsing |
| Export | ExcelJS |

## Repository layout

```text
├── app-web/        # Next.js app: dashboard, API routes, Telegram webhook, Prisma schema
│   ├── prisma/     # schema.prisma and migrations
│   └── src/
│       ├── app/    # Pages (dashboard, login) and API routes
│       └── lib/    # AI parsers, bot handlers, reports, domain logic
├── design/         # UI reference used for the dashboard design
└── rancangan_awal  # Initial product idea (Indonesian)
```

## Getting started

1. Install dependencies:
   ```bash
   cd app-web
   npm install
   ```
2. Create `app-web/.env` with your own values:
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/keuangan"
   NEXTAUTH_SECRET="random-long-string"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   GOOGLE_CLIENT_ID=""
   GOOGLE_CLIENT_SECRET=""
   TELEGRAM_BOT_TOKEN=""
   TELEGRAM_WEBHOOK_SECRET=""
   GEMINI_API_KEY=""
   OPENROUTER_API_KEY=""
   ```
3. Apply the database migrations and start the dev server:
   ```bash
   npx prisma migrate deploy
   npm run dev
   ```
   Open `http://localhost:3000`.
4. To use the bot, point your Telegram bot's webhook at `<your-public-url>/api/telegram/webhook`.

---

## 🇮🇩 Ringkasan

Aplikasi pencatatan keuangan pribadi dan keluarga. Transaksi bisa dicatat lewat **bot Telegram**, cukup dengan mengetik pesan atau mengirim foto struk, dan AI akan membaca nominal, kategori, serta dompetnya. **Dashboard web** dipakai untuk mengelola dompet, kantong anggaran per kategori, target tabungan, grafik pemasukan dan pengeluaran, serta ekspor laporan ke Excel. Bot juga mengirim rekap mingguan dan bulanan. Dibangun dengan Next.js, Prisma, PostgreSQL, grammY, dan Google Gemini.
