import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';

gsap.registerPlugin(ScrollTrigger);

const Shoe3DCanvas = lazy(() => import('./Shoe3DCanvas'));

const LAYERS = [
  {
    step: '01 · Upper',
    title: '1.6mm Tuscan calfskin & waxed suede',
    detail: 'Drum-dyed without heavy plastic topcoats so creases age evenly.',
  },
  {
    step: '02 · Footbed',
    title: '4mm Portuguese granulated cork',
    detail: 'Compresses gradually to match your arch and heel pressure map.',
  },
  {
    step: '03 · Midsole',
    title: 'Vegetable-tanned leather board',
    detail: 'Absorbs moisture across long walks without synthetic foam collapse.',
  },
  {
    step: '04 · Outsole',
    title: 'Sidewall-stitched gum & Vibram Megagrip',
    detail: 'Stitched through a 360-degree channel so soles can be replaced twice.',
  },
];

function WebGLFallback() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
      <svg width="160" height="84" viewBox="0 0 160 84" fill="none" aria-hidden="true">
        <path
          d="M14 54h132c3-8 1-14-12-17-18-4-32-12-46-24-8-6-16 2-26 6-14 4-24-4-34-8-10 10-14 26-14 43z"
          fill="#e7dfd2"
          stroke="#1f1b16"
          strokeWidth="1.5"
        />
        <rect x="14" y="57" width="132" height="10" rx="4" fill="#c99f67" stroke="#1f1b16" strokeWidth="1.5" />
      </svg>
      <p className="mt-3 font-mono text-xs text-[#7b7266]">Resoleable four-layer construction</p>
    </div>
  );
}

class CanvasBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return <WebGLFallback />;
    return this.props.children;
  }
}

export function ShoeCraftSection() {
  const sectionRef = useRef(null);
  const scrollStateRef = useRef({ progress: 0 });
  const manualOverrideRef = useRef(false);

  const [activeLayer, setActiveLayer] = useState(0);
  const [viewMode, setViewMode] = useState('scroll');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMq = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onMq);

    return () => {
      window.removeEventListener('resize', onResize);
      mq.removeEventListener?.('change', onMq);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 65%',
        end: 'bottom 45%',
        scrub: 1,
        onUpdate: (self) => {
          if (manualOverrideRef.current) return;
          scrollStateRef.current.progress = self.progress;
          const idx = Math.min(3, Math.floor(self.progress * 4));
          setActiveLayer((prev) => (prev === idx ? prev : idx));
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  function handleModeSelect(mode) {
    setViewMode(mode);
    if (mode === 'exploded') {
      manualOverrideRef.current = true;
      scrollStateRef.current.progress = 0.5;
      setActiveLayer(1);
    } else if (mode === 'assembled') {
      manualOverrideRef.current = true;
      scrollStateRef.current.progress = 0.05;
      setActiveLayer(0);
    } else {
      manualOverrideRef.current = false;
    }
  }

  return (
    <section
      id="materials"
      ref={sectionRef}
      className="border-t border-[#1f1b16]/10 bg-[#fdfbf7] py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          {/* Interactive 3D Layer Canvas (sits cleanly above text on mobile) */}
          <div className="lg:sticky lg:top-24 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-[#f7f4ee]">
              <div className="flex items-center justify-between border-b border-[#1f1b16]/10 px-4 py-3">
                <span className="font-mono text-xs text-[#7b7266]">
                  3D construction · Scroll to separate
                </span>
                <div className="flex gap-1">
                  {[
                    { id: 'scroll', label: 'Scroll' },
                    { id: 'exploded', label: 'Exploded' },
                    { id: 'assembled', label: 'Assembled' },
                  ].map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => handleModeSelect(btn.id)}
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors duration-150 ${
                        viewMode === btn.id
                          ? 'bg-[#1f1b16] text-[#fdfbf7]'
                          : 'text-[#5e554a] hover:bg-[#efe9df]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="aspect-[4/3] w-full">
                <CanvasBoundary>
                  <Suspense fallback={<WebGLFallback />}>
                    <Shoe3DCanvas
                      scrollStateRef={scrollStateRef}
                      reducedMotion={reducedMotion}
                      isMobile={isMobile}
                    />
                  </Suspense>
                </CanvasBoundary>
              </div>
            </div>
          </div>

          {/* Material Layers Breakdown */}
          <div className="lg:col-span-6">
            <p className="font-mono text-xs text-[#7b7266]">Material ledger</p>
            <h2 className="mt-2 text-3xl font-normal tracking-[-0.015em] text-[#1f1b16]">
              Built in layers that come apart cleanly
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#5e554a]">
              Most cemented sneakers end in landfill once the outsole wears flat. Every Alder &amp;
              Sole pair locks upper to sole with mechanical thread so a local cobbler can swap the
              tread in under an hour.
            </p>

            <div className="mt-8 divide-y divide-[#1f1b16]/10 rounded-2xl border border-[#1f1b16]/10 bg-[#f7f4ee]">
              {LAYERS.map((row, idx) => {
                const isActive = activeLayer === idx;
                return (
                  <button
                    key={row.step}
                    type="button"
                    onClick={() => {
                      manualOverrideRef.current = true;
                      setViewMode('exploded');
                      setActiveLayer(idx);
                      scrollStateRef.current.progress = 0.25 + idx * 0.16;
                    }}
                    className={`grid w-full gap-2 p-5 text-left transition-colors duration-150 sm:grid-cols-12 sm:items-baseline ${
                      isActive ? 'bg-[#efe9df]/80' : 'hover:bg-[#efe9df]/40'
                    }`}
                  >
                    <span
                      className={`font-mono text-xs sm:col-span-4 ${
                        isActive ? 'text-[#b84a27]' : 'text-[#7b7266]'
                      }`}
                    >
                      {row.step}
                    </span>
                    <div className="sm:col-span-8">
                      <h3 className="text-sm font-medium text-[#1f1b16]">{row.title}</h3>
                      <p className="mt-1 text-sm text-[#5e554a]">{row.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
