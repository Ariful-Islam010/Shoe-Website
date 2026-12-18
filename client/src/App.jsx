import { ArrowRight, Menu, Search, ShoppingBag, Wallet, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BagDrawer } from './components/BagDrawer';
import { AnimatedCurrency, EASE_OUT, FadeRise } from './components/MotionPrimitives';
import { OrdersSection } from './components/OrdersSection';
import { ShoeCard } from './components/ShoeCard';
import { ShoeDetailModal } from './components/ShoeDetailModal';
import { WalletSection } from './components/WalletSection';
import { formatCurrency } from './lib/format';

const CATEGORIES = ['All', 'Runner', 'Court', 'Trail', 'Loafer', 'Boot', 'Slip-On'];

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export default function App() {
  const [shoes, setShoes] = useState([]);
  const [walletData, setWalletData] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  const [bag, setBag] = useState([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [inspectedShoe, setInspectedShoe] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [shoesRes, walletRes, ordersRes] = await Promise.all([
        apiRequest('/api/shoes'),
        apiRequest('/api/wallet'),
        apiRequest('/api/orders'),
      ]);
      setShoes(shoesRes.shoes || []);
      setWalletData(walletRes);
      setOrders(ordersRes.orders || []);
    } catch (err) {
      setLoadError(err.message || 'Unable to connect to store database');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const filteredShoes = useMemo(() => {
    let list = [...shoes];
    if (activeCategory !== 'All') {
      list = list.filter((s) => s.category === activeCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.colorway.toLowerCase().includes(q) ||
          s.upper_material.toLowerCase().includes(q)
      );
    }
    if (sortBy === 'price-asc') {
      list.sort((a, b) => a.price_cents - b.price_cents);
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => b.price_cents - a.price_cents);
    }
    return list;
  }, [shoes, activeCategory, searchQuery, sortBy]);

  function handleAddToBag(shoe, sizeLabel) {
    setBag((prev) => {
      const existing = prev.find(
        (item) => item.shoeId === shoe.id && item.sizeLabel === sizeLabel
      );
      if (existing) {
        return prev.map((item) =>
          item.shoeId === shoe.id && item.sizeLabel === sizeLabel
            ? { ...item, quantity: Math.min(10, item.quantity + 1) }
            : item
        );
      }
      return [
        ...prev,
        {
          shoeId: shoe.id,
          name: shoe.name,
          sizeLabel,
          priceCents: shoe.price_cents,
          imageUrl: shoe.image_url,
          quantity: 1,
        },
      ];
    });
  }

  function handleUpdateQty(shoeId, sizeLabel, delta) {
    setBag((prev) =>
      prev
        .map((item) =>
          item.shoeId === shoeId && item.sizeLabel === sizeLabel
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function handleRemoveItem(shoeId, sizeLabel) {
    setBag((prev) =>
      prev.filter((item) => !(item.shoeId === shoeId && item.sizeLabel === sizeLabel))
    );
  }

  async function handleSendMoney(payload) {
    const res = await apiRequest('/api/wallet/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWalletData(res.wallet);
    return res;
  }

  async function handleTopUp(payload) {
    const res = await apiRequest('/api/wallet/topup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWalletData(res.wallet);
    return res;
  }

  async function handlePlaceOrder(payload) {
    const res = await apiRequest('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWalletData(res.wallet);
    setShoes(res.shoes);
    setOrders((prev) => [res.order, ...prev]);
    setBag([]);
    return res.order;
  }

  async function handleCancelOrder(orderNumber) {
    const res = await apiRequest(`/api/orders/${encodeURIComponent(orderNumber)}/cancel`, {
      method: 'POST',
    });
    setWalletData(res.wallet);
    setShoes(res.shoes);
    setOrders(res.orders);
    return res.order;
  }

  const bagCount = bag.reduce((sum, item) => sum + item.quantity, 0);
  const walletBalanceCents = walletData?.primary?.balance_cents ?? 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f7f4ee] text-[#1f1b16]">
        {/* Header */}
        <header className="sticky top-0 z-40 border-b border-[#1f1b16]/10 bg-[#f7f4ee]/92 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <a href="#top" className="flex items-center gap-2.5 text-[#1f1b16]">
              {/* Flat geometric sole-stitch glyph */}
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-[#b84a27]"
              >
                <rect
                  x="3"
                  y="5"
                  width="18"
                  height="14"
                  rx="7"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
                <path
                  d="M7.5 12h9"
                  stroke="#1f1b16"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeDasharray="2.5 3"
                />
              </svg>
              <span className="text-base font-medium tracking-[-0.01em]">Alder &amp; Sole</span>
            </a>

            <nav className="hidden items-center gap-7 text-sm text-[#5e554a] md:flex">
              <a href="#collection" className="transition-colors duration-150 hover:text-[#1f1b16]">
                Collection
              </a>
              <a href="#materials" className="transition-colors duration-150 hover:text-[#1f1b16]">
                Materials
              </a>
              <a href="#wallet" className="transition-colors duration-150 hover:text-[#1f1b16]">
                Wallet &amp; Pay
              </a>
              <a href="#orders" className="transition-colors duration-150 hover:text-[#1f1b16]">
                Orders
              </a>
            </nav>

            <div className="flex items-center gap-2.5">
              <a
                href="#wallet"
                className="hidden h-9 items-center gap-2 rounded-lg border border-[#1f1b16]/12 bg-[#fdfbf7] px-3 text-xs text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df] sm:inline-flex"
              >
                <Wallet size={15} strokeWidth={1.5} className="text-[#7b7266]" />
                <AnimatedCurrency cents={walletBalanceCents} className="font-mono font-medium" />
              </a>

              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setBagOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#1f1b16] px-3.5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#342e26]"
              >
                <ShoppingBag size={15} strokeWidth={1.5} />
                <span>Bag</span>
                <span className="font-mono text-xs tabular-nums text-[#fdfbf7]/80">
                  {bagCount}
                </span>
              </motion.button>

              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1f1b16]/12 bg-[#fdfbf7] text-[#1f1b16] md:hidden"
              >
                {mobileNavOpen ? <X size={16} strokeWidth={1.5} /> : <Menu size={16} strokeWidth={1.5} />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileNavOpen ? (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] px-4 py-3 md:hidden"
              >
                <div className="flex flex-col gap-2 text-sm text-[#1f1b16]">
                  <a
                    href="#collection"
                    onClick={() => setMobileNavOpen(false)}
                    className="rounded-lg px-2 py-2 hover:bg-[#efe9df]"
                  >
                    Collection
                  </a>
                  <a
                    href="#materials"
                    onClick={() => setMobileNavOpen(false)}
                    className="rounded-lg px-2 py-2 hover:bg-[#efe9df]"
                  >
                    Materials
                  </a>
                  <a
                    href="#wallet"
                    onClick={() => setMobileNavOpen(false)}
                    className="rounded-lg px-2 py-2 hover:bg-[#efe9df]"
                  >
                    Wallet &amp; Pay ({formatCurrency(walletBalanceCents)})
                  </a>
                  <a
                    href="#orders"
                    onClick={() => setMobileNavOpen(false)}
                    className="rounded-lg px-2 py-2 hover:bg-[#efe9df]"
                  >
                    Orders
                  </a>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </header>

        <main id="top">
          {/* Hero Split */}
          <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 md:pt-20 md:pb-24 lg:px-8">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-6">
                <FadeRise>
                  <p className="font-mono text-xs text-[#7b7266]">
                    Last 04 · Resoleable leather &amp; crepe footwear
                  </p>
                  <h1
                    style={{ fontFamily: 'var(--font-serif)' }}
                    className="mt-4 text-5xl leading-[1.03] font-normal tracking-[-0.025em] text-[#1f1b16] sm:text-6xl lg:text-[68px]"
                  >
                    Footwear built to be resoled, worn daily
                  </h1>
                  <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#5e554a]">
                    Full-grain calfskin uppers stitched to replaceable natural crepe and Vibram
                    outsoles. Includes an instant dummy member wallet for peer transfers and store
                    checkout.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <motion.a
                      href="#collection"
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.12, ease: EASE_OUT }}
                      className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#b84a27] px-6 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e]"
                    >
                      <span>Explore collection</span>
                      <ArrowRight size={16} strokeWidth={1.5} />
                    </motion.a>

                    <a
                      href="#wallet"
                      className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#1f1b16]/14 bg-[#fdfbf7] px-5 text-sm font-medium text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df]"
                    >
                      <span>Open dummy wallet</span>
                    </a>
                  </div>
                </FadeRise>
              </div>

              <div className="lg:col-span-6">
                <FadeRise delay={0.08}>
                  <div className="relative overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-[#efe9df]/40">
                    <img
                      src="/images/hero-shoe.jpg"
                      alt="Alder & Sole oatmeal suede and natural crepe sneaker on warm limestone"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex items-center justify-between border-t border-[#1f1b16]/10 bg-[#fdfbf7]/92 px-5 py-3.5 font-mono text-xs text-[#5e554a]">
                      <span>Archive silhouette · Oatmeal / Crepe</span>
                      <span className="tabular-nums text-[#1f1b16]">$185.00</span>
                    </div>
                  </div>
                </FadeRise>
              </div>
            </div>

            {/* Quiet Craft Spec Strip */}
            <div className="stitch-divider mt-14 grid grid-cols-2 gap-6 pt-8 md:grid-cols-4">
              <div>
                <p className="font-mono text-xs text-[#7b7266]">Construction</p>
                <p className="mt-1 text-sm font-medium text-[#1f1b16]">
                  Goodyear &amp; sidewall stitch
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-[#7b7266]">Outsoles</p>
                <p className="mt-1 text-sm font-medium text-[#1f1b16]">
                  Plantation crepe &amp; Vibram
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-[#7b7266]">Persistence</p>
                <p className="mt-1 text-sm font-medium text-[#1f1b16]">
                  SQLite inventory &amp; ledger
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-[#7b7266]">Checkout</p>
                <p className="mt-1 text-sm font-medium text-[#1f1b16]">
                  Dummy wallet &amp; test card
                </p>
              </div>
            </div>
          </section>

          {/* Collection Grid */}
          <section id="collection" className="border-t border-[#1f1b16]/10 py-16 md:py-24">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="font-mono text-xs text-[#7b7266]">Six core silhouettes</p>
                  <h2 className="mt-2 text-3xl font-normal tracking-[-0.015em] text-[#1f1b16]">
                    The collection
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search
                      size={15}
                      strokeWidth={1.5}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#7b7266]"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search"
                      aria-label="Search shoes"
                      className="h-10 w-52 rounded-lg border border-[#1f1b16]/14 bg-[#fdfbf7] pr-3 pl-9 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#b84a27] focus:outline-none"
                    />
                  </div>

                  <select
                    aria-label="Sort shoes"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="h-10 rounded-lg border border-[#1f1b16]/14 bg-[#fdfbf7] px-3 text-sm text-[#1f1b16] focus:border-[#b84a27] focus:outline-none"
                  >
                    <option value="featured">Featured order</option>
                    <option value="price-asc">Price: Low to high</option>
                    <option value="price-desc">Price: High to low</option>
                  </select>
                </div>
              </div>

              {/* Animated Category Tabs */}
              <div
                className="mt-6 flex flex-wrap gap-1.5 rounded-xl border border-[#1f1b16]/10 bg-[#efe9df]/60 p-1.5 sm:inline-flex"
                role="tablist"
                aria-label="Filter by footwear category"
              >
                {CATEGORIES.map((category) => {
                  const active = activeCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveCategory(category)}
                      className={`relative h-8 rounded-lg px-3.5 text-sm transition-colors duration-150 ${
                        active ? 'text-[#fdfbf7]' : 'text-[#5e554a] hover:text-[#1f1b16]'
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="active-category-pill"
                          transition={{ duration: 0.22, ease: EASE_OUT }}
                          className="absolute inset-0 rounded-lg bg-[#1f1b16]"
                        />
                      ) : null}
                      <span className="relative z-10">{category}</span>
                    </button>
                  );
                })}
              </div>

              {loading ? (
                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2].map((skeleton) => (
                    <div
                      key={skeleton}
                      className="h-96 rounded-2xl border border-[#1f1b16]/8 bg-[#fdfbf7] p-4"
                    >
                      <div className="aspect-[4/3] rounded-xl bg-[#efe9df]" />
                      <div className="mt-4 h-4 w-1/2 rounded bg-[#efe9df]" />
                      <div className="mt-2 h-3 w-1/3 rounded bg-[#efe9df]" />
                    </div>
                  ))}
                </div>
              ) : loadError ? (
                <div className="mt-8 rounded-2xl border border-[#dc2626]/25 bg-[#fdfbf7] p-6">
                  <p className="text-sm font-medium text-[#dc2626]">{loadError}</p>
                  <button
                    type="button"
                    onClick={loadInitialData}
                    className="mt-3 inline-flex h-9 items-center rounded-lg bg-[#1f1b16] px-4 text-xs font-medium text-[#fdfbf7]"
                  >
                    Retry connection
                  </button>
                </div>
              ) : filteredShoes.length === 0 ? (
                <div className="mt-8 rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-8 text-center">
                  <p className="text-sm text-[#5e554a]">No silhouettes match that filter</p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('All');
                      setSearchQuery('');
                    }}
                    className="mt-3 inline-flex h-9 items-center rounded-lg border border-[#1f1b16]/14 px-4 text-xs font-medium text-[#1f1b16] hover:bg-[#efe9df]"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredShoes.map((shoe, idx) => (
                    <ShoeCard
                      key={shoe.id}
                      shoe={shoe}
                      index={idx}
                      onAddToBag={handleAddToBag}
                      onInspect={setInspectedShoe}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Materials & Construction Spec Section */}
          <section id="materials" className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] py-16 md:py-24">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <p className="font-mono text-xs text-[#7b7266]">Material ledger</p>
                  <h2 className="mt-2 text-3xl font-normal tracking-[-0.015em] text-[#1f1b16]">
                    Built in layers that come apart cleanly
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-[#5e554a]">
                    Most cemented sneakers end in landfill once the outsole wears flat. Every Alder
                    &amp; Sole pair locks upper to sole with mechanical thread so a local cobbler
                    can swap the tread in under an hour.
                  </p>
                </div>

                <div className="lg:col-span-7">
                  <div className="divide-y divide-[#1f1b16]/10 rounded-2xl border border-[#1f1b16]/10 bg-[#f7f4ee]">
                    {[
                      {
                        layer: '01 · Upper',
                        title: '1.6mm Tuscan calfskin & waxed suede',
                        detail: 'Drum-dyed without heavy plastic topcoats so creases age evenly.',
                      },
                      {
                        layer: '02 · Footbed',
                        title: '4mm Portuguese granulated cork',
                        detail: 'Compresses gradually to match your arch and heel pressure map.',
                      },
                      {
                        layer: '03 · Midsole',
                        title: 'Vegetable-tanned leather board',
                        detail: 'Absorbs moisture across long walks without synthetic foam collapse.',
                      },
                      {
                        layer: '04 · Outsole',
                        title: 'Sidewall-stitched gum & Vibram Megagrip',
                        detail: 'Stitched through a 360-degree channel so soles can be replaced twice.',
                      },
                    ].map((row) => (
                      <div
                        key={row.layer}
                        className="grid gap-2 p-5 sm:grid-cols-12 sm:items-baseline"
                      >
                        <span className="font-mono text-xs text-[#7b7266] sm:col-span-3">
                          {row.layer}
                        </span>
                        <div className="sm:col-span-9">
                          <h3 className="text-sm font-medium text-[#1f1b16]">{row.title}</h3>
                          <p className="mt-1 text-sm text-[#5e554a]">{row.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Dummy Money Sending & Member Wallet */}
          <WalletSection
            walletData={walletData}
            onSendMoney={handleSendMoney}
            onTopUp={handleTopUp}
          />

          {/* Persisted Orders */}
          <OrdersSection orders={orders} onCancelOrder={handleCancelOrder} />
        </main>

        {/* Footer */}
        <footer className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] py-12">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
            <div>
              <p className="text-sm font-medium text-[#1f1b16]">Alder &amp; Sole</p>
              <p className="mt-1 text-xs text-[#7b7266]">
                Architectural footwear catalog with SQLite persistence and dummy wallet transfers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-[#7b7266]">
              <a href="#collection" className="hover:text-[#1f1b16]">
                Collection
              </a>
              <a href="#wallet" className="hover:text-[#1f1b16]">
                Dummy wallet
              </a>
              <a href="#orders" className="hover:text-[#1f1b16]">
                Orders
              </a>
              <span>© {new Date().getFullYear()} Alder &amp; Sole</span>
            </div>
          </div>
        </footer>

        <ShoeDetailModal
          shoe={inspectedShoe}
          onClose={() => setInspectedShoe(null)}
          onAddToBag={handleAddToBag}
        />

        <BagDrawer
          isOpen={bagOpen}
          onClose={() => setBagOpen(false)}
          bag={bag}
          walletBalanceCents={walletBalanceCents}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onPlaceOrder={handlePlaceOrder}
        />
      </div>
    </MotionConfig>
  );
}
