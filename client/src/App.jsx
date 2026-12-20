import { ArrowRight, Menu, Pause, Play, Search, ShoppingBag, X } from 'lucide-react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPortal } from './components/AdminPortal';
import { BagDrawer } from './components/BagDrawer';
import { EASE_OUT, FadeRise } from './components/MotionPrimitives';
import { ShoeCard } from './components/ShoeCard';
import { ShoeDetailModal } from './components/ShoeDetailModal';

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

const SHOWROOM_REEL = [
  {
    src: '/images/hero-shoe.jpg',
    caption: '01 · Limestone & natural crepe',
    alt: 'Alder & Sole oatmeal suede and natural crepe sneaker on warm limestone',
    from: { scale: 1.02, x: '-2%', y: '0%' },
    to: { scale: 1.12, x: '2%', y: '-1.5%' },
  },
  {
    src: '/images/shoe-runner.jpg',
    caption: '02 · Full-grain calfskin & knit',
    alt: 'Kestrel 01 runner in bone leather and terracotta',
    from: { scale: 1.12, x: '2%', y: '1%' },
    to: { scale: 1.03, x: '-2%', y: '-1%' },
  },
  {
    src: '/images/shoe-court.jpg',
    caption: '03 · Sidewall-stitched gum cupsole',
    alt: 'Solis Court sneaker in chalk calfskin and raw gum sole',
    from: { scale: 1.04, x: '-1.5%', y: '-1%' },
    to: { scale: 1.13, x: '1.5%', y: '1%' },
  },
  {
    src: '/images/shoe-trail.jpg',
    caption: '04 · Olive suede & Vibram lug',
    alt: 'Ridge 04 technical trail shoe in olive moss suede',
    from: { scale: 1.11, x: '1.5%', y: '-1.5%' },
    to: { scale: 1.03, x: '-1.5%', y: '1.5%' },
  },
  {
    src: '/images/shoe-loafer.jpg',
    caption: '05 · Goodyear-welted espresso suede',
    alt: 'Vesper Loafer in espresso suede with stacked welt',
    from: { scale: 1.03, x: '-2%', y: '1%' },
    to: { scale: 1.12, x: '2%', y: '-1%' },
  },
];

const REEL_DURATION_MS = 4200;

function MovingHeroShoe() {
  const shouldReduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (shouldReduceMotion || !playing) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SHOWROOM_REEL.length);
    }, REEL_DURATION_MS);
    return () => clearInterval(timer);
  }, [shouldReduceMotion, playing]);

  const currentShot = SHOWROOM_REEL[activeIndex];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-[#f7f4ee]">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f7f4ee]">
        <AnimatePresence initial={false}>
          <motion.img
            key={currentShot.src}
            src={currentShot.src}
            alt={currentShot.alt}
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, ...currentShot.from }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : playing
                  ? { opacity: 1, ...currentShot.to }
                  : { opacity: 1, scale: 1.05, x: '0%', y: '0%' }
            }
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{
              opacity: { duration: 0.9, ease: EASE_OUT },
              scale: { duration: REEL_DURATION_MS / 1000 + 0.9, ease: 'linear' },
              x: { duration: REEL_DURATION_MS / 1000 + 0.9, ease: 'linear' },
              y: { duration: REEL_DURATION_MS / 1000 + 0.9, ease: 'linear' },
            }}
            className="absolute inset-0 h-full w-full object-cover will-change-transform"
          />
        </AnimatePresence>
      </div>

      {/* Subtle continuous progress bar */}
      {!shouldReduceMotion && playing ? (
        <div className="h-[2px] w-full bg-[#1f1b16]/8">
          <motion.div
            key={`bar-${activeIndex}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: REEL_DURATION_MS / 1000, ease: 'linear' }}
            style={{ transformOrigin: 'left' }}
            className="h-full w-full bg-[#b84a27]"
          />
        </div>
      ) : (
        <div className="h-[2px] w-full bg-[#1f1b16]/8" />
      )}

      <div className="flex items-center justify-between gap-4 bg-[#fdfbf7]/92 px-5 py-3">
        <span className="truncate font-mono text-xs text-[#5e554a]">{currentShot.caption}</span>

        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause showroom reel' : 'Play showroom reel'}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#1f1b16]/12 bg-[#f7f4ee] px-2.5 font-mono text-[11px] text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df]"
        >
          {playing ? <Pause size={12} strokeWidth={1.5} /> : <Play size={12} strokeWidth={1.5} />}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>
      </div>
    </div>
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
        {/* Header */}
        <header className="sticky top-0 z-40 border-b border-[#1f1b16]/10 bg-[#f7f4ee]/92 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <a href="#top" className="flex items-center gap-2.5 text-[#1f1b16]">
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

            <nav className="hidden items-center gap-7 text-sm text-[#5e554a] md:flex">
              <a href="#collection" className="transition-colors duration-150 hover:text-[#1f1b16]">
                Collection
              </a>
            </nav>

            <div className="flex items-center gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setBagOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#1f1b16] px-3.5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#342e26]"
              >
                <ShoppingBag size={16} strokeWidth={1.5} />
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
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </header>

        <main id="top">
          {/* Hero Split with Animated Studio Shoe Cover */}
          <section className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6 md:pt-16 md:pb-24 lg:px-8">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-6">
                <FadeRise>
                  <h1
                    style={{ fontFamily: 'var(--font-serif)' }}
                    className="text-[40px] leading-[1.04] font-normal tracking-[-0.025em] text-[#1f1b16] sm:text-6xl lg:text-[68px]"
                  >
                    Footwear built to be resoled, worn daily
                  </h1>
                  <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#5e554a]">
                    Full-grain calfskin uppers stitched to replaceable natural crepe and Vibram
                    outsoles. Delivered nationwide with bKash, Nagad, card, or Cash on Delivery.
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
                  </div>
                </FadeRise>
              </div>

              <div className="lg:col-span-6">
                <FadeRise delay={0.06}>
                  <MovingHeroShoe />
                </FadeRise>
              </div>
            </div>
          </section>

          {/* Collection Grid */}
          <section id="collection" className="border-t border-[#1f1b16]/10 py-16 md:py-24">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-3xl font-normal tracking-[-0.015em] text-[#1f1b16]">
                    The collection
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search
                      size={16}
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
                    onClick={loadShoes}
                    className="mt-3 inline-flex h-9 items-center rounded-lg bg-[#1f1b16] px-4 text-xs font-medium text-[#fdfbf7]"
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
        </main>

        {/* Footer */}
        <footer className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] py-12">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
            <div>
              <p className="text-sm font-medium text-[#1f1b16]">Alder &amp; Sole</p>
              <p className="mt-1 text-xs text-[#7b7266]">
                Leather and crepe footwear · Dhaka &amp; nationwide delivery
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-[#7b7266]">
              <a href="#collection" className="hover:text-[#1f1b16]">
                Collection
              </a>
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="hover:text-[#1f1b16]"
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
