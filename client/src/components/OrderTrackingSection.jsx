import { CheckCircle2, Package, Search, Truck } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { EASE_OUT } from './MotionPrimitives';
import { formatCurrency, formatShortDate } from '../lib/format';

function formatPaymentLabel(method) {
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

function formatStatusLabel(status) {
  switch (status) {
    case 'pending_cod':
      return 'Confirmed (Cash on Delivery)';
    case 'packed':
      return 'Packed for dispatch';
    case 'shipped':
      return 'In transit';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Confirmed';
  }
}

export function OrderTrackingSection({ myRecentOrders }) {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);

  async function handleLookup(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams({ orderNumber: orderNumber.trim() });
      if (phone.trim()) params.set('phone', phone.trim());
      const res = await fetch(`/api/orders/lookup?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Order not found');
      setTrackedOrder(data.order);
    } catch (err) {
      setTrackedOrder(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="track-order" className="border-t border-[#1f1b16]/10 py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs text-[#7b7266]">Order lookup</p>
            <h2 className="mt-2 text-3xl font-normal tracking-[-0.015em] text-[#1f1b16]">
              Track your order
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#5e554a]">
              Enter your order number from checkout to view dispatch progress and delivery details.
            </p>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleLookup}
              className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="track-order-num" className="block text-xs text-[#5e554a]">
                    Order number
                  </label>
                  <input
                    id="track-order-num"
                    type="text"
                    required
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="ORD-2612-1041"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-sm text-[#1f1b16] placeholder:text-[#7b7266]/70 focus:border-[#b84a27] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="track-phone" className="block text-xs text-[#5e554a]">
                    Mobile number (optional)
                  </label>
                  <input
                    id="track-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01711-000412"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-sm text-[#1f1b16] placeholder:text-[#7b7266]/70 focus:border-[#b84a27] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-h-5 text-xs">
                  {error ? <span className="text-[#dc2626]">{error}</span> : null}
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.12, ease: EASE_OUT }}
                  disabled={loading}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1f1b16] px-5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#342e26] disabled:opacity-50"
                >
                  <Search size={15} strokeWidth={1.5} />
                  <span>{loading ? 'Checking' : 'Check status'}</span>
                </motion.button>
              </div>
            </form>

            {trackedOrder ? (
              <div className="mt-4 rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Truck size={18} strokeWidth={1.5} className="text-[#b84a27]" />
                    <span className="font-mono text-sm font-medium text-[#1f1b16]">
                      {trackedOrder.order_number}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1f1b16]/10 bg-[#f7f4ee] px-2.5 py-1 font-mono text-xs text-[#1f1b16]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a]" />
                    <span>{formatStatusLabel(trackedOrder.status)}</span>
                  </span>
                </div>

                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-[#7b7266]">Recipient</p>
                    <p className="mt-0.5 text-[#1f1b16]">
                      {trackedOrder.customer_name}
                      {trackedOrder.customer_phone ? ` · ${trackedOrder.customer_phone}` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#7b7266]">Payment</p>
                    <p className="mt-0.5 text-[#1f1b16]">
                      {formatPaymentLabel(trackedOrder.payment_method)}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-[#7b7266]">Delivery address</p>
                    <p className="mt-0.5 text-[#1f1b16]">{trackedOrder.shipping_address}</p>
                  </div>
                </div>

                <div className="stitch-divider mt-4 flex flex-wrap items-center justify-between gap-3 pt-4">
                  <div className="flex flex-wrap gap-2">
                    {trackedOrder.items.map((item, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-[#f7f4ee] px-2.5 py-1 font-mono text-xs tabular-nums text-[#5e554a]"
                      >
                        {item.quantity}x {item.shoe_name} ({item.size_label})
                      </span>
                    ))}
                  </div>
                  <span className="font-mono text-sm font-medium tabular-nums text-[#1f1b16]">
                    {formatCurrency(trackedOrder.total_cents)}
                  </span>
                </div>
              </div>
            ) : null}

            {myRecentOrders.length > 0 ? (
              <div className="mt-4 rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#1f1b16]">
                  <Package size={15} strokeWidth={1.5} className="text-[#7b7266]" />
                  <span>Orders placed on this device</span>
                </div>
                <div className="mt-3 divide-y divide-[#1f1b16]/8">
                  {myRecentOrders.map((ord) => (
                    <div
                      key={ord.order_number}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 size={14} strokeWidth={1.5} className="text-[#16a34a]" />
                        <button
                          type="button"
                          onClick={() => {
                            setOrderNumber(ord.order_number);
                            setTrackedOrder(ord);
                            setError('');
                          }}
                          className="font-mono text-xs font-medium text-[#1f1b16] underline-offset-2 hover:underline"
                        >
                          {ord.order_number}
                        </button>
                        <span className="text-xs text-[#7b7266]">
                          · {formatPaymentLabel(ord.payment_method)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-xs text-[#5e554a]">
                        <span>{formatShortDate(ord.created_at)}</span>
                        <span className="tabular-nums text-[#1f1b16]">
                          {formatCurrency(ord.total_cents)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
