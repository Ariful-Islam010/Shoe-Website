import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import { db, getDbPath, initDatabase, runInTransaction } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIST = path.join(ROOT_DIR, 'dist', 'public');

const ALLOWED_PAYMENT_METHODS = new Set(['bkash', 'nagad', 'cod', 'card', 'wallet']);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function makeCode(prefix) {
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  const ts = Date.now().toString().slice(-4);
  return `${prefix}-${ts}-${rand}`;
}

function normalizeHandle(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_-]/g, '');
  return cleaned ? `@${cleaned}` : '';
}

function getWalletSnapshot() {
  const primary = db
    .prepare('SELECT id, handle, owner_name, account_number, balance_cents FROM wallets WHERE is_primary = 1')
    .get();

  const contacts = db
    .prepare(
      `SELECT id, handle, owner_name, account_number, balance_cents
       FROM wallets
       WHERE is_primary = 0 AND handle != '@alder-vault'
       ORDER BY id ASC`
    )
    .all();

  const transactions = db
    .prepare(
      `SELECT
        t.id,
        t.reference_code,
        t.tx_type,
        t.amount_cents,
        t.note,
        t.status,
        t.created_at,
        fw.handle AS from_handle,
        fw.owner_name AS from_name,
        tw.handle AS to_handle,
        tw.owner_name AS to_name
      FROM wallet_transactions t
      LEFT JOIN wallets fw ON fw.id = t.from_wallet_id
      LEFT JOIN wallets tw ON tw.id = t.to_wallet_id
      ORDER BY t.id DESC
      LIMIT 30`
    )
    .all();

  return { primary, contacts, transactions };
}

