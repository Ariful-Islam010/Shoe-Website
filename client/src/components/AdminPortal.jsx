import { ArrowLeft, Lock, LogOut, Plus, Trash2, Upload } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { EASE_OUT } from './MotionPrimitives';
import { formatCurrency, formatShortDate } from '../lib/format';

const CATEGORIES = ['Runner', 'Court', 'Trail', 'Loafer', 'Boot', 'Slip-On'];
const SIZES = ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12'];
const ORDER_STATUSES = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending_cod', label: 'Pending COD' },
  { value: 'packed', label: 'Packed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

const INITIAL_SIZES = {
  'US 7': 4,
  'US 8': 6,
  'US 9': 8,
  'US 10': 6,
  'US 11': 4,
  'US 12': 2,
};

export function AdminPortal({ onBackToStore, onCatalogChanged }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('alder_admin_token') || '');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(null);

  // Add Product Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Runner');
  const [priceDollars, setPriceDollars] = useState('190');
  const [colorway, setColorway] = useState('');
  const [upperMaterial, setUpperMaterial] = useState('');
  const [outsole, setOutsole] = useState('');
  const [dropMm, setDropMm] = useState('6');
  const [weightG, setWeightG] = useState('295');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('/images/shoe-runner.jpg');
  const [sizes, setSizes] = useState(INITIAL_SIZES);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const fetchOverview = useCallback(async (authToken) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        sessionStorage.removeItem('alder_admin_token');
        setToken('');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load admin overview');
      setOverview(data);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchOverview(token);
    }
  }, [token, fetchOverview]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      sessionStorage.setItem('alder_admin_token', data.token);
      setToken(data.token);
      setPassword('');
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem('alder_admin_token');
    setToken('');
    setOverview(null);
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setBanner(null);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read selected file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Image upload failed');
      setImageUrl(data.imageUrl);
      setBanner({ type: 'success', text: 'Product image uploaded' });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleAddProduct(e) {
    e.preventDefault();
    setBanner(null);
    setSavingProduct(true);
    try {
      const res = await fetch('/api/admin/shoes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          category,
          priceDollars: Number(priceDollars),
          colorway,
          upperMaterial,
          outsole,
          dropMm: Number(dropMm),
          weightG: Number(weightG),
          description,
          imageUrl,
          sizes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to add product');

      setName('');
      setColorway('');
      setUpperMaterial('');
      setOutsole('');
      setDescription('');
      setSizes(INITIAL_SIZES);
      setBanner({ type: 'success', text: `Added ${data.shoe.name} to the storefront catalog` });
      await fetchOverview(token);
      onCatalogChanged(data.shoes);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleDeleteShoe(shoe) {
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/shoes/${shoe.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to remove shoe');
      setBanner({ type: 'success', text: `Removed ${shoe.name} from storefront` });
      await fetchOverview(token);
      onCatalogChanged(data.shoes);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  }

  async function handleOrderStatusChange(orderNumber, nextStatus) {
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderNumber)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update order status');
      setOverview((prev) => (prev ? { ...prev, orders: data.orders, shoes: data.shoes } : prev));
      onCatalogChanged(data.shoes);
      setBanner({ type: 'success', text: `Updated ${orderNumber} status to ${nextStatus}` });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-[#f7f4ee] px-4 py-12 text-[#1f1b16]">
        <div className="mx-auto max-w-md">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-sm text-[#5e554a] hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
          >
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Back to store</span>
          </button>

          <form
            onSubmit={handleLogin}
            className="mt-6 rounded-2xl border border-[#1f1b16]/12 bg-[#fdfbf7] p-6"
          >
            <div className="flex items-center gap-2.5 text-[#1f1b16]">
              <Lock size={16} strokeWidth={1.5} aria-hidden="true" className="text-[#b84a27]" />
              <h1 className="text-xl font-medium">Store admin</h1>
            </div>
            <p className="mt-2 text-sm text-[#5e554a]">
              Sign in with your administrator passcode to add shoes, manage inventory, and review
              customer orders.
            </p>

            <div className="mt-5">
              <label htmlFor="admin-pass" className="block text-xs text-[#5e554a]">
                Admin passcode
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter passcode"
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              />
            </div>

            {loginError ? (
              <p role="alert" className="mt-3 text-xs text-[#dc2626]">
                {loginError}
              </p>
            ) : null}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              disabled={loggingIn}
              className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#1f1b16] px-4 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#342e26] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 disabled:opacity-50 sm:h-10"
            >
              {loggingIn ? 'Signing in' : 'Sign in to admin'}
            </motion.button>
          </form>
        </div>
      </div>
    );
  }

  const metrics = overview?.metrics || {
    totalRevenueCents: 0,
    orderCount: 0,
    pendingCount: 0,
    totalStock: 0,
  };

  return (
    <div className="min-h-screen bg-[#f7f4ee] text-[#1f1b16]">
      <header className="border-b border-[#1f1b16]/10 bg-[#fdfbf7]">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[#1f1b16]/12 bg-[#f7f4ee] px-3 text-xs font-medium text-[#1f1b16] hover:bg-[#efe9df] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-9"
            >
              <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Storefront</span>
            </button>
            <span className="truncate text-base font-medium">Alder &amp; Sole admin</span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[#1f1b16]/12 px-3 text-xs font-medium text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-9"
          >
            <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {banner ? (
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border border-[#1f1b16]/12 bg-[#fdfbf7] px-4 py-3 text-sm ${
              banner.type === 'error' ? 'text-[#dc2626]' : 'text-[#1f1b16]'
            }`}
          >
            {banner.text}
          </div>
        ) : null}

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5">
            <p className="text-xs text-[#6b6257]">Gross order volume</p>
            <p className="mt-2 font-mono text-xl font-medium tabular-nums text-[#1f1b16] sm:text-2xl">
              {formatCurrency(metrics.totalRevenueCents)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5">
            <p className="text-xs text-[#6b6257]">Total orders</p>
            <p className="mt-2 font-mono text-xl font-medium tabular-nums text-[#1f1b16] sm:text-2xl">
              {metrics.orderCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5">
            <p className="text-xs text-[#6b6257]">Orders to fulfill</p>
            <p className="mt-2 font-mono text-xl font-medium tabular-nums text-[#b84a27] sm:text-2xl">
              {metrics.pendingCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5">
            <p className="text-xs text-[#6b6257]">Pairs in stock</p>
            <p className="mt-2 font-mono text-xl font-medium tabular-nums text-[#1f1b16] sm:text-2xl">
              {metrics.totalStock}
            </p>
          </div>
        </div>

        {/* Add New Shoe Form */}
        <form
          onSubmit={handleAddProduct}
          className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-medium text-[#1f1b16]">Add new shoe</h2>
              <p className="mt-0.5 text-xs text-[#6b6257]">
                Publish a new footwear silhouette directly to the live store catalog
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="prod-name" className="block text-xs text-[#5e554a]">
                Shoe name
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Meridian Derby"
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-cat" className="block text-xs text-[#5e554a]">
                Category
              </label>
              <select
                id="prod-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-xs text-[#5e554a]">
                Price (USD)
              </label>
              <input
                id="prod-price"
                type="number"
                min="10"
                max="5000"
                step="0.01"
                required
                value={priceDollars}
                onChange={(e) => setPriceDollars(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-base tabular-nums text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-color" className="block text-xs text-[#5e554a]">
                Colorway
              </label>
              <input
                id="prod-color"
                type="text"
                required
                value={colorway}
                onChange={(e) => setColorway(e.target.value)}
                placeholder="Walnut / Natural Gum"
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-upper" className="block text-xs text-[#5e554a]">
                Upper material
              </label>
              <input
                id="prod-upper"
                type="text"
                required
                value={upperMaterial}
                onChange={(e) => setUpperMaterial(e.target.value)}
                placeholder="Full-grain calfskin"
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-outsole" className="block text-xs text-[#5e554a]">
                Outsole
              </label>
              <input
                id="prod-outsole"
                type="text"
                required
                value={outsole}
                onChange={(e) => setOutsole(e.target.value)}
                placeholder="Sidewall-stitched Vibram"
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-drop" className="block text-xs text-[#5e554a]">
                Heel-toe drop (mm)
              </label>
              <input
                id="prod-drop"
                type="number"
                min="0"
                max="30"
                required
                value={dropMm}
                onChange={(e) => setDropMm(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-base tabular-nums text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-weight" className="block text-xs text-[#5e554a]">
                Single shoe weight (g)
              </label>
              <input
                id="prod-weight"
                type="number"
                min="100"
                max="1200"
                required
                value={weightG}
                onChange={(e) => setWeightG(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-base tabular-nums text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-img" className="block text-xs text-[#5e554a]">
                Product image URL or upload
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="prod-img"
                  type="text"
                  required
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="h-11 min-w-0 flex-1 rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-xs"
                />
                <label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#1f1b16]/14 bg-[#efe9df] px-3 text-xs font-medium text-[#1f1b16] hover:bg-[#e5ddd0] focus-within:outline-2 focus-within:outline-[#b84a27] sm:h-10">
                  <Upload size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{uploadingImage ? 'Uploading' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="prod-desc" className="block text-xs text-[#5e554a]">
              Description
            </label>
            <textarea
              id="prod-desc"
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Built on an anatomical last with stitched leather welt and replaceable rubber outsole."
              className="mt-1.5 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] p-3 text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:text-sm"
            />
          </div>

          <div className="mt-4">
            <span className="block text-xs text-[#5e554a]">Initial stock by US size</span>
            <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {SIZES.map((label) => (
                <div key={label}>
                  <label htmlFor={`stock-${label}`} className="block font-mono text-xs text-[#6b6257]">
                    {label}
                  </label>
                  <input
                    id={`stock-${label}`}
                    type="number"
                    min="0"
                    max="999"
                    value={sizes[label]}
                    onChange={(e) =>
                      setSizes((prev) => ({ ...prev, [label]: Number(e.target.value) }))
                    }
                    className="mt-1 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-2.5 font-mono text-base tabular-nums text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-9 sm:text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.12, ease: EASE_OUT }}
              disabled={savingProduct}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#b84a27] px-5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 disabled:opacity-50 sm:h-10 sm:w-auto"
            >
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{savingProduct ? 'Publishing' : 'Publish shoe'}</span>
            </motion.button>
          </div>
        </form>

        {/* Product Inventory Table */}
        <section className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5 sm:p-6">
          <h2 className="text-lg font-medium text-[#1f1b16]">Catalog inventory</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#1f1b16]/10 text-xs font-normal text-[#6b6257]">
                  <th className="pb-2.5 font-normal">Product</th>
                  <th className="pb-2.5 font-normal">Category</th>
                  <th className="pb-2.5 font-normal">Price</th>
                  <th className="pb-2.5 font-normal">Stock</th>
                  <th className="pb-2.5 text-right font-normal">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f1b16]/8">
                {(overview?.shoes || []).map((shoe) => (
                  <tr key={shoe.id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={shoe.image_url}
                          alt={shoe.name}
                          className="h-10 w-10 rounded-lg object-cover"
                        />
                        <div>
                          <p className="font-medium text-[#1f1b16]">{shoe.name}</p>
                          <p className="text-xs text-[#6b6257]">{shoe.colorway}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#5e554a]">{shoe.category}</td>
                    <td className="py-3 pr-4 font-mono text-sm tabular-nums text-[#1f1b16]">
                      {formatCurrency(shoe.price_cents)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-[#5e554a]">
                      {shoe.total_stock} pairs
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteShoe(shoe)}
                        aria-label={`Remove ${shoe.name}`}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#1f1b16]/12 px-2.5 text-xs text-[#5e554a] hover:border-[#dc2626]/30 hover:text-[#dc2626] focus-visible:outline-2 focus-visible:outline-[#b84a27] sm:h-8"
                      >
                        <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Private Admin Order & Payment Records */}
        <section className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-medium text-[#1f1b16]">Customer orders &amp; payments</h2>
              <p className="mt-0.5 text-xs text-[#6b6257]">
                Private store records visible only to administrators
              </p>
            </div>
            {loading ? <span className="text-xs text-[#6b6257]">Refreshing</span> : null}
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#1f1b16]/10 text-xs font-normal text-[#6b6257]">
                  <th className="pb-2.5 font-normal">Order</th>
                  <th className="pb-2.5 font-normal">Customer</th>
                  <th className="pb-2.5 font-normal">Items</th>
                  <th className="pb-2.5 font-normal">Payment</th>
                  <th className="pb-2.5 font-normal">Total</th>
                  <th className="pb-2.5 text-right font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f1b16]/8">
                {(overview?.orders || []).map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 pr-3 align-top">
                      <p className="font-mono text-xs font-medium text-[#1f1b16]">
                        {ord.order_number}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-[#6b6257]">
                        {formatShortDate(ord.created_at)}
                      </p>
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <p className="font-medium text-[#1f1b16]">{ord.customer_name}</p>
                      <p className="font-mono text-xs text-[#5e554a]">{ord.customer_phone}</p>
                      <p className="max-w-[200px] truncate text-xs text-[#6b6257]">
                        {ord.shipping_address}
                      </p>
                    </td>
                    <td className="py-3 pr-3 align-top font-mono text-xs text-[#5e554a]">
                      {ord.items.map((i, idx) => (
                        <div key={idx}>
                          {i.quantity}x {i.shoe_name} ({i.size_label})
                        </div>
                      ))}
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <p className="font-mono text-xs text-[#1f1b16]">
                        {ord.payment_method === 'bkash'
                          ? 'bKash'
                          : ord.payment_method === 'nagad'
                            ? 'Nagad'
                            : ord.payment_method === 'cod'
                              ? 'Cash on Delivery'
                              : 'Card'}
                      </p>
                      <p className="font-mono text-xs text-[#6b6257]">{ord.payment_reference}</p>
                    </td>
                    <td className="py-3 pr-3 align-top font-mono text-sm tabular-nums text-[#1f1b16]">
                      {formatCurrency(ord.total_cents)}
                    </td>
                    <td className="py-3 text-right align-top">
                      <select
                        aria-label={`Order status for ${ord.order_number}`}
                        value={ord.status}
                        onChange={(e) => handleOrderStatusChange(ord.order_number, e.target.value)}
                        className="h-9 rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-2 font-mono text-xs text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-8"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
