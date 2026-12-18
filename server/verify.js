import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDbPath = path.join(os.tmpdir(), `alder-sole-verify-${Date.now()}.db`);
process.env.DB_PATH = tempDbPath;

const { createApp } = await import('./index.js');
const { db } = await import('./db.js');

const app = createApp();
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

async function jsonReq(route, options) {
  const res = await fetch(`${baseUrl}${route}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  return { status: res.status, data };
}

try {
  const health = await jsonReq('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.equal(health.data.shoeCount, 6);

  const htmlRes = await fetch(`${baseUrl}/`);
  assert.equal(htmlRes.status, 200);
  const htmlText = await htmlRes.text();
  assert.ok(htmlText.includes('Alder &amp; Sole') || htmlText.includes('Alder & Sole'));

  const shoesRes = await jsonReq('/api/shoes');
  assert.equal(shoesRes.status, 200);
  assert.equal(shoesRes.data.shoes.length, 6);
  const kestrel = shoesRes.data.shoes.find((s) => s.slug === 'kestrel-01-runner');
  assert.ok(kestrel);
  const initialUs9Stock = kestrel.sizes.find((s) => s.size_label === 'US 9').stock;

  const walletInit = await jsonReq('/api/wallet');
  assert.equal(walletInit.status, 200);
  assert.equal(walletInit.data.primary.balance_cents, 85000);
  const nadiaBefore = walletInit.data.contacts.find((c) => c.handle === '@nadia').balance_cents;

  // Send gift balance
  const sendRes = await jsonReq('/api/wallet/send', {
    method: 'POST',
    body: JSON.stringify({
      recipientHandle: '@nadia',
      amountDollars: 50,
      note: 'Gift credit',
    }),
  });
  assert.equal(sendRes.status, 201);
  assert.equal(sendRes.data.wallet.primary.balance_cents, 80000);
  const nadiaAfter = sendRes.data.wallet.contacts.find((c) => c.handle === '@nadia').balance_cents;
  assert.equal(nadiaAfter, nadiaBefore + 5000);

  // Topup balance
  const topupRes = await jsonReq('/api/wallet/topup', {
    method: 'POST',
    body: JSON.stringify({ amountDollars: 100, source: 'bKash top-up' }),
  });
  assert.equal(topupRes.status, 201);
  assert.equal(topupRes.data.wallet.primary.balance_cents, 90000);

  // Place bKash order
  const bkashOrder = await jsonReq('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Ariful Islam',
      customerEmail: 'ariful@alderandsole.com',
      customerPhone: '01711223344',
      shippingAddress: 'House 18, Road 11, Banani, Dhaka',
      paymentMethod: 'bkash',
      paymentAccount: '01711223344',
      items: [{ shoeId: kestrel.id, sizeLabel: 'US 9', quantity: 1 }],
    }),
  });
  assert.equal(bkashOrder.status, 201);
  assert.equal(bkashOrder.data.order.payment_method, 'bkash');
  assert.equal(bkashOrder.data.order.status, 'confirmed');

  // Place Cash on Delivery order
  const codOrder = await jsonReq('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Ariful Islam',
      customerEmail: 'ariful@alderandsole.com',
      customerPhone: '01711223344',
      shippingAddress: 'House 18, Road 11, Banani, Dhaka',
      paymentMethod: 'cod',
      items: [{ shoeId: kestrel.id, sizeLabel: 'US 9', quantity: 1 }],
    }),
  });
  assert.equal(codOrder.status, 201);
  assert.equal(codOrder.data.order.payment_method, 'cod');
  assert.equal(codOrder.data.order.status, 'pending_cod');

  // Place Wallet order & verify cancel refund
  const walletOrder = await jsonReq('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Ariful Islam',
      customerEmail: 'ariful@alderandsole.com',
      customerPhone: '01711223344',
      shippingAddress: 'House 18, Road 11, Banani, Dhaka',
      paymentMethod: 'wallet',
      items: [{ shoeId: kestrel.id, sizeLabel: 'US 9', quantity: 1 }],
    }),
  });
  assert.equal(walletOrder.status, 201);
  assert.equal(walletOrder.data.wallet.primary.balance_cents, 90000 - kestrel.price_cents);

  const cancelRes = await jsonReq(`/api/orders/${walletOrder.data.order.order_number}/cancel`, {
    method: 'POST',
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.wallet.primary.balance_cents, 90000);
  assert.equal(
    cancelRes.data.shoes.find((s) => s.id === kestrel.id).sizes.find((s) => s.size_label === 'US 9').stock,
    initialUs9Stock - 2
  );

  console.log('ALL VERIFICATION CHECKS PASSED');
} finally {
  server.closeAllConnections?.();
  server.close();
  try {
    db.close();
  } catch {
    // ignore
  }
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    if (fs.existsSync(tempDbPath + suffix)) {
      fs.unlinkSync(tempDbPath + suffix);
    }
  }
}
