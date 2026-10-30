import React, { useState } from 'react';
import {
  Plus,
  Zap,
  Home,
  Tv,
  CheckCircle2,
  Edit2,
  Trash2,
  Check,
  X,
  Bell,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { RecurringItem, RecurringCategory, CurrencyCode } from '../types/finance';
import { formatCurrency, getMonthlyDueStatus } from '../utils/formatters';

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
        colors: ['#059669', '#0284C7', '#D97706'],
      });
    } catch {}
    onMarkPaid(item);
  };

  const getCategoryIcon = (cat: RecurringCategory) => {
    switch (cat) {
      case 'rent':
        return <Home className="w-5 h-5 text-amber-500" />;
      case 'utility':
        return <Zap className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />;
      case 'subscription':
        return <Tv className="w-5 h-5 text-violet-500" />;
      default:
        return <Bell className="w-5 h-5 text-slate-500" />;
    }
  };

  const filteredItems = recurring.filter((item) => {
    const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate);
    if (filter === 'paid') return due.status === 'paid';
    if (filter === 'overdue') return due.status === 'overdue';
    if (filter === 'pending') return due.status !== 'paid';
    return true;
  });

  const totalMonthlyCommitment = recurring.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Top Banner */}
      <div className="app-card rounded-3xl p-6 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Monthly Commitments
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
              {isPrivacyMode ? '••••••' : formatCurrency(totalMonthlyCommitment, currency)}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              {recurring.length} recurring bills and utilities
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="btn-3d btn-3d-amber px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Bill</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/60 overflow-x-auto no-scrollbar">
        {[
          { key: 'all', label: 'All Bills' },
          { key: 'pending', label: 'Due / Pending' },
          { key: 'overdue', label: 'Overdue' },
          { key: 'paid', label: 'Paid This Month' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
              filter === tab.key
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Recurring Bills List */}
      <div className="space-y-3">
        {filteredItems.length === 0 ? (
          <div className="app-card p-10 rounded-3xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <Zap className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                No Recurring Bills Configured
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Track your rent, power bills, WiFi, and subscriptions to never miss a due date.
              </p>
            </div>
            <button
              onClick={openCreateModal}
              className="btn-3d btn-3d-amber px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add First Bill</span>
            </button>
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
                className={`app-card p-4 sm:p-5 rounded-2xl transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isOverdue
                    ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/20'
                    : isPaid
                    ? 'opacity-85'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      isPaid
                        ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'
                        : isOverdue
                        ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400'
                        : 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'
                    }`}
                  >
                    {getCategoryIcon(item.category)}
                  </div>
                  <div className="truncate">
                    <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 truncate">
                      <span>{item.title}</span>
                      {item.billingEntity && (
                        <span className="text-xs text-slate-500 font-normal">
                          ({item.billingEntity})
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 flex items-center gap-2 mt-1">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {isPrivacyMode ? '••••' : formatCurrency(item.amount, currency)}
                      </span>
                      <span>·</span>
                      <span>Due {item.dueDay}th of month</span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          isPaid
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isOverdue
                            ? 'text-rose-600 dark:text-rose-400'
                            : isDueToday
                            ? 'text-amber-600 dark:text-amber-400 font-bold'
                            : 'text-slate-600 dark:text-slate-400'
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

                <div className="flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-800">
                  {!isPaid ? (
                    <button
                      onClick={() => handlePayClick(item)}
                      className="btn-3d btn-3d-emerald px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      <span>Mark Paid</span>
                    </button>
                  ) : (
                    <div className="px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs sm:text-sm font-semibold flex items-center gap-1">
                      <Check className="w-4 h-4" />
                      <span>Settled</span>
                    </div>
                  )}

                  <button
                    onClick={() => openEditModal(item)}
                    className="p-2 text-slate-400 hover:text-cyan-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onDeleteRecurring(item.id)}
                    className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Bill Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-0 sm:p-4">
          <div className="w-full max-w-lg app-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white">
                  {editingItem ? 'Edit Recurring Bill' : 'New Recurring Bill'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure rent, electricity, gas, internet or subscriptions
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 overflow-y-auto no-scrollbar space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-xs sm:text-sm">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Bill Name / Service
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. BESCOM Electricity, Fiber WiFi, Apartment Rent"
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as RecurringCategory)}
                    className="w-full h-12 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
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
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Monthly Due Day (1-31)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={dueDay}
                    onChange={(e) => setDueDay(Number(e.target.value))}
                    className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Reminder (Days Before)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={autoReminderDays}
                    onChange={(e) => setAutoReminderDays(Number(e.target.value))}
                    className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Provider / Biller Name (Optional)
                </label>
                <input
                  type="text"
                  value={billingEntity}
                  onChange={(e) => setBillingEntity(e.target.value)}
                  placeholder="e.g. BESCOM Consumer ID #9928"
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  className="btn-3d btn-3d-amber w-full py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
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
