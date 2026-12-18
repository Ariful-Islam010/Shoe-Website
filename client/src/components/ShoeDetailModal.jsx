import { Check, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { EASE_OUT } from './MotionPrimitives';
import { formatCurrency } from '../lib/format';

export function ShoeDetailModal({ shoe, onClose, onAddToBag }) {
  const [selectedSize, setSelectedSize] = useState('');
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (shoe) {
      const firstAvail = shoe.sizes.find((s) => s.stock > 0)?.size_label || shoe.sizes[0]?.size_label;
      setSelectedSize(firstAvail || '');
      setAdded(false);
    }
  }, [shoe]);

  useEffect(() => {
    if (!shoe) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f1b16]/40 p-4 backdrop-blur-[2px]"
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
            className="relative grid w-full max-w-3xl overflow-hidden rounded-2xl border border-[#1f1b16]/12 bg-[#fdfbf7] md:grid-cols-2"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product dialog"
              className="absolute top-4 right-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1f1b16]/12 bg-[#fdfbf7] text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df]"
            >
              <X size={16} strokeWidth={1.5} />
            </button>

            <div className="flex items-center justify-center bg-[#f7f4ee] p-6">
              <img
                src={shoe.image_url}
                alt={`${shoe.name} detail`}
                className="aspect-square w-full max-w-sm rounded-xl object-cover"
              />
            </div>

            <div className="flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[#7b7266]">
                  <span>{shoe.category}</span>
                  <span>·</span>
                  <span>{shoe.colorway}</span>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-4">
                  <h2 id="modal-shoe-title" className="text-2xl font-medium text-[#1f1b16]">
                    {shoe.name}
                  </h2>
                  <span className="font-mono text-lg font-medium tabular-nums text-[#1f1b16]">
                    {formatCurrency(shoe.price_cents)}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#5e554a]">{shoe.description}</p>

                <dl className="stitch-divider mt-5 grid grid-cols-2 gap-x-4 gap-y-3 pt-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#7b7266]">Upper</dt>
                    <dd className="mt-0.5 text-[#1f1b16]">{shoe.upper_material}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#7b7266]">Outsole</dt>
                    <dd className="mt-0.5 text-[#1f1b16]">{shoe.outsole}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#7b7266]">Heel-toe drop</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#1f1b16]">
                      {shoe.drop_mm} mm
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#7b7266]">Single shoe weight</dt>
                    <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#1f1b16]">
                      {shoe.weight_g} g
                    </dd>
                  </div>
                </dl>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5e554a]">Select US size</span>
                    <span className="font-mono tabular-nums text-[#7b7266]">
                      {activeSize ? `${activeSize.stock} available` : 'Unavailable'}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {shoe.sizes.map((s) => {
                      const isSelected = s.size_label === selectedSize;
                      const out = s.stock <= 0;
                      return (
                        <button
                          key={s.size_label}
                          type="button"
                          disabled={out}
                          onClick={() => setSelectedSize(s.size_label)}
                          className={`flex h-9 items-center justify-between rounded-lg border px-3 font-mono text-xs tabular-nums transition-colors duration-150 ${
                            out
                              ? 'cursor-not-allowed border-[#1f1b16]/8 bg-[#f7f4ee] text-[#7b7266]/50 line-through'
                              : isSelected
                                ? 'border-[#1f1b16] bg-[#1f1b16] text-[#fdfbf7]'
                                : 'border-[#1f1b16]/12 bg-[#f7f4ee] text-[#1f1b16] hover:border-[#1f1b16]/30'
                          }`}
                        >
                          <span>{s.size_label}</span>
                          <span className={isSelected ? 'text-[#fdfbf7]/70' : 'text-[#7b7266]'}>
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
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#b84a27] px-5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] disabled:cursor-not-allowed disabled:bg-[#efe9df] disabled:text-[#7b7266]"
                >
                  {added ? <Check size={16} strokeWidth={1.5} /> : <Plus size={16} strokeWidth={1.5} />}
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
