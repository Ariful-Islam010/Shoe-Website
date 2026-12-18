import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';

gsap.registerPlugin(ScrollTrigger);

const Shoe3DCanvas = lazy(() => import('./Shoe3DCanvas'));

function StaticShoeFallback() {
  return (
    <img
      src="/images/hero-shoe.jpg"
      alt="Alder & Sole oatmeal suede and natural crepe sneaker on warm limestone"
      className="h-full w-full object-cover"
    />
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
    if (this.state.hasError) return <StaticShoeFallback />;
    return this.props.children;
  }
}

export function Hero3DViewer({ heroRef }) {
  const scrollStateRef = useRef({ progress: 0 });
  const [exploded, setExploded] = useState(false);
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
    if (reducedMotion || !heroRef?.current) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: heroRef.current,
        start: 'top top',
        end: 'bottom top',
        scrub: 1,
        onUpdate: (self) => {
          scrollStateRef.current.progress = self.progress;
        },
      });
    }, heroRef);

    return () => ctx.revert();
  }, [heroRef, reducedMotion]);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-[#f4efe6]">
      <div className="aspect-[4/3] w-full">
        <CanvasBoundary>
          <Suspense fallback={<StaticShoeFallback />}>
            <Shoe3DCanvas
              scrollStateRef={scrollStateRef}
              exploded={exploded}
              reducedMotion={reducedMotion}
              isMobile={isMobile}
            />
          </Suspense>
        </CanvasBoundary>
      </div>

      <div className="flex items-center justify-between border-t border-[#1f1b16]/10 bg-[#fdfbf7]/92 px-4 py-3 font-mono text-xs text-[#5e554a]">
        <span>Oatmeal Suede / Crepe · 4 layers</span>
        <button
          type="button"
          onClick={() => setExploded((v) => !v)}
          className={`rounded-md border px-2.5 py-1 text-[11px] transition-colors duration-150 ${
            exploded
              ? 'border-[#1f1b16] bg-[#1f1b16] text-[#fdfbf7]'
              : 'border-[#1f1b16]/14 bg-[#f7f4ee] text-[#1f1b16] hover:bg-[#efe9df]'
          }`}
        >
          {exploded ? 'Assembled view' : 'Exploded view'}
        </button>
      </div>
    </div>
  );
}
