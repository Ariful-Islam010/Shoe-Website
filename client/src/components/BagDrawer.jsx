import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { EASE_OUT } from './MotionPrimitives';
import { formatCurrency } from '../lib/format';

const PAYMENT_OPTIONS = [
  { id: 'bkash', label: 'bKash', detail: 'Mobile wallet', icon: Smartphone },
  { id: 'nagad', label: 'Nagad', detail: 'Mobile wallet', icon: Smartphone },
  { id: 'cod', label: 'Cash on Delivery', detail: 'Pay on arrival', icon: Banknote },
  { id: 'card', label: 'Card', detail: 'Visa / Mastercard', icon: CreditCard },
];

function paymentMethodName(method) {
  switch (method) {
    case 'bkash':
      return 'bKash';
    case 'nagad':
      return 'Nagad';
    case 'cod':
      return 'Cash on Delivery';
    case 'card':
      return 'Card';
    default:
      return method;
  }
}

export function BagDrawer({
  isOpen,
  onClose,
  bag,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
}) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bkash');
  const [paymentAccount, setPaymentAccount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const closeButtonRef = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setError('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    openerRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      if (openerRef.current && typeof openerRef.current.focus === 'function') {
        openerRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  const subtotalCents = bag.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const shippingCents = bag.length === 0 ? 0 : subtotalCents >= 18000 ? 0 : 1200;
  const totalCents = subtotalCents + shippingCents;

  async function handleCheckout(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const accountToSend =
        (paymentMethod === 'bkash' || paymentMethod === 'nagad') && !paymentAccount.trim()
          ? customerPhone
          : paymentAccount;

      const order = await onPlaceOrder({
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        paymentMethod,
        paymentAccount: accountToSend,
        items: bag.map((i) => ({
          shoeId: i.shoeId,
          sizeLabel: i.sizeLabel,
          quantity: i.quantity,
        })),
      });
      setCompletedOrder(order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="bag-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-[#1f1b16]/35 backdrop-blur-[2px]"
        >
          <motion.aside
            key="bag-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bag-drawer-title"
            className="flex h-[100dvh] w-full max-w-md flex-col border-l border-[#1f1b16]/12 bg-[#fdfbf7]"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#1f1b16]/10 px-4 sm:px-6">
              <div className="flex items-center gap-2">
                <h2 id="bag-drawer-title" className="text-base font-medium text-[#1f1b16]">
                  Shopping bag
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#6b6257]">
                  ({bag.reduce((sum, i) => sum + i.quantity, 0)})
                </span>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close bag"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1f1b16]/10 text-[#5e554a] transition-colors duration-150 hover:bg-[#efe9df] hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-9 sm:w-9"
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              {completedOrder && bag.length === 0 ? (
                <div className="rounded-xl border border-[#1f1b16]/12 bg-[#f7f4ee] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#1f1b16]">
                      <CheckCircle2
                        size={16}
                        strokeWidth={1.5}
                        aria-hidden="true"
                        className="text-[#15803d]"
                      />
                      <span>
                        {completedOrder.payment_method === 'cod'
                          ? 'Cash on Delivery confirmed'
                          : 'Order confirmed'}
                      </span>
                    </span>
                    <span className="font-mono text-xs text-[#5e554a]">
                      {completedOrder.order_number}
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-medium text-[#1f1b16]">
                    Thank you, {completedOrder.customer_name}
                  </h3>
                  <p className="mt-1 text-sm text-[#5e554a]">
                    We are preparing your footwear for dispatch and sent your receipt to{' '}
                    <span className="break-words">{completedOrder.customer_email}</span>.
                  </p>

                  <dl className="stitch-divider mt-4 space-y-2.5 pt-4 text-xs">
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-[#6b6257]">Payment</dt>
                      <dd className="min-w-0 break-words text-right font-mono text-[#1f1b16]">
                        {paymentMethodName(completedOrder.payment_method)}
                        {completedOrder.payment_reference && completedOrder.payment_method !== 'cod'
                          ? ` · ${completedOrder.payment_reference}`
                          : ''}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-[#6b6257]">Deliver to</dt>
                      <dd className="min-w-0 break-words text-right text-[#1f1b16]">
                        {completedOrder.shipping_address}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-[#6b6257]">Contact</dt>
                      <dd className="font-mono text-[#1f1b16]">{completedOrder.customer_phone}</dd>
                    </div>
                  </dl>

                  <div className="stitch-divider mt-4 space-y-2 pt-4">
                    {(completedOrder.items || []).map((item, idx) => (
                      <div key={idx} className="flex justify-between gap-3 text-xs text-[#5e554a]">
                        <span className="min-w-0">
                          {item.quantity}x {item.shoe_name} ({item.size_label})
                        </span>
                        <span className="shrink-0 font-mono tabular-nums text-[#1f1b16]">
                          {formatCurrency(item.unit_price_cents * item.quantity)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-2 text-sm font-medium text-[#1f1b16]">
                      <span>Total</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(completedOrder.total_cents)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => {
                        setCompletedOrder(null);
                        onClose();
                      }}
                      className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#1f1b16] px-4 text-xs font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#342e26] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-10"
                    >
                      Continue shopping
                    </button>
                  </div>
                </div>
              ) : null}

              {bag.length === 0 && !completedOrder ? (
                <div className="flex h-64 flex-col items-center justify-center text-center">
                  <p className="text-sm font-medium text-[#1f1b16]">Your bag is empty</p>
                  <p className="mt-1 max-w-xs text-xs text-[#6b6257]">
                    Choose a silhouette and US size from the collection to begin checkout
                  </p>
                </div>
              ) : null}

              {bag.length > 0 ? (
                <div className="space-y-4">
                  {bag.map((item) => (
                    <div
                      key={`${item.shoeId}-${item.sizeLabel}`}
                      className="flex gap-3 rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3 sm:gap-4"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-20 w-20 shrink-0 rounded-lg object-cover"
                      />
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#1f1b16]">
                              {item.name}
                            </p>
                            <p className="font-mono text-xs text-[#6b6257]">{item.sizeLabel}</p>
                          </div>
                          <span className="shrink-0 font-mono text-sm tabular-nums text-[#1f1b16]">
                            {formatCurrency(item.priceCents * item.quantity)}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-lg border border-[#1f1b16]/12 bg-[#fdfbf7]">
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${item.name}`}
                              onClick={() => onUpdateQty(item.shoeId, item.sizeLabel, -1)}
                              className="inline-flex h-9 w-9 items-center justify-center text-[#5e554a] hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] sm:h-8 sm:w-8"
                            >
                              <Minus size={16} strokeWidth={1.5} aria-hidden="true" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${item.name}`}
                              onClick={() => onUpdateQty(item.shoeId, item.sizeLabel, 1)}
                              className="inline-flex h-9 w-9 items-center justify-center text-[#5e554a] hover:text-[#1f1b16] focus-visible:outline-2 focus-visible:outline-[#b84a27] sm:h-8 sm:w-8"
                            >
                              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.shoeId, item.sizeLabel)}
                            aria-label={`Remove ${item.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6b6257] hover:bg-[#efe9df] hover:text-[#dc2626] focus-visible:outline-2 focus-visible:outline-[#b84a27] sm:h-8 sm:w-8"
                          >
                            <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                  <form onSubmit={handleCheckout} className="stitch-divider mt-6 space-y-4 pt-5">
                    <div>
                      <span className="block text-xs font-medium text-[#1f1b16]">
                        Delivery details
                      </span>
                      <div className="mt-2 space-y-3">
                        <div>
                          <label htmlFor="checkout-name" className="block text-xs text-[#5e554a]">
                            Full name
                          </label>
                          <input
                            id="checkout-name"
                            type="text"
                            required
                            autoComplete="name"
                            placeholder="Nadia Rahman"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            className="mt-1 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] placeholder:text-[#6b6257]/75 focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
                          />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label htmlFor="checkout-phone" className="block text-xs text-[#5e554a]">
                              Mobile number
                            </label>
                            <input
                              id="checkout-phone"
                              type="tel"
                              required
                              autoComplete="tel"
                              placeholder="01711-000000"
                              value={customerPhone}
                              onChange={(e) => setCustomerPhone(e.target.value)}
                              className="mt-1 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-base text-[#1f1b16] placeholder:text-[#6b6257]/75 focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
                            />
                          </div>

                          <div>
                            <label htmlFor="checkout-email" className="block text-xs text-[#5e554a]">
                              Email address
                            </label>
                            <input
                              id="checkout-email"
                              type="email"
                              required
                              autoComplete="email"
                              placeholder="name@email.com"
                              value={customerEmail}
                              onChange={(e) => setCustomerEmail(e.target.value)}
                              className="mt-1 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] placeholder:text-[#6b6257]/75 focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="checkout-address" className="block text-xs text-[#5e554a]">
                            Delivery address
                          </label>
                          <input
                            id="checkout-address"
                            type="text"
                            required
                            autoComplete="street-address"
                            placeholder="House 18, Road 11, Banani, Dhaka"
                            value={shippingAddress}
                            onChange={(e) => setShippingAddress(e.target.value)}
                            className="mt-1 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-base text-[#1f1b16] placeholder:text-[#6b6257]/75 focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-[#1f1b16]">
                        Payment method
                      </span>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {PAYMENT_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const selected = paymentMethod === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => {
                                setPaymentMethod(opt.id);
                                setError('');
                              }}
                              className={`flex min-h-[60px] flex-col items-start rounded-xl border p-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 ${
                                selected
                                  ? 'border-[#1f1b16] bg-[#1f1b16] text-[#fdfbf7]'
                                  : 'border-[#1f1b16]/12 bg-[#f7f4ee] text-[#1f1b16] hover:border-[#1f1b16]/25'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                                <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                                <span>{opt.label}</span>
                              </span>
                              <span
                                className={`mt-1 text-xs ${
                                  selected ? 'text-[#fdfbf7]/80' : 'text-[#6b6257]'
                                }`}
                              >
                                {opt.detail}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {paymentMethod === 'bkash' || paymentMethod === 'nagad' ? (
                        <div className="mt-3 rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3">
                          <label htmlFor="mobile-pay-account" className="block text-xs text-[#5e554a]">
                            {paymentMethod === 'bkash' ? 'bKash' : 'Nagad'} wallet number
                          </label>
                          <input
                            id="mobile-pay-account"
                            type="tel"
                            required
                            placeholder="01711-000000"
                            value={paymentAccount}
                            onChange={(e) => setPaymentAccount(e.target.value)}
                            className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#fdfbf7] px-3 font-mono text-base text-[#1f1b16] placeholder:text-[#6b6257]/75 focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
                          />
                        </div>
                      ) : null}

                      {paymentMethod === 'card' ? (
                        <div className="mt-3 rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3">
                          <label htmlFor="card-digits" className="block text-xs text-[#5e554a]">
                            Card number
                          </label>
                          <input
                            id="card-digits"
                            type="text"
                            inputMode="numeric"
                            required
                            placeholder="4532 •••• •••• 4242"
                            value={paymentAccount}
                            onChange={(e) => setPaymentAccount(e.target.value)}
                            className="mt-1.5 h-11 w-full rounded-lg border border-[#1f1b16]/14 bg-[#fdfbf7] px-3 font-mono text-base text-[#1f1b16] placeholder:text-[#6b6257]/75 focus:border-[#b84a27] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a27]/35 sm:h-10 sm:text-sm"
                          />
                        </div>
                      ) : null}
                    </div>

                    <div className="stitch-divider space-y-2 pt-4 text-sm">
                      <div className="flex justify-between gap-2 text-[#5e554a]">
                        <span>Subtotal</span>
                        <span className="font-mono tabular-nums">{formatCurrency(subtotalCents)}</span>
                      </div>
                      <div className="flex justify-between gap-2 text-[#5e554a]">
                        <span>Courier shipping (free over $180)</span>
                        <span className="shrink-0 font-mono tabular-nums">
                          {formatCurrency(shippingCents)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 pt-1 text-base font-medium text-[#1f1b16]">
                        <span>Total</span>
                        <span className="font-mono tabular-nums">{formatCurrency(totalCents)}</span>
                      </div>
                    </div>

                    {error ? (
                      <p role="alert" className="text-xs text-[#dc2626]">
                        {error}
                      </p>
                    ) : null}

                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.98 }}
                      disabled={submitting}
                      className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-[#b84a27] px-5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] disabled:cursor-not-allowed disabled:bg-[#efe9df] disabled:text-[#6b6257] focus-visible:outline-2 focus-visible:outline-[#b84a27] focus-visible:outline-offset-2 sm:h-11"
                    >
                      {submitting
                        ? 'Processing order'
                        : paymentMethod === 'cod'
                          ? `Confirm Cash on Delivery (${formatCurrency(totalCents)})`
                          : `Pay ${formatCurrency(totalCents)} with ${paymentMethodName(paymentMethod)}`}
                    </motion.button>
                  </form>
                </div>
              ) : null}
            </div>
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
