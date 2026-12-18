import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useRef } from 'react';

export const EASE_OUT = [0.22, 1, 0.36, 1];

export const MOTION_TIMING = {
  fast: { duration: 0.16, ease: EASE_OUT },
  medium: { duration: 0.22, ease: EASE_OUT },
  enter: { duration: 0.38, ease: EASE_OUT },
};

/**
 * Smoothly tweens displayed USD currency whenever cents changes.
 */
export function AnimatedCurrency({ cents, className = '' }) {
  const prevCents = useRef(cents);
  const motionVal = useMotionValue(cents);
  const formatted = useTransform(motionVal, (latest) => {
    const val = (Math.round(latest) / 100).toFixed(2);
    const [whole, dec] = val.split('.');
    return `$${Number(whole).toLocaleString('en-US')}.${dec}`;
  });

  useEffect(() => {
    const controls = animate(motionVal, cents, {
      duration: 0.42,
      ease: EASE_OUT,
    });
    prevCents.current = cents;
    return () => controls.stop();
  }, [cents, motionVal]);

  return <motion.span className={`tabular-nums ${className}`}>{formatted}</motion.span>;
}

/**
 * Single restrained fade + 8px rise entrance matching unslop motion tokens.
 */
export function FadeRise({ children, delay = 0, className = '' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
