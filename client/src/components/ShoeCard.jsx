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
        className="relative mb-4 block aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#f7f4ee] text-left focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
      >
        <img
          src={shoe.image_url}
          alt={`${shoe.name} in ${shoe.colorway}`}
          loading={index < 3 ? 'eager' : 'lazy'}
          className="h-full w-full object-cover object-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
        />
        <span className="absolute top-3 left-3 rounded-md border border-[#1f1b16]/10 bg-[#fdfbf7]/90 px-2.5 py-1 font-mono text-xs text-[#5e554a]">
          {shoe.category}
        </span>
      </button>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-medium text-[#1f1b16]">{shoe.name}</h3>
          <p className="mt-0.5 text-sm text-[#5e554a]">{shoe.colorway}</p>
        </div>
        <span className="font-mono text-sm font-medium tabular-nums text-[#1f1b16]">
          {formatCurrency(shoe.price_cents)}
        </span>
      </div>

      {/* Signature sole-spec hairline tag */}
      <div className="stitch-divider mt-3 flex items-center justify-between pt-3 font-mono text-xs tabular-nums text-[#7b7266]">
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
              onClick={() => setSelectedSize(size.size_label)}
              className={`h-8 rounded-md border px-2 font-mono text-xs tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#b84a27] ${
                outOfStock
                  ? 'cursor-not-allowed border-[#1f1b16]/6 bg-[#f7f4ee] text-[#7b7266]/50 line-through'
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
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#b84a27] px-4 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] disabled:cursor-not-allowed disabled:bg-[#efe9df] disabled:text-[#7b7266] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
        >
          <Plus size={16} strokeWidth={1.5} />
          <span>{justAdded ? 'Added to bag' : canAdd ? 'Add to bag' : 'Out of stock'}</span>
        </motion.button>

        <button
          type="button"
          onClick={() => onInspect(shoe)}
          aria-label={`Inspect ${shoe.name} specifications`}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1f1b16]/12 bg-[#efe9df]/60 text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2"
        >
          <SlidersHorizontal size={16} strokeWidth={1.5} />
        </button>
      </div>
    </motion.article>
  );
}
