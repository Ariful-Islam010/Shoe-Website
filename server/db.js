import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DB_DIR = process.env.WEBSITE_SITE_NAME
  ? '/home/data'
  : path.resolve(process.cwd(), 'data');

const DB_PATH = process.env.DB_PATH || path.join(DEFAULT_DB_DIR, 'alder-sole.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

// DELETE journal mode is reliable on Azure App Service persistent volumes
db.exec(`
  PRAGMA journal_mode = DELETE;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
`);

export function getDbPath() {
  return DB_PATH;
}

export function runInTransaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors if connection already rolled back
    }
    throw err;
  }
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS shoes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price_cents INTEGER NOT NULL,
      colorway TEXT NOT NULL,
      upper_material TEXT NOT NULL,
      outsole TEXT NOT NULL,
      drop_mm INTEGER NOT NULL,
      weight_g INTEGER NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shoe_sizes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shoe_id INTEGER NOT NULL REFERENCES shoes(id) ON DELETE CASCADE,
      size_label TEXT NOT NULL,
      stock INTEGER NOT NULL CHECK (stock >= 0),
      UNIQUE(shoe_id, size_label)
    );

    CREATE TABLE IF NOT EXISTS wallets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      handle TEXT NOT NULL UNIQUE,
      owner_name TEXT NOT NULL,
      account_number TEXT NOT NULL UNIQUE,
      balance_cents INTEGER NOT NULL CHECK (balance_cents >= 0),
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wallet_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_code TEXT NOT NULL UNIQUE,
      tx_type TEXT NOT NULL CHECK (tx_type IN ('send', 'topup', 'purchase', 'refund')),
      from_wallet_id INTEGER REFERENCES wallets(id),
      to_wallet_id INTEGER REFERENCES wallets(id),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      shipping_address TEXT NOT NULL,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('bkash', 'nagad', 'cod', 'card', 'wallet')),
      payment_reference TEXT NOT NULL DEFAULT '',
      wallet_id INTEGER REFERENCES wallets(id),
      subtotal_cents INTEGER NOT NULL,
      shipping_cents INTEGER NOT NULL,
      total_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      shoe_id INTEGER NOT NULL REFERENCES shoes(id),
      shoe_name TEXT NOT NULL,
      size_label TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price_cents INTEGER NOT NULL
    );
  `);

  migrateExistingOrdersIfNeeded();

  const existingShoes = db.prepare('SELECT COUNT(*) AS count FROM shoes').get();
  if (existingShoes.count === 0) {
    seedInitialData();
  }
}

function migrateExistingOrdersIfNeeded() {
  const tableRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
    .get();

  if (!tableRow || !tableRow.sql) return;

  const needsMigration =
    !tableRow.sql.includes("'bkash'") || !tableRow.sql.includes('customer_phone');

  if (needsMigration) {
    db.exec('PRAGMA foreign_keys = OFF;');
    try {
      runInTransaction(() => {
        db.exec(`
          CREATE TABLE orders_v2 (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_number TEXT NOT NULL UNIQUE,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            customer_phone TEXT NOT NULL DEFAULT '',
            shipping_address TEXT NOT NULL,
            payment_method TEXT NOT NULL CHECK (payment_method IN ('bkash', 'nagad', 'cod', 'card', 'wallet')),
            payment_reference TEXT NOT NULL DEFAULT '',
            wallet_id INTEGER REFERENCES wallets(id),
            subtotal_cents INTEGER NOT NULL,
            shipping_cents INTEGER NOT NULL,
            total_cents INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'confirmed',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          INSERT INTO orders_v2 (
            id, order_number, customer_name, customer_email, customer_phone,
            shipping_address, payment_method, payment_reference, wallet_id,
            subtotal_cents, shipping_cents, total_cents, status, created_at
          )
          SELECT
            id,
            order_number,
            CASE WHEN customer_name = 'Demo Member' THEN 'Ariful Islam' ELSE customer_name END,
            CASE WHEN customer_email = 'member@alderandsole.example' THEN 'ariful@alderandsole.com' ELSE customer_email END,
            '+880 1711-000412',
            shipping_address,
            CASE WHEN payment_method = 'dummy_card' THEN 'card' ELSE payment_method END,
            CASE WHEN payment_method = 'wallet' THEN '@you' ELSE 'Card · 4242' END,
            wallet_id,
            subtotal_cents,
            shipping_cents,
            total_cents,
            status,
            created_at
          FROM orders;

          CREATE TABLE order_items_v2 (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL REFERENCES orders_v2(id) ON DELETE CASCADE,
            shoe_id INTEGER NOT NULL REFERENCES shoes(id),
            shoe_name TEXT NOT NULL,
            size_label TEXT NOT NULL,
            quantity INTEGER NOT NULL CHECK (quantity > 0),
            unit_price_cents INTEGER NOT NULL
          );

          INSERT INTO order_items_v2 (id, order_id, shoe_id, shoe_name, size_label, quantity, unit_price_cents)
          SELECT id, order_id, shoe_id, shoe_name, size_label, quantity, unit_price_cents FROM order_items;

          DROP TABLE order_items;
          DROP TABLE orders;

          ALTER TABLE orders_v2 RENAME TO orders;
          ALTER TABLE order_items_v2 RENAME TO order_items;
        `);
      });
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  // Normalize any legacy seed labels in existing DBs
  db.prepare(
    "UPDATE wallets SET owner_name = 'Ariful Islam' WHERE handle = '@you' AND owner_name = 'Demo Member'"
  ).run();
  db.prepare(
    "UPDATE wallet_transactions SET note = 'Member account opening balance' WHERE note = 'Initial demo member credit'"
  ).run();
  db.prepare(
    "UPDATE wallet_transactions SET note = REPLACE(note, 'Dummy wallet deposit', 'Member balance top-up') WHERE note LIKE 'Dummy wallet deposit%'"
  ).run();
}

function seedInitialData() {
  runInTransaction(() => {
    const insertShoe = db.prepare(`
      INSERT INTO shoes (
        slug, name, category, price_cents, colorway, upper_material,
        outsole, drop_mm, weight_g, description, image_url, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertSize = db.prepare(`
      INSERT INTO shoe_sizes (shoe_id, size_label, stock) VALUES (?, ?, ?)
    `);

    const shoes = [
      {
        slug: 'kestrel-01-runner',
        name: 'Kestrel 01',
        category: 'Runner',
        price_cents: 18500,
        colorway: 'Bone / Terracotta',
        upper_material: 'Full-grain calfskin & open-cell knit',
        outsole: 'Dual-density EVA & gum rubber',
        drop_mm: 6,
        weight_g: 275,
        description:
          'Built on a wide anatomical forefoot last with a resoleable rubber tread plate and vegetable-tanned heel counter.',
        image_url: '/images/shoe-runner.jpg',
        is_featured: 1,
        sizes: { 'US 7': 4, 'US 8': 7, 'US 9': 9, 'US 10': 6, 'US 11': 5, 'US 12': 3 },
      },
      {
        slug: 'solis-court-low',
        name: 'Solis Court',
        category: 'Court',
        price_cents: 16500,
        colorway: 'Chalk / Raw Gum',
        upper_material: 'Tuscan pebble calfskin',
        outsole: 'Sidewall-stitched natural gum cupsole',
        drop_mm: 4,
        weight_g: 310,
        description:
          'Low-profile court silhouette stitched to a solid natural gum cupsole with unbleached cotton laces and cork footbed.',
        image_url: '/images/shoe-court.jpg',
        is_featured: 1,
        sizes: { 'US 7': 5, 'US 8': 8, 'US 9': 6, 'US 10': 8, 'US 11': 4, 'US 12': 2 },
      },
      {
        slug: 'ridge-04-trail',
        name: 'Ridge 04',
        category: 'Trail',
        price_cents: 21000,
        colorway: 'Olive Moss / Charcoal',
        upper_material: 'Water-repellent suede & Cordura ripstop',
        outsole: 'Vibram Megagrip 4mm lug compound',
        drop_mm: 8,
        weight_g: 335,
        description:
          'Mixed-terrain runner engineered with abrasion-resistant ripstop, gusseted tongue, and replaceable lugged outsole.',
        image_url: '/images/shoe-trail.jpg',
        is_featured: 1,
        sizes: { 'US 7': 3, 'US 8': 5, 'US 9': 7, 'US 10': 6, 'US 11': 4, 'US 12': 3 },
      },
      {
        slug: 'vesper-suede-loafer',
        name: 'Vesper Loafer',
        category: 'Loafer',
        price_cents: 22500,
        colorway: 'Espresso / Stacked Welt',
        upper_material: 'Split Italian reverse calf suede',
        outsole: 'Goodyear-welted matte rubber',
        drop_mm: 12,
        weight_g: 360,
        description:
          'Unlined suede penny loafer shaped over a softly chiseled almond toe with a storm-welted sole built for resoling.',
        image_url: '/images/shoe-loafer.jpg',
        is_featured: 0,
        sizes: { 'US 7': 4, 'US 8': 6, 'US 9': 5, 'US 10': 5, 'US 11': 3, 'US 12': 2 },
      },
      {
        slug: 'dune-crepe-chukka',
        name: 'Dune Chukka',
        category: 'Boot',
        price_cents: 24000,
        colorway: 'Raw Sand / Crepe',
        upper_material: 'Oiled desert nubuck',
        outsole: '14mm natural plantation crepe',
        drop_mm: 10,
        weight_g: 390,
        description:
          'Two-eyelet desert boot stitched to thick plantation crepe rubber that softens with each wear and molds to your stride.',
        image_url: '/images/shoe-boot.jpg',
        is_featured: 0,
        sizes: { 'US 7': 2, 'US 8': 5, 'US 9': 6, 'US 10': 4, 'US 11': 4, 'US 12': 2 },
      },
      {
        slug: 'atelier-cork-mule',
        name: 'Atelier Mule',
        category: 'Slip-On',
        price_cents: 14500,
        colorway: 'Caramel Tan / Cork',
        upper_material: 'Vegetable-tanned bridle leather',
        outsole: 'Contoured Portuguese cork & rubber',
        drop_mm: 5,
        weight_g: 255,
        description:
          'Studio slip-on cut from a single piece of vegetable-tanned leather over a deep-heel-cup cork footbed.',
        image_url: '/images/shoe-mule.jpg',
        is_featured: 0,
        sizes: { 'US 7': 6, 'US 8': 7, 'US 9': 8, 'US 10': 6, 'US 11': 5, 'US 12': 4 },
      },
    ];

    for (const shoe of shoes) {
      const info = insertShoe.run(
        shoe.slug,
        shoe.name,
        shoe.category,
        shoe.price_cents,
        shoe.colorway,
        shoe.upper_material,
        shoe.outsole,
        shoe.drop_mm,
        shoe.weight_g,
        shoe.description,
        shoe.image_url,
        shoe.is_featured
      );
      const shoeId = Number(info.lastInsertRowid);
      for (const [sizeLabel, stock] of Object.entries(shoe.sizes)) {
        insertSize.run(shoeId, sizeLabel, stock);
      }
    }

    const insertWallet = db.prepare(`
      INSERT INTO wallets (handle, owner_name, account_number, balance_cents, is_primary)
      VALUES (?, ?, ?, ?, ?)
    `);

    const primaryId = Number(
      insertWallet.run('@you', 'Ariful Islam', 'AS-4092-881', 85000, 1).lastInsertRowid
    );
    const nadiaId = Number(
      insertWallet.run('@nadia', 'Nadia Rahman', 'AS-4108-214', 32000, 0).lastInsertRowid
    );
    const rafiId = Number(
      insertWallet.run('@rafi', 'Rafi Karim', 'AS-4119-603', 19500, 0).lastInsertRowid
    );
    const saraId = Number(
      insertWallet.run('@sara', 'Sara Ahmed', 'AS-4134-047', 41000, 0).lastInsertRowid
    );
    const vaultId = Number(
      insertWallet.run('@alder-vault', 'Alder & Sole Treasury', 'AS-0001-000', 1250000, 0).lastInsertRowid
    );

    const insertTx = db.prepare(`
      INSERT INTO wallet_transactions (
        reference_code, tx_type, from_wallet_id, to_wallet_id, amount_cents, note, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?)
    `);

    insertTx.run(
      'TXN-2026-0914',
      'topup',
      null,
      primaryId,
      85000,
      'Member account opening balance',
      '2026-12-16 09:15:00'
    );
    insertTx.run(
      'TXN-2026-0918',
      'send',
      primaryId,
      nadiaId,
      8500,
      'Split for Solis Court laces & care kit',
      '2026-12-17 14:40:00'
    );
    insertTx.run(
      'TXN-2026-0922',
      'send',
      primaryId,
      rafiId,
      6500,
      'Courier delivery share',
      '2026-12-18 06:10:00'
    );
    insertTx.run(
      'TXN-2026-0925',
      'send',
      saraId,
      primaryId,
      15000,
      'Resole workshop gift credit',
      '2026-12-18 07:05:00'
    );

    const orderInfo = db.prepare(`
      INSERT INTO orders (
        order_number, customer_name, customer_email, customer_phone, shipping_address,
        payment_method, payment_reference, wallet_id, subtotal_cents, shipping_cents, total_cents, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
    `).run(
      'ORD-2612-1041',
      'Ariful Islam',
      'ariful@alderandsole.com',
      '+880 1711-000412',
      '42 Dhanmondi Road 7, Dhaka 1205',
      'bkash',
      '01711-000412',
      null,
      16500,
      0,
      16500,
      '2026-12-17 11:20:00'
    );

    const sampleOrderId = Number(orderInfo.lastInsertRowid);
    db.prepare(`
      INSERT INTO order_items (order_id, shoe_id, shoe_name, size_label, quantity, unit_price_cents)
      VALUES (?, 2, 'Solis Court', 'US 9', 1, 16500)
    `).run(sampleOrderId);

    void vaultId;
  });
}
