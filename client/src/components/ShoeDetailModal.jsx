import { Check, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { EASE_OUT } from './MotionPrimitives';
import { formatCurrency } from '../lib/format';

export function ShoeDetailModal({ shoe, onClose, onAddToBag }) {
  const [selectedSize, setSelectedSize] = useState('');
  const [added, setAdded] = useState(false);
  const closeButtonRef = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    if (shoe) {
      const firstAvail = shoe.sizes.find((s) => s.stock > 0)?.size_label || shoe.sizes[0]?.size_label;
      setSelectedSize(firstAvail || '');
      setAdded(false);
    }
  }, [shoe]);

  useEffect(() => {
    if (!shoe) return;
    openerRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
      if (openerRef.current && typeof openerRef.current.focus === 'function') {
        openerRef.current.focus();
      }
    };
  }, [shoe, onClose]);

  const activeSize = shoe?.sizes.find((s) => s.size_label === selectedSize);
  const canAdd = activeSize && activeSize.stock > 0;

  function handleAdd() {
    if (!shoe || !canAdd) return;
    onAddToBag(shoe, selectedSize);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }

  return (
    <AnimatePresence>
      {shoe ? (
        <motion.div
          key="shoe-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f1b16]/40 p-3 backdrop-blur-[2px] sm:p-4"
        >
          <motion.div
            key="shoe-modal-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-shoe-title"
            className="relative grid max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#1f1b16]/12 bg-[#fdfbf7] md:grid-cols-2"
          >
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close product dialog"
              className="absolute top-3 right-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1f1b16]/12 bg-[#fdfbf7] text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:top-4 sm:right-4"
            >
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>

            <div className="flex items-center justify-center bg-[#f7f4ee] p-4 sm:p-6">
              <img
                src={shoe.image_url}
                alt={`${shoe.name} detail`}
                className="aspect-[4/3] w-full max-w-sm rounded-lg object-cover md:aspect-square"
              />
            </div>

            <div className="flex flex-col justify-between p-5 sm:p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 pr-10 font-mono text-xs text-[#6b6257] md:pr-8">
                  <span>{shoe.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{shoe.colorway}</span>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-4">
                  <h2 id="modal-shoe-title" className="text-2xl font-medium text-[#1f1b16]">
                    {shoe.name}
                  </h2>
                  <span className="shrink-0 font-mono text-lg font-medium tabular-nums text-[#1f1b16]">
                    {formatCurrency(shoe.price_cents)}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#5e554a]">{shoe.description}</p>

                <dl className="stitch-divider mt-5 grid grid-cols-2 gap-x-4 gap-y-3 pt-4 text-sm">
                  <div className="min-w-0">
                    <dt className="text-xs text-[#6b6257]">Upper</dt>
                    <dd className="mt-0.5 text-[#1f1b16]">{shoe.upper_material}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-[#6b6257]">Outsole</dt>
                    <dd className="mt-0.5 text-[#1f1b16]">{shoe.outsole}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-[#6b6257]">Heel-toe drop</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#1f1b16]">
                      {shoe.drop_mm} mm
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-[#6b6257]">Single shoe weight</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#1f1b16]">
                      {shoe.weight_g} g
                    </dd>
                  </div>
                </dl>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5e554a]">Select US size</span>
                    <span className="font-mono tabular-nums text-[#6b6257]">
                      {activeSize ? `${activeSize.stock} available` : 'Unavailable'}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 min-[380px]:grid-cols-3">
                    {shoe.sizes.map((s) => {
                      const isSelected = s.size_label === selectedSize;
                      const out = s.stock <= 0;
                      return (
                        <button
                          key={s.size_label}
                          type="button"
                          disabled={out}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedSize(s.size_label)}
                          className={`flex h-11 items-center justify-between rounded-lg border px-3 font-mono text-xs tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-1 sm:h-9 ${
                            out
                              ? 'cursor-not-allowed border-[#1f1b16]/8 bg-[#f7f4ee] text-[#6b6257]/55 line-through'
                              : isSelected
                                ? 'border-[#1f1b16] bg-[#1f1b16] text-[#fdfbf7]'
                                : 'border-[#1f1b16]/12 bg-[#f7f4ee] text-[#1f1b16] hover:border-[#1f1b16]/30'
                          }`}
                        >
                          <span>{s.size_label}</span>
                          <span className={isSelected ? 'text-[#fdfbf7]/75' : 'text-[#6b6257]'}>
                            {s.stock}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  disabled={!canAdd}
                  onClick={handleAdd}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#b84a27] px-5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] disabled:cursor-not-allowed disabled:bg-[#efe9df] disabled:text-[#6b6257] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-11"
                >
                  {added ? (
                    <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span>{added ? 'Added to bag' : canAdd ? 'Add to bag' : 'Out of stock'}</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
