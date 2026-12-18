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
  // 1. Health & HTML serving
  const health = await jsonReq('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.equal(health.data.shoeCount, 6);

  const htmlRes = await fetch(`${baseUrl}/`);
  assert.equal(htmlRes.status, 200);
  const htmlText = await htmlRes.text();
  assert.ok(htmlText.includes('Alder &amp; Sole') || htmlText.includes('Alder & Sole'));

  // 2. Shoes catalog
  const shoesRes = await jsonReq('/api/shoes');
  assert.equal(shoesRes.status, 200);
  assert.equal(shoesRes.data.shoes.length, 6);
  const kestrel = shoesRes.data.shoes.find((s) => s.slug === 'kestrel-01-runner');
  assert.ok(kestrel);
  const initialUs9Stock = kestrel.sizes.find((s) => s.size_label === 'US 9').stock;

  // 3. Wallet initial state
  const walletInit = await jsonReq('/api/wallet');
  assert.equal(walletInit.status, 200);
  assert.equal(walletInit.data.primary.balance_cents, 85000);
  const nadiaBefore = walletInit.data.contacts.find((c) => c.handle === '@nadia').balance_cents;

  // 4. Send dummy money
  const sendRes = await jsonReq('/api/wallet/send', {
    method: 'POST',
    body: JSON.stringify({
      recipientHandle: '@nadia',
      amountDollars: 50,
      note: 'Verification transfer',
    }),
  });
  assert.equal(sendRes.status, 201);
  assert.equal(sendRes.data.wallet.primary.balance_cents, 80000);
  const nadiaAfter = sendRes.data.wallet.contacts.find((c) => c.handle === '@nadia').balance_cents;
  assert.equal(nadiaAfter, nadiaBefore + 5000);

  // 5. Reject overdraft send
  const overdraftRes = await jsonReq('/api/wallet/send', {
    method: 'POST',
    body: JSON.stringify({ recipientHandle: '@nadia', amountDollars: 4000 }),
  });
  assert.equal(overdraftRes.status, 400);

  // 6. Topup dummy funds
  const topupRes = await jsonReq('/api/wallet/topup', {
    method: 'POST',
    body: JSON.stringify({ amountDollars: 100 }),
  });
  assert.equal(topupRes.status, 201);
  assert.equal(topupRes.data.wallet.primary.balance_cents, 90000);

  // 7. Place order using wallet
  const orderRes = await jsonReq('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Test Buyer',
      customerEmail: 'buyer@example.com',
      shippingAddress: '100 Studio Lane, Dhaka',
      paymentMethod: 'wallet',
      items: [{ shoeId: kestrel.id, sizeLabel: 'US 9', quantity: 1 }],
    }),
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.wallet.primary.balance_cents, 90000 - kestrel.price_cents);
  const kestrelAfterOrder = orderRes.data.shoes.find((s) => s.id === kestrel.id);
  assert.equal(
    kestrelAfterOrder.sizes.find((s) => s.size_label === 'US 9').stock,
    initialUs9Stock - 1
  );

  // 8. Cancel order & verify refund + stock restore
  const cancelRes = await jsonReq(`/api/orders/${orderRes.data.order.order_number}/cancel`, {
    method: 'POST',
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.wallet.primary.balance_cents, 90000);
  const kestrelAfterCancel = cancelRes.data.shoes.find((s) => s.id === kestrel.id);
  assert.equal(
    kestrelAfterCancel.sizes.find((s) => s.size_label === 'US 9').stock,
    initialUs9Stock
  );

  console.log('ALL VERIFICATION CHECKS PASSED');
} finally {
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
