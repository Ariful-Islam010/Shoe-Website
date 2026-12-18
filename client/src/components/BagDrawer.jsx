import { CheckCircle2, CreditCard, Minus, Plus, Trash2, Wallet, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { EASE_OUT } from './MotionPrimitives';
import { formatCurrency } from '../lib/format';

export function BagDrawer({
  isOpen,
  onClose,
  bag,
  walletBalanceCents,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
}) {
  const [customerName, setCustomerName] = useState('Ariful Islam');
  const [customerEmail, setCustomerEmail] = useState('ariful@alderandsole.example');
  const [shippingAddress, setShippingAddress] = useState('House 18, Road 11, Banani, Dhaka');
  const [paymentMethod, setPaymentMethod] = useState('wallet');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setError('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const subtotalCents = bag.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const shippingCents = bag.length === 0 ? 0 : subtotalCents >= 18000 ? 0 : 1200;
  const totalCents = subtotalCents + shippingCents;
  const insufficientWallet = paymentMethod === 'wallet' && walletBalanceCents < totalCents;

  async function handleCheckout(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const order = await onPlaceOrder({
        customerName,
        customerEmail,
        shippingAddress,
        paymentMethod,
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
            aria-label="Shopping bag and checkout"
            className="flex h-full w-full max-w-md flex-col border-l border-[#1f1b16]/12 bg-[#fdfbf7]"
          >
            <div className="flex h-16 items-center justify-between border-b border-[#1f1b16]/10 px-6">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-medium text-[#1f1b16]">Bag &amp; checkout</h2>
                <span className="font-mono text-xs tabular-nums text-[#7b7266]">
                  ({bag.reduce((sum, i) => sum + i.quantity, 0)})
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close bag"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1f1b16]/10 text-[#5e554a] transition-colors duration-150 hover:bg-[#efe9df] hover:text-[#1f1b16]"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {completedOrder && bag.length === 0 ? (
                <div className="rounded-xl border border-[#16a34a]/25 bg-[#16a34a]/6 p-5">
                  <div className="flex items-center gap-2 text-[#16a34a]">
                    <CheckCircle2 size={18} strokeWidth={1.5} />
                    <span className="text-sm font-medium">Order confirmed</span>
                  </div>
                  <p className="mt-2 font-mono text-xs text-[#1f1b16]">
                    {completedOrder.order_number}
                  </p>
                  <p className="mt-1 text-sm text-[#5e554a]">
                    Saved to SQLite order history and inventory updated. Paid{' '}
                    <span className="font-mono tabular-nums text-[#1f1b16]">
                      {formatCurrency(completedOrder.total_cents)}
                    </span>{' '}
                    via {completedOrder.payment_method === 'wallet' ? 'Alder Wallet' : 'Dummy Card'}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCompletedOrder(null);
                      onClose();
                    }}
                    className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-[#1f1b16]/15 bg-[#fdfbf7] px-4 text-xs font-medium text-[#1f1b16] hover:bg-[#efe9df]"
                  >
                    Continue browsing
                  </button>
                </div>
              ) : null}

              {bag.length === 0 && !completedOrder ? (
                <div className="flex h-64 flex-col items-center justify-center text-center">
                  <p className="text-sm font-medium text-[#1f1b16]">Your bag is empty</p>
                  <p className="mt-1 text-xs text-[#7b7266]">
                    Pick any silhouette and US size to test checkout
                  </p>
                </div>
              ) : null}

              {bag.length > 0 ? (
                <div className="space-y-4">
                  {bag.map((item) => (
                    <div
                      key={`${item.shoeId}-${item.sizeLabel}`}
                      className="flex gap-4 rounded-xl border border-[#1f1b16]/10 bg-[#f7f4ee] p-3"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-20 w-20 shrink-0 rounded-lg object-cover"
                      />
                      <div className="flex flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-[#1f1b16]">{item.name}</p>
                            <p className="font-mono text-xs text-[#7b7266]">{item.sizeLabel}</p>
                          </div>
                          <span className="font-mono text-sm tabular-nums text-[#1f1b16]">
                            {formatCurrency(item.priceCents * item.quantity)}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-md border border-[#1f1b16]/12 bg-[#fdfbf7]">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => onUpdateQty(item.shoeId, item.sizeLabel, -1)}
                              className="inline-flex h-7 w-7 items-center justify-center text-[#5e554a] hover:text-[#1f1b16]"
                            >
                              <Minus size={13} strokeWidth={1.5} />
                            </button>
                            <span className="w-7 text-center font-mono text-xs tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => onUpdateQty(item.shoeId, item.sizeLabel, 1)}
                              className="inline-flex h-7 w-7 items-center justify-center text-[#5e554a] hover:text-[#1f1b16]"
                            >
                              <Plus size={13} strokeWidth={1.5} />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.shoeId, item.sizeLabel)}
                            aria-label={`Remove ${item.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#7b7266] hover:bg-[#efe9df] hover:text-[#dc2626]"
                          >
                            <Trash2 size={14} strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                  <form onSubmit={handleCheckout} className="stitch-divider mt-6 space-y-4 pt-5">
                    <div>
                      <span className="block text-xs text-[#5e554a]">Dummy payment method</span>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('wallet')}
                          className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors duration-150 ${
                            paymentMethod === 'wallet'
                              ? 'border-[#1f1b16] bg-[#1f1b16] text-[#fdfbf7]'
                              : 'border-[#1f1b16]/12 bg-[#f7f4ee] text-[#1f1b16]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-medium">
                            <Wallet size={14} strokeWidth={1.5} />
                            <span>Alder Wallet</span>
                          </div>
                          <span
                            className={`mt-1 font-mono text-xs tabular-nums ${
                              paymentMethod === 'wallet' ? 'text-[#fdfbf7]/75' : 'text-[#7b7266]'
                            }`}
                          >
                            {formatCurrency(walletBalanceCents)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPaymentMethod('dummy_card')}
                          className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors duration-150 ${
                            paymentMethod === 'dummy_card'
                              ? 'border-[#1f1b16] bg-[#1f1b16] text-[#fdfbf7]'
                              : 'border-[#1f1b16]/12 bg-[#f7f4ee] text-[#1f1b16]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-medium">
                            <CreditCard size={14} strokeWidth={1.5} />
                            <span>Dummy Card</span>
                          </div>
                          <span
                            className={`mt-1 font-mono text-xs tabular-nums ${
                              paymentMethod === 'dummy_card' ? 'text-[#fdfbf7]/75' : 'text-[#7b7266]'
                            }`}
                          >
                            •••• 4242
                          </span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="checkout-name" className="block text-xs text-[#5e554a]">
                        Full name
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-sm text-[#1f1b16] focus:border-[#b84a27] focus:outline-none"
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
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-sm text-[#1f1b16] focus:border-[#b84a27] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="checkout-address" className="block text-xs text-[#5e554a]">
                        Delivery address
                      </label>
                      <input
                        id="checkout-address"
                        type="text"
                        required
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-sm text-[#1f1b16] focus:border-[#b84a27] focus:outline-none"
                      />
                    </div>

                    <div className="stitch-divider space-y-2 pt-4 text-sm">
                      <div className="flex justify-between text-[#5e554a]">
                        <span>Subtotal</span>
                        <span className="font-mono tabular-nums">{formatCurrency(subtotalCents)}</span>
                      </div>
                      <div className="flex justify-between text-[#5e554a]">
                        <span>Courier shipping (free over $180)</span>
                        <span className="font-mono tabular-nums">{formatCurrency(shippingCents)}</span>
                      </div>
                      <div className="flex justify-between pt-1 text-base font-medium text-[#1f1b16]">
                        <span>Total</span>
                        <span className="font-mono tabular-nums">{formatCurrency(totalCents)}</span>
                      </div>
                    </div>

                    {insufficientWallet ? (
                      <p className="text-xs text-[#dc2626]">
                        Wallet balance is lower than order total. Top up dummy funds or select Dummy Card
                      </p>
                    ) : null}

                    {error ? <p className="text-xs text-[#dc2626]">{error}</p> : null}

                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.98 }}
                      disabled={submitting || insufficientWallet}
                      className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#b84a27] px-5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] disabled:cursor-not-allowed disabled:bg-[#efe9df] disabled:text-[#7b7266]"
                    >
                      {submitting
                        ? 'Recording order'
                        : `Pay ${formatCurrency(totalCents)} (${paymentMethod === 'wallet' ? 'Wallet' : 'Dummy Card'})`}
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
