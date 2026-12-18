import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DATA_DIR = process.env.WEBSITE_SITE_NAME
  ? '/home/data'
  : path.resolve(process.cwd(), 'data');

const DB_PATH = process.env.DB_PATH || path.join(DEFAULT_DATA_DIR, 'alder-sole.db');
export const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(path.dirname(DB_PATH), 'uploads');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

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
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shoe_sizes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shoe_id INTEGER NOT NULL REFERENCES shoes(id) ON DELETE CASCADE,
      size_label TEXT NOT NULL,
      stock INTEGER NOT NULL CHECK (stock >= 0),
      UNIQUE(shoe_id, size_label)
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

  migrateExistingSchemaIfNeeded();

  const existingShoes = db.prepare('SELECT COUNT(*) AS count FROM shoes').get();
  if (existingShoes.count === 0) {
    seedInitialData();
  }
}

function migrateExistingSchemaIfNeeded() {
  const shoeCols = db.prepare("PRAGMA table_info('shoes')").all();
  if (!shoeCols.some((c) => c.name === 'is_active')) {
    db.exec('ALTER TABLE shoes ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;');
  }

  const orderRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
    .get();

  if (orderRow?.sql && (!orderRow.sql.includes("'bkash'") || !orderRow.sql.includes('customer_phone'))) {
    db.exec('PRAGMA foreign_keys = OFF;');
    try {
      runInTransaction(() => {
        db.exec(`
          CREATE TABLE orders_v3 (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_number TEXT NOT NULL UNIQUE,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            customer_phone TEXT NOT NULL DEFAULT '',
            shipping_address TEXT NOT NULL,
            payment_method TEXT NOT NULL CHECK (payment_method IN ('bkash', 'nagad', 'cod', 'card', 'wallet')),
            payment_reference TEXT NOT NULL DEFAULT '',
            subtotal_cents INTEGER NOT NULL,
            shipping_cents INTEGER NOT NULL,
            total_cents INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'confirmed',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          INSERT INTO orders_v3 (
            id, order_number, customer_name, customer_email, customer_phone,
            shipping_address, payment_method, payment_reference,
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
            CASE WHEN payment_method = 'wallet' THEN 'Store Credit' ELSE 'Card · 4242' END,
            subtotal_cents,
            shipping_cents,
            total_cents,
            status,
            created_at
          FROM orders;

          CREATE TABLE order_items_v3 (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL REFERENCES orders_v3(id) ON DELETE CASCADE,
            shoe_id INTEGER NOT NULL REFERENCES shoes(id),
            shoe_name TEXT NOT NULL,
            size_label TEXT NOT NULL,
            quantity INTEGER NOT NULL CHECK (quantity > 0),
            unit_price_cents INTEGER NOT NULL
          );

          INSERT INTO order_items_v3 (id, order_id, shoe_id, shoe_name, size_label, quantity, unit_price_cents)
          SELECT id, order_id, shoe_id, shoe_name, size_label, quantity, unit_price_cents FROM order_items;

          DROP TABLE order_items;
          DROP TABLE orders;

          ALTER TABLE orders_v3 RENAME TO orders;
          ALTER TABLE order_items_v3 RENAME TO order_items;
        `);
      });
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
}

function seedInitialData() {
  runInTransaction(() => {
    const insertShoe = db.prepare(`
      INSERT INTO shoes (
        slug, name, category, price_cents, colorway, upper_material,
        outsole, drop_mm, weight_g, description, image_url, is_featured, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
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

    const orderInfo = db.prepare(`
      INSERT INTO orders (
        order_number, customer_name, customer_email, customer_phone, shipping_address,
        payment_method, payment_reference, subtotal_cents, shipping_cents, total_cents, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
    `).run(
      'ORD-2612-1041',
      'Nadia Rahman',
      'nadia@example.com',
      '01711-000412',
      '42 Dhanmondi Road 7, Dhaka 1205',
      'bkash',
      '01711-000412',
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
  });
}