function getShoesWithSizes({ category, q } = {}) {
  let sql = 'SELECT * FROM shoes';
  const conditions = [];
  const params = [];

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
  sql += ' ORDER BY is_featured DESC, id ASC';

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

function getOrdersWithItems() {
  const orders = db
    .prepare(
      `SELECT id, order_number, customer_name, customer_email, customer_phone, shipping_address,
              payment_method, payment_reference, subtotal_cents, shipping_cents, total_cents, status, created_at
       FROM orders
       ORDER BY id DESC
       LIMIT 30`
    )
    .all();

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
  app.disable('x-powered-by');
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (req, res) => {
    const check = db.prepare('SELECT COUNT(*) AS shoeCount FROM shoes').get();
    const wallet = db.prepare('SELECT balance_cents FROM wallets WHERE is_primary = 1').get();
    res.json({
      ok: true,
      service: 'alder-and-sole',
      shoeCount: check.shoeCount,
      walletBalanceCents: wallet?.balance_cents ?? 0,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/shoes', (req, res) => {
    const { category, q } = req.query;
    const shoes = getShoesWithSizes({
      category: typeof category === 'string' ? category : undefined,
      q: typeof q === 'string' ? q : undefined,
    });
    res.json({ shoes });
  });

  app.get('/api/wallet', (req, res) => {
    res.json(getWalletSnapshot());
  });

  app.post('/api/wallet/topup', (req, res, next) => {
    try {
      const amount = Number(req.body?.amountDollars);
      if (!Number.isFinite(amount) || amount < 5 || amount > 2000) {
        throw new HttpError(400, 'Deposit amount must be between $5 and $2,000');
      }
      const amountCents = Math.round(amount * 100);
      const source = typeof req.body?.source === 'string' ? req.body.source.trim() : 'Member balance top-up';
      const note =
        typeof req.body?.note === 'string' && req.body.note.trim()
          ? req.body.note.trim().slice(0, 120)
          : source.slice(0, 120);

      const createdTx = runInTransaction(() => {
        const primary = db.prepare('SELECT id FROM wallets WHERE is_primary = 1').get();
        if (!primary) throw new HttpError(500, 'Member wallet unavailable');

        db.prepare('UPDATE wallets SET balance_cents = balance_cents + ? WHERE id = ?').run(
          amountCents,
          primary.id
        );

        const ref = makeCode('TXN');
        db.prepare(
          `INSERT INTO wallet_transactions
            (reference_code, tx_type, from_wallet_id, to_wallet_id, amount_cents, note, status)
           VALUES (?, 'topup', NULL, ?, ?, ?, 'completed')`
        ).run(ref, primary.id, amountCents, note);

        return db.prepare('SELECT * FROM wallet_transactions WHERE reference_code = ?').get(ref);
      });

      res.status(201).json({
        transaction: createdTx,
        wallet: getWalletSnapshot(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/wallet/send', (req, res, next) => {
    try {
      const handle = normalizeHandle(req.body?.recipientHandle);
      const amount = Number(req.body?.amountDollars);
      const note =
        typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 120) : '';
      const rawName =
        typeof req.body?.recipientName === 'string' ? req.body.recipientName.trim().slice(0, 60) : '';

      if (!handle || handle.length < 3 || handle.length > 25) {
        throw new HttpError(400, 'Enter a valid member handle like @nadia');
      }
      if (handle === '@you' || handle === '@alder-vault') {
        throw new HttpError(400, 'Choose another member handle to send gift credit');
      }
      if (!Number.isFinite(amount) || amount <= 0 || amount > 5000) {
        throw new HttpError(400, 'Transfer amount must be between $0.01 and $5,000');
      }

      const amountCents = Math.round(amount * 100);
      if (amountCents <= 0) {
        throw new HttpError(400, 'Transfer amount must be at least $0.01');
      }

      const createdTx = runInTransaction(() => {
        const sender = db
          .prepare('SELECT id, balance_cents FROM wallets WHERE is_primary = 1')
          .get();
        if (!sender) throw new HttpError(500, 'Member wallet not found');
        if (sender.balance_cents < amountCents) {
          throw new HttpError(400, 'Insufficient member balance for this transfer');
        }

        let recipient = db.prepare('SELECT id, handle, owner_name FROM wallets WHERE handle = ?').get(handle);
        if (!recipient) {
          const fallbackName = rawName || handle.slice(1).replace(/[-_]/g, ' ');
          const displayName = fallbackName.replace(/\b\w/g, (c) => c.toUpperCase());
          const accNum = `AS-${Math.floor(1000 + Math.random() * 8999)}-${Math.floor(100 + Math.random() * 899)}`;
          const info = db
            .prepare(
              `INSERT INTO wallets (handle, owner_name, account_number, balance_cents, is_primary)
               VALUES (?, ?, ?, 0, 0)`
            )
            .run(handle, displayName, accNum);
          recipient = { id: Number(info.lastInsertRowid), handle, owner_name: displayName };
        }

        db.prepare('UPDATE wallets SET balance_cents = balance_cents - ? WHERE id = ?').run(
          amountCents,
          sender.id
        );
        db.prepare('UPDATE wallets SET balance_cents = balance_cents + ? WHERE id = ?').run(
          amountCents,
          recipient.id
        );

        const ref = makeCode('TXN');
        db.prepare(
          `INSERT INTO wallet_transactions
            (reference_code, tx_type, from_wallet_id, to_wallet_id, amount_cents, note, status)
           VALUES (?, 'send', ?, ?, ?, ?, 'completed')`
        ).run(ref, sender.id, recipient.id, amountCents, note || `Gift balance to ${recipient.handle}`);

        return db.prepare('SELECT * FROM wallet_transactions WHERE reference_code = ?').get(ref);
      });

      res.status(201).json({
        transaction: createdTx,
        wallet: getWalletSnapshot(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/orders', (req, res) => {
    res.json({ orders: getOrdersWithItems() });
  });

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
        throw new HttpError(400, 'Please enter a valid mobile number for delivery updates');
      }
      if (shippingAddress.length < 6) {
        throw new HttpError(400, 'Please enter a complete delivery address');
      }
      if (!ALLOWED_PAYMENT_METHODS.has(rawMethod)) {
        throw new HttpError(400, 'Select a valid payment method');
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
        paymentReference = 'Pay upon delivery';
      } else if (rawMethod === 'card') {
        const digits = paymentAccount.replace(/\D/g, '');
        const last4 = digits.length >= 4 ? digits.slice(-4) : '4242';
        paymentReference = `Card · ${last4}`;
      } else if (rawMethod === 'wallet') {
        paymentReference = '@you';
      }

      const createdOrder = runInTransaction(() => {
        const selectShoe = db.prepare('SELECT id, name, price_cents FROM shoes WHERE id = ?');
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
          if (!shoe) throw new HttpError(404, 'One of the selected shoes is no longer available');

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

        const primaryWallet = db
          .prepare('SELECT id, balance_cents FROM wallets WHERE is_primary = 1')
          .get();
        const vaultWallet = db
          .prepare("SELECT id FROM wallets WHERE handle = '@alder-vault'")
          .get();

        let usedWalletId = null;

        if (rawMethod === 'wallet') {
          if (!primaryWallet || primaryWallet.balance_cents < totalCents) {
            throw new HttpError(
              400,
              'Insufficient Member Balance. Top up your balance or pay via bKash, Nagad, or Cash on Delivery.'
            );
          }

          db.prepare('UPDATE wallets SET balance_cents = balance_cents - ? WHERE id = ?').run(
            totalCents,
            primaryWallet.id
          );
          if (vaultWallet) {
            db.prepare('UPDATE wallets SET balance_cents = balance_cents + ? WHERE id = ?').run(
              totalCents,
              vaultWallet.id
            );
          }
          usedWalletId = primaryWallet.id;
        }

        const orderNumber = makeCode('ORD');
        const orderStatus = rawMethod === 'cod' ? 'pending_cod' : 'confirmed';

        const orderInsert = db
          .prepare(
            `INSERT INTO orders (
              order_number, customer_name, customer_email, customer_phone, shipping_address,
              payment_method, payment_reference, wallet_id, subtotal_cents, shipping_cents, total_cents, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            orderNumber,
            customerName,
            customerEmail,
            customerPhone,
            shippingAddress,
            rawMethod,
            paymentReference,
            usedWalletId,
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

        if (rawMethod === 'wallet' && primaryWallet) {
          db.prepare(
            `INSERT INTO wallet_transactions
              (reference_code, tx_type, from_wallet_id, to_wallet_id, amount_cents, note, status)
             VALUES (?, 'purchase', ?, ?, ?, ?, 'completed')`
          ).run(
            makeCode('TXN'),
            primaryWallet.id,
            vaultWallet ? vaultWallet.id : null,
            totalCents,
            `Order ${orderNumber} (${resolvedItems.map((i) => i.shoe_name).join(', ')})`
          );
        }

        const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
        return { ...order, items: resolvedItems };
      });

      res.status(201).json({
        order: createdOrder,
        wallet: getWalletSnapshot(),
        shoes: getShoesWithSizes(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/:orderNumber/cancel', (req, res, next) => {
    try {
      const orderNumber = String(req.params.orderNumber || '').trim();
      const updated = runInTransaction(() => {
        const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
        if (!order) throw new HttpError(404, 'Order not found');
        if (order.status === 'cancelled') {
          throw new HttpError(400, 'Order is already cancelled');
        }

        const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
        const restoreStock = db.prepare(
          'UPDATE shoe_sizes SET stock = stock + ? WHERE shoe_id = ? AND size_label = ?'
        );
        for (const item of items) {
          restoreStock.run(item.quantity, item.shoe_id, item.size_label);
        }

        if (order.payment_method === 'wallet' && order.wallet_id) {
          const vaultWallet = db
            .prepare("SELECT id FROM wallets WHERE handle = '@alder-vault'")
            .get();
          db.prepare('UPDATE wallets SET balance_cents = balance_cents + ? WHERE id = ?').run(
            order.total_cents,
            order.wallet_id
          );
          if (vaultWallet) {
            db.prepare('UPDATE wallets SET balance_cents = MAX(0, balance_cents - ?) WHERE id = ?').run(
              order.total_cents,
              vaultWallet.id
            );
          }
          db.prepare(
            `INSERT INTO wallet_transactions
              (reference_code, tx_type, from_wallet_id, to_wallet_id, amount_cents, note, status)
             VALUES (?, 'refund', ?, ?, ?, ?, 'completed')`
          ).run(
            makeCode('TXN'),
            vaultWallet ? vaultWallet.id : null,
            order.wallet_id,
            order.total_cents,
            `Refund for cancelled order ${order.order_number}`
          );
        }

        db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(order.id);
        return db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
      });

      res.json({
        order: updated,
        wallet: getWalletSnapshot(),
        shoes: getShoesWithSizes(),
        orders: getOrdersWithItems(),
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
