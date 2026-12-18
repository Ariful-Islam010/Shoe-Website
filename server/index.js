import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import { db, getDbPath, initDatabase, runInTransaction, UPLOADS_DIR } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIST = path.join(ROOT_DIR, 'dist', 'public');

const ALLOWED_PAYMENT_METHODS = new Set(['bkash', 'nagad', 'cod', 'card']);
const ALLOWED_ORDER_STATUSES = new Set([
  'confirmed',
  'pending_cod',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
]);
const ALLOWED_CATEGORIES = new Set(['Runner', 'Court', 'Trail', 'Loafer', 'Boot', 'Slip-On']);
const DEFAULT_SIZES = ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12'];

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const TOKEN_SECRET = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function safeEqualText(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function createRateLimiter({ windowMs, maxAttempts, message }) {
  const hits = new Map();
  return (req, _res, next) => {
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [k, entry] of hits) {
        if (entry.resetAt <= now) hits.delete(k);
      }
      if (hits.size > 5000) hits.clear();
    }
    const key = req.ip || 'unknown';
    const current = hits.get(key);
    if (!current || current.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    current.count += 1;
    if (current.count > maxAttempts) {
      return next(new HttpError(429, message));
    }
    next();
  };
}

function isValidImageBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (ext === 'png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (ext === 'jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === 'webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function isSafeImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  if (rawUrl.startsWith('/')) {
    return (
      !rawUrl.startsWith('//') &&
      !rawUrl.includes('..') &&
      (rawUrl.startsWith('/uploads/') || rawUrl.startsWith('/images/'))
    );
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function maskAddress(address) {
  const parts = String(address || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `••••, ${parts.slice(-2).join(', ')}`;
  }
  return 'Confirmed delivery address on file';
}

function maskPaymentReference(method, reference) {
  if (method === 'cod') return 'Pay on delivery';
  if (method === 'card') return reference;
  const digits = String(reference || '').replace(/\D/g, '');
  if (digits.length >= 4) {
    return `••••${digits.slice(-4)}`;
  }
  return 'Verified wallet';
}

function makeCode(prefix) {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  const ts = Date.now().toString().slice(-4);
  return `${prefix}-${ts}-${rand}`;
}

function makeSlug(name) {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'shoe';
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base}-${suffix}`;
}

function signAdminToken() {
  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return parsed.role === 'admin' && Number(parsed.exp) > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req, _res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!verifyAdminToken(token)) {
    return next(new HttpError(401, 'Admin authentication required'));
  }
  next();
}

function getShoesWithSizes({ category, q, includeInactive = false } = {}) {
  let sql = 'SELECT * FROM shoes';
  const conditions = [];
  const params = [];

  if (!includeInactive) {
    conditions.push('is_active = 1');
  }
  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (q && q.trim()) {
    conditions.push('(LOWER(name) LIKE ? OR LOWER(colorway) LIKE ? OR LOWER(upper_material) LIKE ?)');
    const term = `%${q.trim().toLowerCase()}%`;
    params.push(term, term, term);
  }

  if (conditions.length > 0) {
    sql += ` WHERE ${conditions.join(' AND ')}`;
  }
  sql += ' ORDER BY is_featured DESC, id DESC';

  const shoes = db.prepare(sql).all(...params);
  const sizeRows = db
    .prepare('SELECT shoe_id, size_label, stock FROM shoe_sizes ORDER BY id ASC')
    .all();

  const sizeMap = new Map();
  for (const row of sizeRows) {
    if (!sizeMap.has(row.shoe_id)) sizeMap.set(row.shoe_id, []);
    sizeMap.get(row.shoe_id).push({ size_label: row.size_label, stock: row.stock });
  }

  return shoes.map((shoe) => {
    const sizes = sizeMap.get(shoe.id) || [];
    const total_stock = sizes.reduce((sum, s) => sum + s.stock, 0);
    return { ...shoe, sizes, total_stock };
  });
}

function getOrdersWithItems(limit = 50) {
  const orders = db
    .prepare(
      `SELECT id, order_number, customer_name, customer_email, customer_phone, shipping_address,
              payment_method, payment_reference, subtotal_cents, shipping_cents, total_cents, status, created_at
       FROM orders
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit);

  const items = db
    .prepare(
      `SELECT order_id, shoe_id, shoe_name, size_label, quantity, unit_price_cents
       FROM order_items
       ORDER BY id ASC`
    )
    .all();

  const itemMap = new Map();
  for (const item of items) {
    if (!itemMap.has(item.order_id)) itemMap.set(item.order_id, []);
    itemMap.get(item.order_id).push(item);
  }

  return orders.map((order) => ({
    ...order,
    items: itemMap.get(order.id) || [],
  }));
}

