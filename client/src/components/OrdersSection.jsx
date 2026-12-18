import { Package, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency, formatShortDate } from '../lib/format';

function formatPaymentBadge(method, reference) {
  const labels = {
    bkash: 'bKash',
    nagad: 'Nagad',
    cod: 'Cash on Delivery',
    card: 'Card',
    wallet: 'Member Wallet',
  };
  const base = labels[method] || method;
  return reference && method !== 'cod' ? `${base} · ${reference}` : base;
}

function formatStatusLabel(status) {
  if (status === 'pending_cod') return 'Cash on Delivery';
  if (status === 'cancelled') return 'Cancelled';
  return 'Confirmed';
}

export function OrdersSection({ orders, onCancelOrder }) {
  const [cancelling, setCancelling] = useState('');
  const [message, setMessage] = useState('');

  async function handleCancel(orderNumber) {
    setCancelling(orderNumber);
    setMessage('');
    try {
      await onCancelOrder(orderNumber);
      setMessage(`Order ${orderNumber} has been cancelled`);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setCancelling('');
    }
  }

  return (
    <section id="orders" className="border-t border-[#1f1b16]/10 py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs text-[#7b7266]">Order tracking</p>
            <h2 className="mt-2 text-3xl font-normal tracking-[-0.015em] text-[#1f1b16]">
              Recent orders
            </h2>
          </div>
          {message ? <p className="text-xs text-[#5e554a]">{message}</p> : null}
        </div>

        <div className="mt-8 space-y-4">
          {orders.map((order) => {
            const isCancelled = order.status === 'cancelled';
            return (
              <article
                key={order.id}
                className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#efe9df] text-[#1f1b16]">
                      <Package size={16} strokeWidth={1.5} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-medium text-[#1f1b16]">
                          {order.order_number}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-xs ${
                            isCancelled
                              ? 'bg-[#efe9df] text-[#7b7266]'
                              : 'bg-[#16a34a]/10 text-[#16a34a]'
                          }`}
                        >
                          {formatStatusLabel(order.status)}
                        </span>
                        <span className="font-mono text-xs text-[#7b7266]">
                          {formatPaymentBadge(order.payment_method, order.payment_reference)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#5e554a]">
                        {order.customer_name}
                        {order.customer_phone ? ` · ${order.customer_phone}` : ''} ·{' '}
                        {order.shipping_address}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-[#7b7266]">
                        {formatShortDate(order.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span className="font-mono text-base font-medium tabular-nums text-[#1f1b16]">
                      {formatCurrency(order.total_cents)}
                    </span>

                    {!isCancelled ? (
                      <button
                        type="button"
                        disabled={cancelling === order.order_number}
                        onClick={() => handleCancel(order.order_number)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-xs font-medium text-[#1f1b16] transition-colors duration-150 hover:bg-[#efe9df] disabled:opacity-50"
                      >
                        <RotateCcw size={14} strokeWidth={1.5} />
                        <span>{cancelling === order.order_number ? 'Cancelling' : 'Cancel order'}</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="stitch-divider mt-4 flex flex-wrap gap-3 pt-3">
                  {order.items.map((item, idx) => (
                    <span
                      key={`${order.id}-${idx}`}
                      className="rounded-md bg-[#f7f4ee] px-2.5 py-1 font-mono text-xs tabular-nums text-[#5e554a]"
                    >
                      {item.quantity}x {item.shoe_name} ({item.size_label}) ·{' '}
                      {formatCurrency(item.unit_price_cents)}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
