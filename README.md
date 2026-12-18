# Alder & Sole

Resoleable leather and crepe footwear e-commerce storefront with an interactive 3D construction showcase, real-time US size inventory, multi-method checkout (bKash, Nagad, Cash on Delivery, Card), and a protected store administration portal.

## Storefront & Admin Features

- **Customer Storefront (`/`)**:
  - Browse silhouettes by category (`Runner`, `Court`, `Trail`, `Loafer`, `Boot`, `Slip-On`), search by material or colorway, sort by price, and inspect full sole and upper specifications.
  - Interactive **3D Construction Story** built with Three.js, React Three Fiber, and GSAP ScrollTrigger (`scrub: 1`) demonstrating the four resoleable footwear layers (`Upper`, `Cork Footbed`, `Leather Midsole`, `Gum Outsole`) with `prefers-reduced-motion` support and a static SVG fallback.
  - Real-time per-size US inventory (`US 7`–`US 12`) backed by SQLite.
  - Shopping bag checkout supporting **bKash**, **Nagad**, **Cash on Delivery (COD)**, and **Card**.
- **Store Admin Portal (`/admin`)**:
  - Protected administrator login (`POST /api/admin/login`).
  - Manually publish new shoes with custom photo uploads (`/uploads/*`) or image URLs, material specs, pricing, and per-size stock quantities.
  - Manage catalog inventory and remove discontinued silhouettes.
  - Private order & payment records dashboard with status management (`Confirmed`, `Pending COD`, `Packed`, `Shipped`, `Delivered`, `Cancelled`).

## Tech Stack

- **Frontend**: React 19, Vite 6, Tailwind CSS v4, Three.js, React Three Fiber v9, GSAP ScrollTrigger, Motion (`motion/react`), Lucide Icons
- **Backend**: Node.js 24 LTS, Express 5, `compression`
- **Database**: Built-in `node:sqlite` (`DatabaseSync`) with ACID transactions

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

## Environment Variables

- `PORT`: Server port (defaults to `3000`, set automatically by Azure App Service)
- `DB_PATH`: SQLite file path (defaults to `/home/data/alder-sole.db` on Azure)
- `UPLOADS_DIR`: Directory for admin-uploaded shoe images (defaults to `/home/data/uploads` on Azure)
- `ADMIN_PASSWORD`: Passcode for `/admin` store portal
- `TOKEN_SECRET`: Signing secret for admin session tokens

## Free-Tier Azure Deployment

Configured to run at **$0.00/month** on **Azure App Service (F1 Free Tier, Linux, Node 24 LTS)** with persistent storage on `/home/data`.
