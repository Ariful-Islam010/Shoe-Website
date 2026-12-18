# Alder & Sole

Resoleable leather and crepe footwear storefront with full-stack inventory tracking, multi-method checkout (bKash, Nagad, Cash on Delivery, Card, and Member Wallet), and peer store-credit transfers.

## Overview

Alder & Sole is built as a full-stack Node.js and React e-commerce application designed around a unified warm-stone visual system and restrained, physics-based UI motion. Product inventory by US size, member wallet balances, store-credit transfers, and customer orders persist across restarts using Node's built-in `node:sqlite` engine.

### Core Features

- **Footwear Catalog**: Filter by silhouette category (`Runner`, `Court`, `Trail`, `Loafer`, `Boot`, `Slip-On`), search by material or colorway, sort by price, and inspect full construction specifications (`upper`, `outsole`, `drop`, `weight`).
- **Live Size Inventory**: Each shoe tracks per-size US stock (`US 7`–`US 12`). Stock decrements atomically at checkout and restores automatically upon order cancellation.
- **Checkout Payment Methods**:
  - **bKash**: Mobile wallet payment with bKash number verification.
  - **Nagad**: Mobile wallet payment with Nagad number verification.
  - **Cash on Delivery (COD)**: Pay upon courier delivery.
  - **Card**: Visa / Mastercard payment option.
  - **Member Wallet**: Instant checkout using store wallet balance.
- **Member Wallet & Gift Transfers**: Top up balance via bKash, Nagad, or Card and send instant store credit to connected members (`@handle`).
- **Order Tracking & Cancellation**: View itemized order history with payment details, delivery status, and one-click order cancellation with automatic stock restoration and wallet refund.

## Tech Stack

- **Frontend**: React 19, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons
- **Backend**: Node.js 24 LTS, Express 5, `compression`
- **Database**: Built-in `node:sqlite` (`DatabaseSync`) with ACID transactions (`BEGIN IMMEDIATE` / `COMMIT`)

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
| `GET` | `/api/health` | Service and catalog health check |
| `GET` | `/api/shoes` | List shoes with live per-size stock |
| `GET` | `/api/wallet` | Member wallet, contacts, and account activity |
| `POST` | `/api/wallet/topup` | Deposit funds (`$5`–`$2,000`) |
| `POST` | `/api/wallet/send` | Atomic member-to-member store credit transfer |
| `GET` | `/api/orders` | List orders with line items and payment details |
| `POST` | `/api/orders` | Place order (`bkash`, `nagad`, `cod`, `card`, `wallet`) |
| `POST` | `/api/orders/:orderNumber/cancel` | Cancel order, restore stock, and refund wallet |

## Free-Tier Azure Deployment

Configured to run at **$0.00/month** on **Azure App Service (F1 Free Tier, Linux, Node 24 LTS)** with persistent SQLite storage mapped to `/home/data/alder-sole.db`.

Required App Settings on Azure:

- `NODE_ENV=production`
- `DB_PATH=/home/data/alder-sole.db`
- `WEBSITES_ENABLE_APP_SERVICE_STORAGE=true`
