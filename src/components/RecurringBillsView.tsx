import React, { useState } from 'react';
import {
  Plus,
  Zap,
  Home,
  Tv,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Edit2,
  Trash2,
  Check,
  X,
  Bell,
  Calendar,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { RecurringItem, RecurringCategory, CurrencyCode } from '../types/finance';
import { formatCurrency, getMonthlyDueStatus, RECURRING_CATEGORY_LABELS } from '../utils/formatters';

interface RecurringBillsViewProps {
  recurring: RecurringItem[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onAddRecurring: (item: Omit<RecurringItem, 'id'>) => void;
  onUpdateRecurring: (id: string, updates: Partial<RecurringItem>) => void;
  onDeleteRecurring: (id: string) => void;
  onMarkPaid: (item: RecurringItem) => void;
}

export const RecurringBillsView: React.FC<RecurringBillsViewProps> = ({
  recurring,
  currency,
  isPrivacyMode,
  onAddRecurring,
  onUpdateRecurring,
  onDeleteRecurring,
  onMarkPaid,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'overdue' | 'paid'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringItem | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RecurringCategory>('utility');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState(1);
  const [autoReminderDays, setAutoReminderDays] = useState(3);
  const [billingEntity, setBillingEntity] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const openCreateModal = () => {
    setEditingItem(null);
    setTitle('');
    setCategory('utility');
    setAmount('');
    setDueDay(5);
    setAutoReminderDays(3);
    setBillingEntity('');
    setNotes('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: RecurringItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setCategory(item.category);
    setAmount(String(item.amount));
    setDueDay(item.dueDay);
    setAutoReminderDays(item.autoReminderDays || 3);
    setBillingEntity(item.billingEntity || '');
    setNotes(item.notes || '');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (!title.trim()) {
      setFormError('Please enter a bill or subscription title');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid amount');
      return;
    }

    if (editingItem) {
      onUpdateRecurring(editingItem.id, {
        title: title.trim(),
        category,
        amount: parsedAmount,
        dueDay: Number(dueDay),
        autoReminderDays: Number(autoReminderDays),
        billingEntity: billingEntity.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      onAddRecurring({
        title: title.trim(),
        category,
        amount: parsedAmount,
        frequency: 'monthly',
        dueDay: Number(dueDay),
        autoReminderDays: Number(autoReminderDays),
        billingEntity: billingEntity.trim() || undefined,
        status: 'active',
        notes: notes.trim() || undefined,
      });
    }
    setIsModalOpen(false);
  };

  const handlePayClick = (item: RecurringItem) => {
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#10B981', '#06B6D4', '#F59E0B'],
      });
    } catch {
      // ignore
    }
    onMarkPaid(item);
  };

  const getCategoryIcon = (cat: RecurringCategory) => {
    switch (cat) {
      case 'rent':
        return <Home className="w-4 h-4 text-amber-400" />;
      case 'utility':
        return <Zap className="w-4 h-4 text-cyan-400" />;
      case 'subscription':
        return <Tv className="w-4 h-4 text-violet-400" />;
      default:
        return <Bell className="w-4 h-4 text-slate-400" />;
    }
  };

  // Filter items
  const filteredItems = recurring.filter((item) => {
    const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate);
    if (filter === 'paid') return due.status === 'paid';
    if (filter === 'overdue') return due.status === 'overdue';
    if (filter === 'pending') return due.status !== 'paid';
    return true;
  });

  // Calculate totals
  const totalMonthlyCommitment = recurring.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Top Banner */}
      <div className="obsidian-card rounded-3xl p-5 border border-white/[0.08] relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total Monthly Recurring
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white mt-1">
              {isPrivacyMode ? '••••••' : formatCurrency(totalMonthlyCommitment, currency)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {recurring.length} active recurring commitments & utilities
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="btn-3d btn-3d-amber px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-950 flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Bill</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-900/90 rounded-2xl border border-white/[0.06] overflow-x-auto no-scrollbar">
        {[
          { key: 'all', label: 'All Bills' },
          { key: 'pending', label: 'Due / Pending' },
          { key: 'overdue', label: 'Overdue' },
          { key: 'paid', label: 'Paid This Month' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
              filter === tab.key
                ? 'bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Recurring Bills List */}
      <div className="space-y-2.5">
        {filteredItems.length === 0 ? (
          <div className="obsidian-card p-8 rounded-2xl text-center border border-white/[0.05]">
            <p className="text-xs text-slate-400">No recurring items found in this tab.</p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate);
            const isPaid = due.status === 'paid';
            const isOverdue = due.status === 'overdue';
            const isDueToday = due.status === 'due_today';

            return (
              <div
                key={item.id}
                className={`obsidian-card p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isOverdue
                    ? 'border-rose-500/30 bg-rose-950/20'
                    : isPaid
                    ? 'border-emerald-500/20 opacity-80'
                    : 'border-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isPaid
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : isOverdue
                        ? 'bg-rose-500/20 text-rose-400'
                        : 'bg-amber-500/20 text-amber-400'
                    }`}
                  >
                    {getCategoryIcon(item.category)}
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-bold text-white flex items-center gap-2 truncate">
                      <span>{item.title}</span>
                      {item.billingEntity && (
                        <span className="text-[10px] text-slate-400 font-normal">
                          ({item.billingEntity})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                      <span className="font-mono font-bold text-white">
                        {isPrivacyMode ? '••••' : formatCurrency(item.amount, currency)}
                      </span>
                      <span>·</span>
                      <span className="text-slate-400">Due {item.dueDay}th of month</span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          isPaid
                            ? 'text-emerald-400'
                            : isOverdue
                            ? 'text-rose-400'
                            : isDueToday
                            ? 'text-amber-400 font-bold'
                            : 'text-slate-400'
                        }`}
                      >
                        {isPaid
                          ? 'Paid ✓'
                          : isOverdue
                          ? `Overdue by ${due.daysDiff}d`
                          : isDueToday
                          ? 'Due Today!'
                          : `Due in ${due.daysDiff}d`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions: Pay / Edit / Delete */}
                <div className="flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.05]">
                  {!isPaid ? (
                    <button
                      onClick={() => handlePayClick(item)}
                      className="btn-3d btn-3d-emerald px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-950 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Mark Paid</span>
                    </button>
                  ) : (
                    <div className="px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Settled</span>
                    </div>
                  )}

                  <button
                    onClick={() => openEditModal(item)}
                    className="p-2 text-slate-400 hover:text-cyan-400 rounded-lg hover:bg-white/[0.05] transition"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDeleteRecurring(item.id)}
                    className="p-2 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-white/[0.05] transition"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Bill Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
          <div className="w-full max-w-lg obsidian-card rounded-t-3xl sm:rounded-3xl border border-white/[0.09] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-slideUp">
            <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold font-display text-white">
                  {editingItem ? 'Edit Recurring Bill' : 'New Recurring Bill'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Configure rent, electricity, gas, internet or subscriptions
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 overflow-y-auto no-scrollbar space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Bill Name / Service</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. BESCOM Electricity, Fiber WiFi, Apartment Rent"
                  className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none focus:border-amber-500/50"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as RecurringCategory)}
                    className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                  >
                    <option value="utility">Utility (Power/Water/Gas)</option>
                    <option value="rent">Rent / Property Lease</option>
                    <option value="subscription">Subscription & Streaming</option>
                    <option value="loan_emi">Loan / EMI Payment</option>
                    <option value="insurance">Insurance Policy</option>
                    <option value="other">Other Recurring</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Amount</label>
                  <input
                    type="number"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none focus:border-amber-500/50"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Monthly Due Day (1-31)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={dueDay}
                    onChange={(e) => setDueDay(Number(e.target.value))}
                    className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Reminder (Days Before)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={autoReminderDays}
                    onChange={(e) => setAutoReminderDays(Number(e.target.value))}
                    className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Provider / Landlord / Biller Name (Optional)
                </label>
                <input
                  type="text"
                  value={billingEntity}
                  onChange={(e) => setBillingEntity(e.target.value)}
                  placeholder="e.g. BESCOM Consumer ID #9928, Sunil Verma"
                  className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-amber w-full py-3.5 rounded-2xl text-xs font-bold text-slate-950 flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>{editingItem ? 'Save Changes' : 'Create Recurring Bill'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