export function createApp() {
  initDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(compression());
  app.use(express.json({ limit: '6mb' }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    );
    next();
  });

  const lookupLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    maxAttempts: 30,
    message: 'Too many order lookup requests. Please wait a few minutes',
  });

  const adminLoginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxAttempts: 10,
    message: 'Too many login attempts. Please wait 15 minutes',
  });

  // Serve admin-uploaded shoe photography
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', dotfiles: 'deny', index: false }));

  app.get('/api/health', (req, res) => {
    const check = db.prepare('SELECT COUNT(*) AS shoeCount FROM shoes WHERE is_active = 1').get();
    res.json({
      ok: true,
      service: 'alder-and-sole',
      shoeCount: check.shoeCount,
      timestamp: new Date().toISOString(),
    });
  });

  // Public Storefront Catalog
  app.get('/api/shoes', (req, res) => {
    const { category, q } = req.query;
    const shoes = getShoesWithSizes({
      category: typeof category === 'string' ? category : undefined,
      q: typeof q === 'string' ? q : undefined,
    });
    res.json({ shoes });
  });

  // Customer Order Placement (bKash, Nagad, Cash on Delivery, Card)
  app.post('/api/orders', (req, res, next) => {
    try {
      const customerName = String(req.body?.customerName || '').trim().slice(0, 80);
      const customerEmail = String(req.body?.customerEmail || '').trim().slice(0, 120);
      const customerPhone = String(req.body?.customerPhone || '').trim().slice(0, 30);
      const shippingAddress = String(req.body?.shippingAddress || '').trim().slice(0, 200);
      const rawMethod = String(req.body?.paymentMethod || 'bkash').trim().toLowerCase();
      const paymentAccount = String(req.body?.paymentAccount || '').trim().slice(0, 60);
      const items = Array.isArray(req.body?.items) ? req.body.items : [];

      if (customerName.length < 2) {
        throw new HttpError(400, 'Please enter your full name');
      }
      if (!customerEmail.includes('@') || customerEmail.length < 5) {
        throw new HttpError(400, 'Please enter a valid email address');
      }
      if (customerPhone.replace(/\D/g, '').length < 8) {
        throw new HttpError(400, 'Please enter a valid mobile number');
      }
      if (shippingAddress.length < 6) {
        throw new HttpError(400, 'Please enter a complete delivery address');
      }
      if (!ALLOWED_PAYMENT_METHODS.has(rawMethod)) {
        throw new HttpError(400, 'Select bKash, Nagad, Cash on Delivery, or Card');
      }
      if (items.length === 0) {
        throw new HttpError(400, 'Your bag is empty');
      }

      let paymentReference = '';
      if (rawMethod === 'bkash' || rawMethod === 'nagad') {
        const digits = paymentAccount.replace(/\D/g, '');
        if (digits.length < 10) {
          throw new HttpError(
            400,
            `Enter a valid ${rawMethod === 'bkash' ? 'bKash' : 'Nagad'} mobile number`
          );
        }
        paymentReference = paymentAccount;
      } else if (rawMethod === 'cod') {
        paymentReference = 'Pay on delivery';
      } else if (rawMethod === 'card') {
        const digits = paymentAccount.replace(/\D/g, '');
        const last4 = digits.length >= 4 ? digits.slice(-4) : '4242';
        paymentReference = `Card · ${last4}`;
      }

      const createdOrder = runInTransaction(() => {
        const selectShoe = db.prepare(
          'SELECT id, name, price_cents, is_active FROM shoes WHERE id = ?'
        );
        const selectSize = db.prepare(
          'SELECT id, stock FROM shoe_sizes WHERE shoe_id = ? AND size_label = ?'
        );
        const decrementStock = db.prepare(
          'UPDATE shoe_sizes SET stock = stock - ? WHERE id = ? AND stock >= ?'
        );

        let subtotalCents = 0;
        const resolvedItems = [];

        for (const item of items) {
          const shoeId = Number(item.shoeId);
          const quantity = Number(item.quantity);
          const sizeLabel = String(item.sizeLabel || '').trim();

          if (!Number.isInteger(shoeId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
            throw new HttpError(400, 'Invalid bag item quantity');
          }

          const shoe = selectShoe.get(shoeId);
          if (!shoe || !shoe.is_active) {
            throw new HttpError(404, 'One of the selected shoes is no longer available');
          }

          const sizeRow = selectSize.get(shoeId, sizeLabel);
          if (!sizeRow || sizeRow.stock < quantity) {
            throw new HttpError(
              400,
              `${shoe.name} (${sizeLabel}) only has ${sizeRow ? sizeRow.stock : 0} pair left`
            );
          }

          const updateResult = decrementStock.run(quantity, sizeRow.id, quantity);
          if (updateResult.changes === 0) {
            throw new HttpError(400, `${shoe.name} (${sizeLabel}) went out of stock`);
          }

          subtotalCents += shoe.price_cents * quantity;
          resolvedItems.push({
            shoe_id: shoe.id,
            shoe_name: shoe.name,
            size_label: sizeLabel,
            quantity,
            unit_price_cents: shoe.price_cents,
          });
        }

        const shippingCents = subtotalCents >= 18000 ? 0 : 1200;
        const totalCents = subtotalCents + shippingCents;
        const orderNumber = makeCode('ORD');
        const orderStatus = rawMethod === 'cod' ? 'pending_cod' : 'confirmed';

        const orderInsert = db
          .prepare(
            `INSERT INTO orders (
              order_number, customer_name, customer_email, customer_phone, shipping_address,
              payment_method, payment_reference, subtotal_cents, shipping_cents, total_cents, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            orderNumber,
            customerName,
            customerEmail,
            customerPhone,
            shippingAddress,
            rawMethod,
            paymentReference,
            subtotalCents,
            shippingCents,
            totalCents,
            orderStatus
          );

        const orderId = Number(orderInsert.lastInsertRowid);
        const insertItem = db.prepare(
          `INSERT INTO order_items (order_id, shoe_id, shoe_name, size_label, quantity, unit_price_cents)
           VALUES (?, ?, ?, ?, ?, ?)`
        );
        for (const rItem of resolvedItems) {
          insertItem.run(
            orderId,
            rItem.shoe_id,
            rItem.shoe_name,
            rItem.size_label,
            rItem.quantity,
            rItem.unit_price_cents
          );
        }

        const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
        return { ...order, items: resolvedItems };
      });

      res.status(201).json({
        order: createdOrder,
        shoes: getShoesWithSizes(),
      });
    } catch (err) {
      next(err);
    }
  });

  // Customer Order Tracking (requires order number and matching mobile digits)
  app.get('/api/orders/lookup', lookupLimiter, (req, res, next) => {
    try {
      const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
      const phone = String(req.query.phone || '').trim();
      const cleanQueryPhone = phone.replace(/\D/g, '');

      if (!orderNumber) {
        throw new HttpError(400, 'Enter your order number to track status');
      }
      if (cleanQueryPhone.length < 4) {
        throw new HttpError(400, 'Enter at least the last 4 digits of your mobile number');
      }

      const order = db
        .prepare(
          `SELECT id, order_number, customer_name, customer_phone, shipping_address,
                  payment_method, payment_reference, subtotal_cents, shipping_cents, total_cents, status, created_at
           FROM orders WHERE UPPER(order_number) = ?`
        )
        .get(orderNumber);

      const cleanOrderPhone = String(order?.customer_phone || '').replace(/\D/g, '');
      const phoneSuffix = cleanQueryPhone.slice(-Math.min(cleanQueryPhone.length, 10));
      if (!order || !cleanOrderPhone || !cleanOrderPhone.endsWith(phoneSuffix)) {
        throw new HttpError(404, 'No matching order found');
      }

      const items = db
        .prepare(
          `SELECT shoe_id, shoe_name, size_label, quantity, unit_price_cents
           FROM order_items WHERE order_id = ?`
        )
        .all(order.id);

      const maskedPhone = order.customer_phone
        ? order.customer_phone.replace(/(\d{3})\d+(\d{3})$/, '$1••••$2')
        : '';

      res.json({
        order: {
          ...order,
          customer_phone: maskedPhone,
          shipping_address: maskAddress(order.shipping_address),
          payment_reference: maskPaymentReference(order.payment_method, order.payment_reference),
          items,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // ==================== ADMIN PORTAL API ====================
  app.post('/api/admin/login', adminLoginLimiter, (req, res, next) => {
    try {
      if (!ADMIN_PASSWORD) {
        throw new HttpError(503, 'Admin passcode is not configured on the server');
      }
      const password = String(req.body?.password || '');
      if (!password || !safeEqualText(password, ADMIN_PASSWORD)) {
        throw new HttpError(401, 'Invalid admin passcode');
      }
      res.json({ token: signAdminToken() });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/admin/overview', requireAdmin, (req, res) => {
    const shoes = getShoesWithSizes({ includeInactive: false });
    const orders = getOrdersWithItems(100);
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenueCents = activeOrders.reduce((sum, o) => sum + o.total_cents, 0);
    const totalStock = shoes.reduce((sum, s) => sum + s.total_stock, 0);
    const pendingCount = orders.filter((o) =>
      ['confirmed', 'pending_cod', 'packed'].includes(o.status)
    ).length;

    res.json({
      shoes,
      orders,
      metrics: {
        totalRevenueCents,
        orderCount: orders.length,
        pendingCount,
        totalStock,
      },
    });
  });

  app.post('/api/admin/upload', requireAdmin, (req, res, next) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        throw new HttpError(400, 'Upload a valid PNG, JPG, or WebP image');
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 4 * 1024 * 1024) {
        throw new HttpError(400, 'Image must be under 4 MB');
      }
      if (!isValidImageBytes(buffer, ext)) {
        throw new HttpError(400, 'Uploaded file content does not match a valid PNG, JPG, or WebP image');
      }
      const filename = `shoe-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
      res.status(201).json({ imageUrl: `/uploads/${filename}` });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/shoes', requireAdmin, (req, res, next) => {
    try {
      const name = String(req.body?.name || '').trim().slice(0, 80);
      const category = String(req.body?.category || 'Runner').trim();
      const priceDollars = Number(req.body?.priceDollars);
      const colorway = String(req.body?.colorway || '').trim().slice(0, 80);
      const upperMaterial = String(req.body?.upperMaterial || '').trim().slice(0, 120);
      const outsole = String(req.body?.outsole || '').trim().slice(0, 120);
      const dropMm = Number(req.body?.dropMm ?? 6);
      const weightG = Number(req.body?.weightG ?? 300);
      const description = String(req.body?.description || '').trim().slice(0, 400);
      const imageUrl = String(req.body?.imageUrl || '').trim().slice(0, 500);
      const isFeatured = req.body?.isFeatured ? 1 : 0;
      const sizesInput = req.body?.sizes && typeof req.body.sizes === 'object' ? req.body.sizes : {};

      if (name.length < 2) throw new HttpError(400, 'Enter a shoe name');
      if (!ALLOWED_CATEGORIES.has(category)) throw new HttpError(400, 'Select a valid category');
      if (!Number.isFinite(priceDollars) || priceDollars < 10 || priceDollars > 5000) {
        throw new HttpError(400, 'Price must be between $10 and $5,000');
      }
      if (colorway.length < 2) throw new HttpError(400, 'Enter colorway details');
      if (upperMaterial.length < 2) throw new HttpError(400, 'Enter upper material');
      if (outsole.length < 2) throw new HttpError(400, 'Enter outsole specification');
      if (!Number.isFinite(dropMm) || dropMm < 0 || dropMm > 30) {
        throw new HttpError(400, 'Drop must be between 0 and 30 mm');
      }
      if (!Number.isFinite(weightG) || weightG < 100 || weightG > 1200) {
        throw new HttpError(400, 'Weight must be between 100 and 1,200 g');
      }
      if (description.length < 10) throw new HttpError(400, 'Enter a short product description');
      if (!isSafeImageUrl(imageUrl)) {
        throw new HttpError(400, 'Upload a shoe image or provide a valid HTTPS image URL');
      }

      const priceCents = Math.round(priceDollars * 100);
      const slug = makeSlug(name);

      const createdShoe = runInTransaction(() => {
        const info = db
          .prepare(
            `INSERT INTO shoes (
              slug, name, category, price_cents, colorway, upper_material,
              outsole, drop_mm, weight_g, description, image_url, is_featured, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
          )
          .run(
            slug,
            name,
            category,
            priceCents,
            colorway,
            upperMaterial,
            outsole,
            Math.round(dropMm),
            Math.round(weightG),
            description,
            imageUrl,
            isFeatured
          );

        const shoeId = Number(info.lastInsertRowid);
        const insertSize = db.prepare(
          'INSERT INTO shoe_sizes (shoe_id, size_label, stock) VALUES (?, ?, ?)'
        );

        for (const label of DEFAULT_SIZES) {
          const qty = Math.max(0, Math.min(999, Math.floor(Number(sizesInput[label] ?? 5))));
          insertSize.run(shoeId, label, Number.isFinite(qty) ? qty : 5);
        }

        return getShoesWithSizes().find((s) => s.id === shoeId);
      });

      res.status(201).json({
        shoe: createdShoe,
        shoes: getShoesWithSizes(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/shoes/:id', requireAdmin, (req, res, next) => {
    try {
      const shoeId = Number(req.params.id);
      if (!Number.isInteger(shoeId)) throw new HttpError(400, 'Invalid shoe ID');

      const existing = db.prepare('SELECT id FROM shoes WHERE id = ? AND is_active = 1').get(shoeId);
      if (!existing) throw new HttpError(404, 'Shoe not found');

      runInTransaction(() => {
        if (req.body?.priceDollars !== undefined) {
          const price = Number(req.body.priceDollars);
          if (!Number.isFinite(price) || price < 10 || price > 5000) {
            throw new HttpError(400, 'Price must be between $10 and $5,000');
          }
          db.prepare('UPDATE shoes SET price_cents = ? WHERE id = ?').run(
            Math.round(price * 100),
            shoeId
          );
        }

        if (req.body?.sizes && typeof req.body.sizes === 'object') {
          const upsertSize = db.prepare(
            `INSERT INTO shoe_sizes (shoe_id, size_label, stock) VALUES (?, ?, ?)
             ON CONFLICT(shoe_id, size_label) DO UPDATE SET stock = excluded.stock`
          );
          for (const [label, val] of Object.entries(req.body.sizes)) {
            const qty = Math.max(0, Math.min(999, Math.floor(Number(val))));
            if (Number.isFinite(qty)) {
              upsertSize.run(shoeId, label, qty);
            }
          }
        }
      });

      res.json({ shoes: getShoesWithSizes() });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/shoes/:id', requireAdmin, (req, res, next) => {
    try {
      const shoeId = Number(req.params.id);
      if (!Number.isInteger(shoeId)) throw new HttpError(400, 'Invalid shoe ID');

      const info = db.prepare('UPDATE shoes SET is_active = 0 WHERE id = ? AND is_active = 1').run(shoeId);
      if (info.changes === 0) throw new HttpError(404, 'Shoe not found');

      res.json({ shoes: getShoesWithSizes() });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/orders/:orderNumber/status', requireAdmin, (req, res, next) => {
    try {
      const orderNumber = String(req.params.orderNumber || '').trim();
      const nextStatus = String(req.body?.status || '').trim();

      if (!ALLOWED_ORDER_STATUSES.has(nextStatus)) {
        throw new HttpError(400, 'Invalid order status');
      }

      runInTransaction(() => {
        const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
        if (!order) throw new HttpError(404, 'Order not found');

        if (nextStatus === 'cancelled' && order.status !== 'cancelled') {
          const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
          const restoreStock = db.prepare(
            'UPDATE shoe_sizes SET stock = stock + ? WHERE shoe_id = ? AND size_label = ?'
          );
          for (const item of items) {
            restoreStock.run(item.quantity, item.shoe_id, item.size_label);
          }
        }

        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(nextStatus, order.id);
      });

      res.json({
        orders: getOrdersWithItems(100),
        shoes: getShoesWithSizes(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  if (fs.existsSync(PUBLIC_DIST)) {
    app.use(
      '/assets',
      express.static(path.join(PUBLIC_DIST, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(express.static(PUBLIC_DIST, { maxAge: '1h' }));
    app.get('/{*splat}', (req, res) => {
      res.sendFile(path.join(PUBLIC_DIST, 'index.html'));
    });
  }

  app.use((err, req, res, _next) => {
    const status = err.status || 500;
    if (status >= 500) {
      console.error('[Server Error]', err);
    }
    res.status(status).json({
      error: status >= 500 ? 'Something went wrong on the server' : err.message,
    });
  });

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const port = Number(process.env.PORT) || 3000;
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`Alder & Sole server listening on http://0.0.0.0:${port}`);
    console.log(`Database path: ${getDbPath()}`);
  });
}
