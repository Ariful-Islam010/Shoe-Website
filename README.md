# Alder & Sole

Architectural footwear storefront with an integrated member wallet, instant dummy peer-to-peer transfers, real-time inventory management, and persistent order history backed by SQLite.

## Overview

Alder & Sole is built as a full-stack Node.js and React application designed around a unified warm-stone visual system and restrained, physics-based UI motion. All product stock, member wallet balances, peer transfers, and order records persist reliably across server restarts using Node's built-in `node:sqlite` database engine.

### Core Features

- **Footwear Catalog**: Filter by silhouette category (`Runner`, `Court`, `Trail`, `Loafer`, `Boot`, `Slip-On`), search by material or colorway, sort by price, and inspect full construction specifications (`upper`, `outsole`, `drop`, `weight`).
- **Live Size Inventory**: Each shoe tracks per-size US stock (`US 7`–`US 12`) in SQLite. Stock decrements atomically at checkout and restores automatically upon order cancellation.
- **Member Wallet & Dummy Money Transfers**:
  - Top up demo wallet funds (`+$100`, `+$250`, `+$500`).
  - Send dummy money to quick peer contacts (`@nadia`, `@rafi`, `@sara`) or create new `@handle` recipients on the fly.
  - Real-time transaction ledger recording every deposit, peer transfer, store purchase, and refund with unique reference codes.
- **Bag & Dual-Mode Checkout**: Pay directly using the Alder Member Wallet balance or via a safe Dummy Card (`•••• 4242`) flow.
- **Order History & Refunds**: View persisted orders with itemized breakdowns and one-click cancellation with automatic stock restoration and wallet refund.

## Tech Stack

- **Frontend**: React 19, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons
- **Backend**: Node.js 24 LTS, Express 5, `compression`
- **Database**: Built-in `node:sqlite` (`DatabaseSync`) with ACID transactions (`BEGIN IMMEDIATE` / `COMMIT`)

## Project Structure

```text
├── client/
│   ├── index.html
│   ├── vite.config.js
│   ├── public/images/       # Studio product photography
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── lib/format.js
│       └── components/
│           ├── BagDrawer.jsx
│           ├── MotionPrimitives.jsx
│           ├── OrdersSection.jsx
│           ├── ShoeCard.jsx
│           ├── ShoeDetailModal.jsx
│           └── WalletSection.jsx
├── server/
│   ├── db.js                # SQLite schema, seed data, and transaction helper
│   ├── index.js             # Express API and static SPA server
│   ├── dev.js               # Concurrent local dev runner
│   └── verify.js            # Automated API & database test suite
└── package.json
```

## Local Development

**Prerequisites**: Node.js `>=22.0.0` (Node 24 LTS recommended).

```bash
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- Backend API server: `http://localhost:3001`

### Production Build & Verification

```bash
npm run build
npm run verify
npm start
```

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service and SQLite database health check |
| `GET` | `/api/shoes` | List shoes with live per-size stock |
| `GET` | `/api/wallet` | Primary wallet, peer balances, and transaction ledger |
| `POST` | `/api/wallet/topup` | Deposit dummy funds (`$5`–`$2,000`) |
| `POST` | `/api/wallet/send` | Atomic peer-to-peer dummy money transfer |
| `GET` | `/api/orders` | List persisted orders with line items |
| `POST` | `/api/orders` | Create order, decrement size stock, and process payment |
| `POST` | `/api/orders/:orderNumber/cancel` | Cancel order, restore stock, and refund wallet |

## Free-Tier Azure Deployment

Designed to run at **$0.00/month** on **Azure App Service (F1 Free Tier, Linux, Node 24 LTS)** with persistent SQLite storage mapped to `/home/data/alder-sole.db`.

Required App Settings on Azure:

- `NODE_ENV=production`
- `DB_PATH=/home/data/alder-sole.db`
- `WEBSITES_ENABLE_APP_SERVICE_STORAGE=true`
