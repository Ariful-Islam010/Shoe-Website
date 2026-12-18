import { ArrowDownLeft, ArrowUpRight, Plus, Send, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { AnimatedCurrency, EASE_OUT } from './MotionPrimitives';
import { formatCurrency, formatShortDate } from '../lib/format';

export function WalletSection({ walletData, onSendMoney, onTopUp }) {
  const [recipientHandle, setRecipientHandle] = useState('@nadia');
  const [customName, setCustomName] = useState('');
  const [amount, setAmount] = useState('45.00');
  const [note, setNote] = useState('Split for Trail 04 laces');
  const [busySend, setBusySend] = useState(false);
  const [busyTopUp, setBusyTopUp] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const primary = walletData?.primary;
  const contacts = walletData?.contacts || [];
  const transactions = walletData?.transactions || [];

  const isExistingContact = contacts.some(
    (c) => c.handle.toLowerCase() === recipientHandle.trim().toLowerCase()
  );

  async function handleSendSubmit(e) {
    e.preventDefault();
    setFeedback(null);
    setBusySend(true);
    try {
      const result = await onSendMoney({
        recipientHandle,
        recipientName: customName,
        amountDollars: Number(amount),
        note,
      });
      setFeedback({
        type: 'success',
        text: `Sent ${formatCurrency(result.transaction.amount_cents)} to ${recipientHandle} (${result.transaction.reference_code})`,
      });
      setNote('');
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusySend(false);
    }
  }

  async function handleQuickTopUp(dollars) {
    setFeedback(null);
    setBusyTopUp(true);
    try {
      const result = await onTopUp({
        amountDollars: dollars,
        note: `Dummy wallet deposit (+$${dollars})`,
      });
      setFeedback({
        type: 'success',
        text: `Added ${formatCurrency(result.transaction.amount_cents)} dummy balance (${result.transaction.reference_code})`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyTopUp(false);
    }
  }

  return (
    <section id="wallet" className="py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs text-[#7b7266]">Member wallet · Dummy funds</p>
          <h2 className="mt-2 text-3xl font-normal tracking-[-0.015em] text-[#1f1b16]">
            Send dummy money or pay at checkout
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#5e554a]">
            Every transfer, deposit, and pair purchased updates the SQLite ledger in real time. No
            real currency or external card processing is involved.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Member Wallet Card (5 cols) */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#1f1b16]/12 bg-[#1f1b16] p-6 text-[#fdfbf7] lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-sm text-[#a1a1a6]">
                  <Wallet size={16} strokeWidth={1.5} />
                  <span>Alder Member Wallet</span>
                </div>
                <span className="rounded-md border border-[#fdfbf7]/15 px-2 py-0.5 font-mono text-xs text-[#fdfbf7]/80">
                  Demo funds
                </span>
              </div>

              <div className="mt-8">
                <p className="text-xs text-[#a1a1a6]">Available balance</p>
                <div className="mt-1 text-4xl font-medium tracking-[-0.02em] text-[#fdfbf7]">
                  <AnimatedCurrency cents={primary?.balance_cents ?? 0} />
                </div>
              </div>

              <div className="mt-8 flex items-center justify-between border-t border-dashed border-[#fdfbf7]/18 pt-4 font-mono text-xs text-[#a1a1a6]">
                <span>{primary?.handle || '@you'}</span>
                <span>{primary?.account_number || 'AS-4092-881'}</span>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-xs text-[#a1a1a6]">Add dummy funds</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {[100, 250, 500].map((amt) => (
                  <motion.button
                    key={amt}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    disabled={busyTopUp}
                    onClick={() => handleQuickTopUp(amt)}
                    className="inline-flex h-10 items-center justify-center gap-1 rounded-lg border border-[#fdfbf7]/16 bg-[#2c2721] font-mono text-xs tabular-nums text-[#fdfbf7] transition-colors duration-150 hover:bg-[#383129] disabled:opacity-50"
                  >
                    <Plus size={14} strokeWidth={1.5} />
                    <span>${amt}</span>
                  </motion.button>
                ))}
              </div>
            </div>
          </div>

          {/* Send Dummy Money Form (7 cols) */}
          <form
            onSubmit={handleSendSubmit}
            className="flex flex-col justify-between rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 lg:col-span-7"
          >
            <div>
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-medium text-[#1f1b16]">Send dummy money</h3>
                <span className="font-mono text-xs text-[#7b7266]">Instant SQLite transfer</span>
              </div>

              {/* Quick recipient chips */}
              <div className="mt-4">
                <label className="block text-xs text-[#5e554a]">Quick recipients</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {contacts.map((contact) => {
                    const active = recipientHandle.toLowerCase() === contact.handle.toLowerCase();
                    return (
                      <button
                        key={contact.id}
                        type="button"
                        onClick={() => {
                          setRecipientHandle(contact.handle);
                          setCustomName('');
                        }}
                        className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs transition-colors duration-150 ${
                          active
                            ? 'border-[#1f1b16] bg-[#1f1b16] text-[#fdfbf7]'
                            : 'border-[#1f1b16]/12 bg-[#f7f4ee] text-[#1f1b16] hover:border-[#1f1b16]/30'
                        }`}
                      >
                        <span className="font-medium">{contact.owner_name}</span>
                        <span className={active ? 'font-mono text-[#fdfbf7]/75' : 'font-mono text-[#7b7266]'}>
                          {contact.handle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="recipient-handle" className="block text-xs text-[#5e554a]">
                    Recipient handle
                  </label>
                  <input
                    id="recipient-handle"
                    type="text"
                    required
                    value={recipientHandle}
                    onChange={(e) => setRecipientHandle(e.target.value)}
                    placeholder="@friend"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-sm text-[#1f1b16] focus:border-[#b84a27] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="transfer-amount" className="block text-xs text-[#5e554a]">
                    Amount (USD)
                  </label>
                  <input
                    id="transfer-amount"
                    type="number"
                    min="0.01"
                    max="5000"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 font-mono text-sm tabular-nums text-[#1f1b16] focus:border-[#b84a27] focus:outline-none"
                  />
                </div>
              </div>

              {!isExistingContact && recipientHandle.trim() ? (
                <div className="mt-4">
                  <label htmlFor="custom-name" className="block text-xs text-[#5e554a]">
                    New recipient name (optional)
                  </label>
                  <input
                    id="custom-name"
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Tariq Hasan"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-sm text-[#1f1b16] focus:border-[#b84a27] focus:outline-none"
                  />
                </div>
              ) : null}

              <div className="mt-4">
                <label htmlFor="transfer-note" className="block text-xs text-[#5e554a]">
                  Reference note
                </label>
                <input
                  id="transfer-note"
                  type="text"
                  maxLength={120}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Shoe split or cobbler repair"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#1f1b16]/14 bg-[#f7f4ee] px-3 text-sm text-[#1f1b16] focus:border-[#b84a27] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-h-5 text-xs">
                {feedback ? (
                  <span className={feedback.type === 'error' ? 'text-[#dc2626]' : 'text-[#16a34a]'}>
                    {feedback.text}
                  </span>
                ) : (
                  <span className="text-[#7b7266]">
                    Recipient balances persist across reloads
                  </span>
                )}
              </div>

              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.12, ease: EASE_OUT }}
                disabled={busySend}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#b84a27] px-5 text-sm font-medium text-[#fdfbf7] transition-colors duration-150 hover:bg-[#9e3d1e] disabled:opacity-50"
              >
                <Send size={16} strokeWidth={1.5} />
                <span>{busySend ? 'Sending' : 'Send dummy money'}</span>
              </motion.button>
            </div>
          </form>
        </div>

        {/* Peer Directory & Live Ledger */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 lg:col-span-4">
            <h3 className="text-sm font-medium text-[#1f1b16]">Peer wallet balances</h3>
            <p className="mt-1 text-xs text-[#7b7266]">
              Balances update immediately when you send dummy funds
            </p>
            <ul className="mt-4 divide-y divide-[#1f1b16]/8">
              {contacts.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-[#1f1b16]">{c.owner_name}</p>
                    <p className="font-mono text-xs text-[#7b7266]">{c.handle}</p>
                  </div>
                  <span className="font-mono text-sm tabular-nums text-[#1f1b16]">
                    {formatCurrency(c.balance_cents)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-[#1f1b16]">Transaction ledger</h3>
              <span className="font-mono text-xs tabular-nums text-[#7b7266]">
                {transactions.length} entries
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1f1b16]/10 text-xs font-normal text-[#7b7266]">
                    <th className="pb-2.5 font-normal">Reference</th>
                    <th className="pb-2.5 font-normal">Counterparty</th>
                    <th className="pb-2.5 font-normal">Note</th>
                    <th className="pb-2.5 font-normal">Date</th>
                    <th className="pb-2.5 text-right font-normal">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1f1b16]/8">
                  {transactions.map((tx) => {
                    const isIncoming =
                      tx.tx_type === 'topup' ||
                      tx.tx_type === 'refund' ||
                      tx.to_handle === primary?.handle;

                    const counterparty =
                      tx.tx_type === 'topup'
                        ? 'Dummy deposit'
                        : tx.tx_type === 'purchase'
                          ? 'Alder & Sole store'
                          : tx.tx_type === 'refund'
                            ? 'Order refund'
                            : isIncoming
                              ? `${tx.from_name || tx.from_handle}`
                              : `${tx.to_name || tx.to_handle}`;

                    return (
                      <tr key={tx.id} className="hover:bg-[#f7f4ee]/70">
                        <td className="py-3 pr-3 font-mono text-xs text-[#5e554a]">
                          {tx.reference_code}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2 text-[#1f1b16]">
                            {isIncoming ? (
                              <ArrowDownLeft size={14} strokeWidth={1.5} className="text-[#16a34a]" />
                            ) : (
                              <ArrowUpRight size={14} strokeWidth={1.5} className="text-[#5e554a]" />
                            )}
                            <span>{counterparty}</span>
                          </div>
                        </td>
                        <td className="max-w-[220px] truncate py-3 pr-3 text-[#5e554a]">
                          {tx.note}
                        </td>
                        <td className="py-3 pr-3 font-mono text-xs text-[#7b7266]">
                          {formatShortDate(tx.created_at)}
                        </td>
                        <td
                          className={`py-3 text-right font-mono text-sm tabular-nums ${
                            isIncoming ? 'text-[#16a34a]' : 'text-[#1f1b16]'
                          }`}
                        >
                          {isIncoming ? '+' : '-'}
                          {formatCurrency(tx.amount_cents)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
