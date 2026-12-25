import { Plus, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { EASE_OUT } from './MotionPrimitives';
import { formatCurrency } from '../lib/format';

export function ShoeCard({ shoe, index, onAddToBag, onInspect }) {
  const firstAvailable = shoe.sizes.find((s) => s.stock > 0)?.size_label || shoe.sizes[0]?.size_label;
  const [selectedSize, setSelectedSize] = useState(firstAvailable);
  const [justAdded, setJustAdded] = useState(false);

  const activeSizeObj = shoe.sizes.find((s) => s.size_label === selectedSize) || shoe.sizes[0];
  const canAdd = activeSizeObj && activeSizeObj.stock > 0;

  function handleAdd(e) {
    e.stopPropagation();
    if (!canAdd) return;
    onAddToBag(shoe, selectedSize);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay: Math.min(index, 5) * 0.045, ease: EASE_OUT }}
      className="group flex flex-col rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-4 transition-colors duration-150 hover:border-[#1f1b16]/20"
    >
      <button
        type="button"
        onClick={() => onInspect(shoe)}
        className="relative mb-4 block aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#f7f4ee] text-left focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
      >
        <img
          src={shoe.image_url}
          alt={`${shoe.name} in ${shoe.colorway}`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center"
        />
        <span className="absolute top-3 left-3 rounded-md border border-[#1f1b16]/10 bg-[#fdfbf7]/92 px-2.5 py-1 font-mono text-xs text-[#5e554a]">
          {shoe.category}
        </span>
      </button>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-medium text-[#1f1b16]">{shoe.name}</h3>
          <p className="mt-0.5 text-sm text-[#5e554a]">{shoe.colorway}</p>
        </div>
        <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-[#1f1b16]">
          {formatCurrency(shoe.price_cents)}
        </span>
      </div>

      {/* Signature sole-spec hairline tag */}
      <div className="stitch-divider mt-3 flex items-center justify-between gap-2 pt-3 font-mono text-xs tabular-nums text-[#6b6257]">
        <span>
          {shoe.weight_g}g · {shoe.drop_mm}mm drop
        </span>
        <span>{shoe.total_stock} in stock</span>
      </div>

      {/* Quick size row */}
      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label={`Select size for ${shoe.name}`}>
        {shoe.sizes.map((size) => {
          const isSelected = size.size_label === selectedSize;
          const outOfStock = size.stock <= 0;
          return (
            <button
              key={size.size_label}
              type="button"
              disabled={outOfStock}
              aria-pressed={isSelected}
              onClick={() => setSelectedSize(size.size_label)}
              className={`inline-flex h-10 min-w-[40px] items-center justify-center rounded-md border px-2 font-mono text-xs tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-1 sm:h-8 sm:min-w-[34px] ${
                outOfStock
                  ? 'cursor-not-allowed border-[#1f1b16]/6 bg-[#f7f4ee] text-[#6b6257]/55 line-through'
                  : isSelected
                    ? 'border-[#1f1b16] bg-[#1f1b16] text-[#fdfbf7]'
                    : 'border-[#1f1b16]/12 bg-[#f7f4ee] text-[#5e554a] hover:border-[#1f1b16]/30 hover:text-[#1f1b16]'
              }`}
            >
              {size.size_label.replace('US ', '')}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={{ duration: 0.12, ease: EASE_OUT }}
          disabled={!canAdd}
          onClick={handleAdd}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#b84a27] px-4 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] disabled:cursor-not-allowed disabled:bg-[#efe9df] disabled:text-[#6b6257] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-10"
        >
          <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{justAdded ? 'Added to bag' : canAdd ? 'Add to bag' : 'Out of stock'}</span>
        </motion.button>

        <button
          type="button"
          onClick={() => onInspect(shoe)}
          aria-label={`Inspect ${shoe.name} specifications`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#1f1b16]/12 bg-[#efe9df]/60 text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-10 sm:w-10"
        >
          <SlidersHorizontal size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </motion.article>
  );
}
