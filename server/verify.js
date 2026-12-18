import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-sole-verify-'));
const tempDbPath = path.join(tempDir, 'store.db');
const tempUploadsDir = path.join(tempDir, 'uploads');

process.env.DB_PATH = tempDbPath;
process.env.UPLOADS_DIR = tempUploadsDir;
process.env.ADMIN_PASSWORD = 'VerifyAdminSecret';

const { createApp } = await import('./index.js');
const { db } = await import('./db.js');

const app = createApp();
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

async function jsonReq(route, options = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await res.json();
  return { status: res.status, data };
}

try {
  // 1. Health & HTML
  const health = await jsonReq('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  assert.equal(health.data.shoeCount, 6);

  const htmlRes = await fetch(`${baseUrl}/`);
  assert.equal(htmlRes.status, 200);
  assert.equal(htmlRes.headers.get('x-frame-options'), 'DENY');
  assert.ok(htmlRes.headers.get('content-security-policy'));

  // 2. Catalog
  const shoesRes = await jsonReq('/api/shoes');
  assert.equal(shoesRes.status, 200);
  assert.equal(shoesRes.data.shoes.length, 6);
  const kestrel = shoesRes.data.shoes.find((s) => s.slug === 'kestrel-01-runner');
  assert.ok(kestrel);
  const initialUs9Stock = kestrel.sizes.find((s) => s.size_label === 'US 9').stock;

  // 3. Checkout: bKash & Cash on Delivery
  const bkashOrder = await jsonReq('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Nadia Rahman',
      customerEmail: 'nadia@example.com',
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

  const codOrder = await jsonReq('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Rafi Karim',
      customerEmail: 'rafi@example.com',
      customerPhone: '01811223344',
      shippingAddress: 'Road 4, Dhanmondi, Dhaka',
      paymentMethod: 'cod',
      items: [{ shoeId: kestrel.id, sizeLabel: 'US 9', quantity: 1 }],
    }),
  });
  assert.equal(codOrder.status, 201);
  assert.equal(codOrder.data.order.payment_method, 'cod');
  assert.equal(codOrder.data.order.status, 'pending_cod');

  // 4. Customer Order Lookup (requires matching phone digits & masks PII)
  const missingPhoneLookup = await jsonReq(
    `/api/orders/lookup?orderNumber=${encodeURIComponent(bkashOrder.data.order.order_number)}`
  );
  assert.equal(missingPhoneLookup.status, 400);

  const lookup = await jsonReq(
    `/api/orders/lookup?orderNumber=${encodeURIComponent(bkashOrder.data.order.order_number)}&phone=3344`
  );
  assert.equal(lookup.status, 200);
  assert.equal(lookup.data.order.order_number, bkashOrder.data.order.order_number);
  assert.equal(lookup.data.order.payment_reference, '••••3344');

  const badLookup = await jsonReq(
    `/api/orders/lookup?orderNumber=${encodeURIComponent(bkashOrder.data.order.order_number)}&phone=9999`
  );
  assert.equal(badLookup.status, 404);

  // 5. Admin Auth Protection
  const unauthOverview = await jsonReq('/api/admin/overview');
  assert.equal(unauthOverview.status, 401);

  const badLogin = await jsonReq('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password: 'wrong' }),
  });
  assert.equal(badLogin.status, 401);

  const login = await jsonReq('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password: 'VerifyAdminSecret' }),
  });
  assert.equal(login.status, 200);
  const adminToken = login.data.token;
  assert.ok(adminToken);

  const authHeaders = { Authorization: `Bearer ${adminToken}` };

  // 6. Admin Overview sees orders
  const overview = await jsonReq('/api/admin/overview', { headers: authHeaders });
  assert.equal(overview.status, 200);
  assert.ok(overview.data.orders.length >= 3);

  // 7. Admin Image Upload + Manual Add Product
  const fakeUploadRes = await jsonReq('/api/admin/upload', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      filename: 'fake.png',
      dataUrl: `data:image/png;base64,${Buffer.from('not-a-png-file-content').toString('base64')}`,
    }),
  });
  assert.equal(fakeUploadRes.status, 400);

  const tinyPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const uploadRes = await jsonReq('/api/admin/upload', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      filename: 'test.png',
      dataUrl: `data:image/png;base64,${tinyPngBase64}`,
    }),
  });
  assert.equal(uploadRes.status, 201);
  assert.ok(uploadRes.data.imageUrl.startsWith('/uploads/'));

  const badImgUrlShoe = await jsonReq('/api/admin/shoes', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Unsafe URL Shoe',
      category: 'Loafer',
      priceDollars: 230,
      colorway: 'Walnut / Gum',
      upperMaterial: 'Full-grain calfskin',
      outsole: 'Goodyear-welted Vibram',
      dropMm: 10,
      weightG: 370,
      description: 'Hand-lasted leather derby built with a storm welt.',
      imageUrl: '//evil.example/track.png',
    }),
  });
  assert.equal(badImgUrlShoe.status, 400);

  const addShoe = await jsonReq('/api/admin/shoes', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Meridian Derby',
      category: 'Loafer',
      priceDollars: 230,
      colorway: 'Walnut / Gum',
      upperMaterial: 'Full-grain calfskin',
      outsole: 'Goodyear-welted Vibram',
      dropMm: 10,
      weightG: 370,
      description: 'Hand-lasted leather derby built with a storm welt.',
      imageUrl: uploadRes.data.imageUrl,
      sizes: { 'US 7': 3, 'US 8': 5, 'US 9': 5, 'US 10': 4, 'US 11': 2, 'US 12': 1 },
    }),
  });
  assert.equal(addShoe.status, 201);
  assert.equal(addShoe.data.shoes.length, 7);

  // 8. Admin Order Status Update + Stock Restore on Cancel
  const cancelRes = await jsonReq(
    `/api/admin/orders/${encodeURIComponent(codOrder.data.order.order_number)}/status`,
    {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: 'cancelled' }),
    }
  );
  assert.equal(cancelRes.status, 200);
  const kestrelAfter = cancelRes.data.shoes.find((s) => s.id === kestrel.id);
  assert.equal(
    kestrelAfter.sizes.find((s) => s.size_label === 'US 9').stock,
    initialUs9Stock - 1
  );

  // 9. Admin Delete Product
  const delRes = await jsonReq(`/api/admin/shoes/${addShoe.data.shoe.id}`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.data.shoes.length, 6);

  console.log('ALL VERIFICATION CHECKS PASSED');
} finally {
  server.closeAllConnections?.();
  server.close();
  try {
    db.close();
  } catch {
    // ignore
  }
  fs.rmSync(tempDir, { recursive: true, force: true });
}
