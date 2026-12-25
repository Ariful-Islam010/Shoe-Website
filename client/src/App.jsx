import { ArrowRight, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPortal } from './components/AdminPortal';
import { BagDrawer } from './components/BagDrawer';
import { EASE_OUT, FadeRise } from './components/MotionPrimitives';
import { ShoeCard } from './components/ShoeCard';
import { ShoeDetailModal } from './components/ShoeDetailModal';

const CATEGORIES = ['All', 'Runner', 'Court', 'Trail', 'Loafer', 'Boot', 'Slip-On'];

const HERO_LINEUP = [
  { label: 'Runner', category: 'Runner' },
  { label: 'Court', category: 'Court' },
  { label: 'Trail', category: 'Trail' },
  { label: 'Boot', category: 'Boot' },
  { label: 'Loafer', category: 'Loafer' },
  { label: 'Slip-On', category: 'Slip-On' },
];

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

function HeroCollectionShowcase({ onSelectCategory }) {
  return (
    <figure className="overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-2 shadow-[0_24px_60px_-36px_rgba(31,27,22,0.22)]">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#f7f4ee]">
        <img
          src="/images/hero-collection.jpg"
          alt="Alder & Sole six-shoe studio collection on stepped limestone plinths: Vesper Loafer, Dune Chukka Boot, Ridge 04 Trail, Kestrel 01 Runner, Solis Court, and Atelier Mule"
          fetchPriority="high"
          className="h-full w-full object-cover object-center"
        />
      </div>

      <figcaption className="flex flex-col gap-3 px-2 pt-3 pb-1 sm:flex-row sm:items-center sm:justify-between">
        <span className="shrink-0 whitespace-nowrap font-mono text-xs text-[#5e554a]">
          Studio lineup
        </span>

        <div
          className="flex flex-wrap items-center gap-1.5 sm:justify-end"
          aria-label="Jump to footwear category"
        >
          {HERO_LINEUP.map((item) => (
            <button
              key={item.category}
              type="button"
              onClick={() => onSelectCategory(item.category)}
              className="inline-flex h-9 items-center whitespace-nowrap rounded-md border border-[#1f1b16]/10 bg-[#f7f4ee] px-2.5 font-mono text-xs text-[#5e554a] transition-colors duration-150 hover:border-[#1f1b16]/25 hover:bg-[#efe9df] hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-7 sm:px-2 sm:text-[11px]"
            >
              {item.label}
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}

export default function App() {
  const [route, setRoute] = useState(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'store'
  );

  const [shoes, setShoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  const [bag, setBag] = useState([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [inspectedShoe, setInspectedShoe] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'store');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigateTo(target) {
    if (target === 'admin') {
      window.history.pushState({}, '', '/admin');
      setRoute('admin');
      window.scrollTo({ top: 0 });
    } else {
      window.history.pushState({}, '', '/');
      setRoute('store');
      window.scrollTo({ top: 0 });
    }
  }

  const loadShoes = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await apiRequest('/api/shoes');
      setShoes(res.shoes || []);
    } catch (err) {
      setLoadError(err.message || 'Unable to load footwear catalog');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShoes();
  }, [loadShoes]);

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

  async function handlePlaceOrder(payload) {
    const res = await apiRequest('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setShoes(res.shoes);
    setBag([]);
    return res.order;
  }

  function handleJumpToCategory(category) {
    setActiveCategory(category);
    setSearchQuery('');
    const section = document.getElementById('collection');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  const bagCount = bag.reduce((sum, item) => sum + item.quantity, 0);

  if (route === 'admin') {
    return (
      <MotionConfig reducedMotion="user">
        <AdminPortal
          onBackToStore={() => navigateTo('store')}
          onCatalogChanged={(updatedShoes) => {
            if (Array.isArray(updatedShoes)) setShoes(updatedShoes);
          }}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f7f4ee] text-[#1f1b16]">
        <a
          href="#collection"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#1f1b16] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[#fdfbf7]"
        >
          Skip to collection
        </a>

        {/* Header */}
        <header className="sticky top-0 z-40 border-b border-[#1f1b16]/10 bg-[#f7f4ee]/92 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <a
              href="#top"
              className="flex items-center gap-2.5 rounded-lg text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
            >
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
              <span className="text-base font-medium">Alder &amp; Sole</span>
            </a>

            <nav aria-label="Primary" className="hidden items-center gap-7 text-sm text-[#5e554a] md:flex">
              <a
                href="#collection"
                className="rounded-md py-1 transition-colors duration-150 hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
              >
                Collection
              </a>
            </nav>

            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setBagOpen(true)}
                aria-label={`Open shopping bag, ${bagCount} items`}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1f1b16] px-3.5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#342e26] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-9"
              >
                <ShoppingBag size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Bag</span>
                <span
                  aria-live="polite"
                  className="font-mono text-xs tabular-nums text-[#fdfbf7]/80"
                >
                  {bagCount}
                </span>
              </motion.button>

              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-expanded={mobileNavOpen}
                aria-label="Toggle navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1f1b16]/12 bg-[#fdfbf7] text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 md:hidden"
              >
                {mobileNavOpen ? (
                  <X size={16} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Menu size={16} strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileNavOpen ? (
              <motion.nav
                aria-label="Mobile navigation"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] px-4 py-3 md:hidden"
              >
                <div className="flex flex-col gap-1 text-base text-[#1f1b16]">
                  <a
                    href="#collection"
                    onClick={() => setMobileNavOpen(false)}
                    className="flex min-h-11 items-center rounded-lg px-3 hover:bg-[#efe9df] focus-visible:outline-2 focus-visible:outline-[#b84a27]"
                  >
                    Collection
                  </a>
                </div>
              </motion.nav>
            ) : null}
          </AnimatePresence>
        </header>

        <main id="top">
          {/* Hero Split with Multi-Shoe Studio Showcase */}
          <section className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6 md:pt-14 md:pb-24 lg:px-8">
            <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="min-w-0 lg:col-span-5">
                <FadeRise>
                  <h1
                    style={{ fontFamily: 'var(--font-serif)' }}
                    className="text-[36px] leading-[1.05] font-normal tracking-[-0.025em] text-[#1f1b16] sm:text-5xl lg:text-[62px]"
                  >
                    Footwear built to be resoled, worn daily
                  </h1>
                  <p className="mt-4 max-w-md text-base leading-relaxed text-[#5e554a] sm:mt-5 sm:text-lg">
                    Full-grain calfskin and suede uppers stitched to replaceable natural crepe and
                    Vibram outsoles. Delivered nationwide with bKash, Nagad, card, or Cash on
                    Delivery.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
                    <motion.a
                      href="#collection"
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.12, ease: EASE_OUT }}
                      className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#b84a27] px-6 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
                    >
                      <span>Explore collection</span>
                      <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </motion.a>
                  </div>

                  <dl className="stitch-divider mt-8 grid grid-cols-3 gap-3 pt-5 sm:mt-9 sm:gap-4">
                    <div className="min-w-0">
                      <dt className="font-mono text-xs text-[#6b6257]">Lineup</dt>
                      <dd className="mt-1 text-xs font-medium text-[#1f1b16] sm:text-sm">
                        6 silhouettes
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-mono text-xs text-[#6b6257]">Outsoles</dt>
                      <dd className="mt-1 text-xs font-medium text-[#1f1b16] sm:text-sm">
                        Crepe &amp; Vibram
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-mono text-xs text-[#6b6257]">Delivery</dt>
                      <dd className="mt-1 text-xs font-medium text-[#1f1b16] sm:text-sm">
                        Nationwide
                      </dd>
                    </div>
                  </dl>
                </FadeRise>
              </div>

              <div className="min-w-0 lg:col-span-7">
                <FadeRise delay={0.06}>
                  <HeroCollectionShowcase onSelectCategory={handleJumpToCategory} />
                </FadeRise>
              </div>
            </div>
          </section>

          {/* Collection Grid */}
          <section id="collection" className="scroll-mt-16 border-t border-[#1f1b16]/10 py-14 md:py-24">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
                <div>
                  <h2 className="text-2xl font-normal tracking-[-0.015em] text-[#1f1b16] sm:text-3xl">
                    The collection
                  </h2>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                  <div className="relative flex-1 sm:flex-initial">
                    <Search
                      size={16}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#6b6257]"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search"
                      aria-label="Search shoes"
                      className="h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#fdfbf7] pr-3 pl-9 text-base text-[#1f1b16] placeholder:text-[#6b6257] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:w-52 sm:text-sm"
                    />
                  </div>

                  <select
                    aria-label="Sort shoes"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#fdfbf7] px-3 text-base text-[#1f1b16] focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:w-auto sm:text-sm"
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
                      className={`relative inline-flex h-10 items-center rounded-lg px-3.5 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-1 sm:h-8 ${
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
                      <div className="aspect-[4/3] rounded-lg bg-[#efe9df]" />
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
                    onClick={loadShoes}
                    className="mt-3 inline-flex h-10 items-center rounded-lg bg-[#1f1b16] px-4 text-xs font-medium text-[#fdfbf7] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
                  >
                    Retry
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
                    className="mt-3 inline-flex h-10 items-center rounded-lg border border-[#1f1b16]/14 px-4 text-xs font-medium text-[#1f1b16] hover:bg-[#efe9df] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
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
        </main>

        {/* Footer */}
        <footer className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] py-12">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
            <div>
              <p className="text-sm font-medium text-[#1f1b16]">Alder &amp; Sole</p>
              <p className="mt-1 text-xs text-[#6b6257]">
                Leather and crepe footwear · Dhaka &amp; nationwide delivery
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-[#6b6257]">
              <a
                href="#collection"
                className="inline-flex min-h-9 items-center rounded-md hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
              >
                Collection
              </a>
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="inline-flex min-h-9 items-center rounded-md hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
              >
                Store admin
              </button>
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
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onPlaceOrder={handlePlaceOrder}
        />
      </div>
    </MotionConfig>
  );
}
