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
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  CalendarCheck,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  RecurringItem,
  RecurringCategory,
  RecurringType,
  CurrencyCode,
} from '../types/finance';
import {
  formatCurrency,
  getMonthlyDueStatus,
  getLastWorkingDayOfMonth,
  RECURRING_CATEGORY_LABELS,
} from '../utils/formatters';

interface RecurringBillsViewProps {
  recurring: RecurringItem[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onAddRecurring: (item: Omit<RecurringItem, 'id'>) => void;
  onUpdateRecurring: (id: string, updates: Partial<RecurringItem>) => void;
  onDeleteRecurring: (id: string) => void;
  onMarkPaid: (item: RecurringItem) => void;
  externalAddTrigger?: number;
}

export const RecurringBillsView: React.FC<RecurringBillsViewProps> = ({
  recurring,
  currency,
  isPrivacyMode,
  onAddRecurring,
  onUpdateRecurring,
  onDeleteRecurring,
  onMarkPaid,
  externalAddTrigger,
}) => {
  const [filter, setFilter] = useState<'all' | 'inflow' | 'outflow' | 'pending' | 'paid'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringItem | null>(null);

  // Form State
  const [type, setType] = useState<RecurringType>('expense');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RecurringCategory>('utility');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState(1);

  React.useEffect(() => {
    if (externalAddTrigger) {
      openCreateModal('expense');
    }
  }, [externalAddTrigger]);
  const [isLastWorkingDay, setIsLastWorkingDay] = useState(false);
  const [autoReminderDays, setAutoReminderDays] = useState(3);
  const [billingEntity, setBillingEntity] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const lastWorkingDayInfo = getLastWorkingDayOfMonth(currentYear, currentMonth);

  const openCreateModal = (defaultType: RecurringType = 'expense') => {
    setEditingItem(null);
    setType(defaultType);
    setTitle(defaultType === 'income' ? 'Monthly Tech Salary' : '');
    setCategory(defaultType === 'income' ? 'salary' : 'utility');
    setAmount('');
    setDueDay(5);
    setIsLastWorkingDay(defaultType === 'income');
    setAutoReminderDays(3);
    setBillingEntity(defaultType === 'income' ? 'Company Payroll' : '');
    setNotes('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: RecurringItem) => {
    setEditingItem(item);
    setType(item.type || 'expense');
    setTitle(item.title);
    setCategory(item.category);
    setAmount(String(item.amount));
    setDueDay(item.dueDay);
    setIsLastWorkingDay(!!item.isLastWorkingDay);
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
      setFormError('Please enter a title or payee');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid amount');
      return;
    }

    if (editingItem) {
      onUpdateRecurring(editingItem.id, {
        type,
        title: title.trim(),
        category,
        amount: parsedAmount,
        dueDay: Number(dueDay),
        isLastWorkingDay: category === 'salary' ? isLastWorkingDay : false,
        autoReminderDays: Number(autoReminderDays),
        billingEntity: billingEntity.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      onAddRecurring({
        type,
        title: title.trim(),
        category,
        amount: parsedAmount,
        frequency: 'monthly',
        dueDay: Number(dueDay),
        isLastWorkingDay: category === 'salary' ? isLastWorkingDay : false,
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
        colors: item.type === 'income' ? ['#059669', '#34D399'] : ['#0284C7', '#D97706'],
      });
    } catch {}
    onMarkPaid(item);
  };

  const getCategoryIcon = (cat: RecurringCategory, itemType: RecurringType) => {
    if (itemType === 'income') {
      return <Briefcase className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
    }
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
    const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate, item.isLastWorkingDay);
    if (filter === 'inflow') return item.type === 'income';
    if (filter === 'outflow') return item.type === 'expense';
    if (filter === 'paid') return due.status === 'paid';
    if (filter === 'pending') return due.status !== 'paid';
    return true;
  });

  const totalMonthlyInflow = recurring
    .filter((r) => r.type === 'income')
    .reduce((sum, item) => sum + item.amount, 0);

  const totalMonthlyOutflow = recurring
    .filter((r) => r.type !== 'income')
    .reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Top Banner with Inflow & Outflow Commitments */}
      <div className="app-card rounded-3xl p-6 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recurring Financial Commitments
            </span>
            <div className="flex items-baseline gap-4 mt-1">
              <div>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold block">
                  Expected Inflow
                </span>
                <span className="text-xl sm:text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                  {isPrivacyMode ? '••••' : formatCurrency(totalMonthlyInflow, currency)}
                </span>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
              <div>
                <span className="text-xs text-rose-600 dark:text-rose-400 font-bold block">
                  Bills Outflow
                </span>
                <span className="text-xl sm:text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                  {isPrivacyMode ? '••••' : formatCurrency(totalMonthlyOutflow, currency)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => openCreateModal('income')}
              className="btn-3d btn-3d-emerald px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Recurring Salary</span>
            </button>
            <button
              onClick={() => openCreateModal('expense')}
              className="btn-3d btn-3d-amber px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Bill</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/60 overflow-x-auto no-scrollbar">
        {[
          { key: 'all', label: 'All Items' },
          { key: 'inflow', label: 'Salary & Inflow' },
          { key: 'outflow', label: 'Bills & Outflow' },
          { key: 'pending', label: 'Pending / Due' },
          { key: 'paid', label: 'Credited / Paid' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
              filter === tab.key
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Recurring Items List */}
      <div className="space-y-3">
        {filteredItems.length === 0 ? (
          <div className="app-card p-10 rounded-3xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <CalendarCheck className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                No Recurring Schedules Setup
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Set up recurring salary (credits on last working day) and monthly bills (rent, utilities)
                so you never need to type them again.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5">
              <button
                onClick={() => openCreateModal('income')}
                className="btn-3d btn-3d-emerald px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold"
              >
                + Add Salary (Last Working Day)
              </button>
              <button
                onClick={() => openCreateModal('expense')}
                className="btn-3d btn-3d-amber px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold"
              >
                + Add Utility Bill
              </button>
            </div>
          </div>
        ) : (
          filteredItems.map((item) => {
            const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate, item.isLastWorkingDay);
            const isPaid = due.status === 'paid';
            const isOverdue = due.status === 'overdue';
            const isDueToday = due.status === 'due_today';
            const isIncome = item.type === 'income';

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
                      isIncome
                        ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'
                        : isPaid
                        ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        : isOverdue
                        ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400'
                        : 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'
                    }`}
                  >
                    {getCategoryIcon(item.category, item.type)}
                  </div>
                  <div className="truncate">
                    <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 truncate">
                      <span>{item.title}</span>
                      {item.isLastWorkingDay && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200">
                          Last Working Day (Mon-Sat)
                        </span>
                      )}
                      {item.billingEntity && (
                        <span className="text-xs text-slate-500 font-normal">
                          ({item.billingEntity})
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 flex items-center gap-2 mt-1">
                      <span
                        className={`font-mono font-bold ${
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isPrivacyMode
                          ? '••••'
                          : `${isIncome ? '+' : ''}${formatCurrency(item.amount, currency)}`}
                      </span>
                      <span>·</span>
                      <span>
                        {item.isLastWorkingDay
                          ? `${lastWorkingDayInfo.dayName}, Day ${lastWorkingDayInfo.dayNum}`
                          : `Due ${item.dueDay}th`}
                      </span>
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
                          ? isIncome
                            ? 'Credited ✓'
                            : 'Paid ✓'
                          : isOverdue
                          ? `Overdue by ${due.daysDiff}d`
                          : isDueToday
                          ? 'Due Today!'
                          : `In ${due.daysDiff}d`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-800">
                  {!isPaid ? (
                    <button
                      onClick={() => handlePayClick(item)}
                      className={`btn-3d px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 ${
                        isIncome ? 'btn-3d-emerald' : 'btn-3d-amber'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      <span>{isIncome ? 'Confirm Credited' : 'Mark Paid'}</span>
                    </button>
                  ) : (
                    <div className="px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs sm:text-sm font-semibold flex items-center gap-1">
                      <Check className="w-4 h-4" />
                      <span>{isIncome ? 'Credited' : 'Settled'}</span>
                    </div>
                  )}

                  <button
                    onClick={() => openEditModal(item)}
                    className="p-2 text-slate-400 hover:text-cyan-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    title="Edit Amount or Schedule"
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

      {/* Add / Edit Recurring Item Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-lg app-card rounded-3xl p-6 shadow-2xl flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white">
                  {editingItem ? 'Edit Recurring Schedule' : 'New Recurring Inflow / Bill'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure salary on last working day or monthly expenses
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="pt-4 overflow-y-auto no-scrollbar space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-xs sm:text-sm">
                  {formError}
                </div>
              )}

              {/* Inflow vs Outflow switch */}
              <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setType('income');
                    setCategory('salary');
                    setIsLastWorkingDay(true);
                  }}
                  className={`py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                    type === 'income'
                      ? 'btn-3d btn-3d-emerald text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <ArrowDownRight className="w-4 h-4" />
                  Recurring Income / Salary
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType('expense');
                    setCategory('utility');
                    setIsLastWorkingDay(false);
                  }}
                  className={`py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                    type === 'expense'
                      ? 'btn-3d btn-3d-amber text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  Recurring Bill / Expense
                </button>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    type === 'income'
                      ? 'e.g. Senior Tech Salary, Consulting Retainer'
                      : 'e.g. BESCOM Power Bill, House Rent'
                  }
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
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
                    onChange={(e) => {
                      const val = e.target.value as RecurringCategory;
                      setCategory(val);
                      if (val === 'salary') setIsLastWorkingDay(true);
                    }}
                    className="w-full h-12 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  >
                    {type === 'income' ? (
                      <>
                        <option value="salary">Salary (Last Working Day)</option>
                        <option value="freelance">Freelance / Retainer</option>
                        <option value="dividend">Recurring Dividend</option>
                        <option value="other">Other Income</option>
                      </>
                    ) : (
                      <>
                        <option value="utility">Utility (Power/Water/Gas)</option>
                        <option value="rent">Rent / Property Lease</option>
                        <option value="subscription">Subscription & Streaming</option>
                        <option value="loan_emi">Loan / EMI Payment</option>
                        <option value="insurance">Insurance Policy</option>
                        <option value="other">Other Recurring</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Amount (Adjustable anytime)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              {/* Special Last Working Day Switch for Salary */}
              {category === 'salary' && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-300">
                      Credit on Last Working Day of Month
                    </span>
                    <input
                      type="checkbox"
                      checked={isLastWorkingDay}
                      onChange={(e) => setIsLastWorkingDay(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded"
                    />
                  </div>
                  <p className="text-xs text-emerald-800 dark:text-emerald-400 leading-relaxed">
                    Working days are Mon–Sat (Sunday is off). This month's salary will be credited on:{' '}
                    <strong>
                      {lastWorkingDayInfo.dayName}, Day {lastWorkingDayInfo.dayNum} (
                      {lastWorkingDayInfo.dateStr})
                    </strong>
                    .
                  </p>
                </div>
              )}

              {!isLastWorkingDay && (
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
              )}

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Entity / Company / Biller Name (Optional)
                </label>
                <input
                  type="text"
                  value={billingEntity}
                  onChange={(e) => setBillingEntity(e.target.value)}
                  placeholder="e.g. HDFC Salary, BESCOM, Airtel"
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className={`btn-3d w-full py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5 ${
                    type === 'income' ? 'btn-3d-emerald' : 'btn-3d-amber'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                  <span>{editingItem ? 'Save Changes' : 'Create Recurring Schedule'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
