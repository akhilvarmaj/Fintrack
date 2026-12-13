import React, { useState, useMemo } from 'react';
import {
  Plus,
  CheckCircle2,
  Pencil,
  Trash2,
  CalendarClock,
  SkipForward,
} from 'lucide-react';
import {
  RecurringItem,
  RecurringCategory,
  RecurringType,
  Frequency,
  Transaction,
  CurrencyCode,
} from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import {
  getTodayIST,
  getCurrentMonthKeyIST,
  getLastWorkingDayOfMonth,
  formatFriendlyDate,
  WorkingDaysRule,
} from '../utils/dates';
import {
  getRecurringOccurrenceStatus,
  calculateSalaryReport,
} from '../utils/financeEngine';
import { ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';

interface RecurringBillsViewProps {
  recurring: RecurringItem[];
  transactions: Transaction[];
  workingDaysRule: WorkingDaysRule;
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onAddRecurring: (item: Omit<RecurringItem, 'id'>) => void;
  onUpdateRecurring: (id: string, updates: Partial<RecurringItem>) => void;
  onDeleteRecurring: (id: string) => void;
  onMarkPaid: (
    item: RecurringItem,
    actualAmount?: number,
    paidDate?: string,
    salaryPeriod?: string
  ) => void;
}

export const RecurringBillsView: React.FC<RecurringBillsViewProps> = ({
  recurring,
  transactions,
  workingDaysRule,
  currency,
  notation,
  isPrivacyMode,
  onAddRecurring,
  onUpdateRecurring,
  onDeleteRecurring,
  onMarkPaid,
}) => {
  const todayIST = getTodayIST();
  const currentMonthKey = getCurrentMonthKeyIST();
  const [curYear, curMonth] = currentMonthKey.split('-').map(Number);

  const [filter, setFilter] = useState<'all' | 'salary' | 'bills' | 'pending' | 'paid'>('all');
  const [salaryViewMode, setSalaryViewMode] = useState<'cash_flow' | 'income_period'>('income_period');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<RecurringItem | null>(null);

  // Payment / Actual amount modal
  const [payingTarget, setPayingTarget] = useState<{
    item: RecurringItem;
    periodKey: string;
    expectedAmount: number;
    remainingAmount: number;
  } | null>(null);
  const [actualAmountInput, setActualAmountInput] = useState('');
  const [actualDateInput, setActualDateInput] = useState(todayIST);
  const [salaryPeriodInput, setSalaryPeriodInput] = useState(currentMonthKey);

  // Schedule Form State
  const [type, setType] = useState<RecurringType>('expense');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RecurringCategory>('utility');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [customIntervalDays, setCustomIntervalDays] = useState('14');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('5');
  const [isLastWorkingDay, setIsLastWorkingDay] = useState(false);
  const [itemWorkingRule, setItemWorkingRule] = useState<WorkingDaysRule>(workingDaysRule);
  const [manualOverrideDate, setManualOverrideDate] = useState('');
  const [autoReminderDays, setAutoReminderDays] = useState('3');
  const [billingEntity, setBillingEntity] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

  const salaryReport = useMemo(
    () =>
      calculateSalaryReport(
        transactions,
        recurring,
        curYear,
        curMonth,
        salaryViewMode,
        workingDaysRule
      ),
    [transactions, recurring, curYear, curMonth, salaryViewMode, workingDaysRule]
  );

  const enrichedItems = useMemo(() => {
    return recurring.map((item) => ({
      item,
      occ: getRecurringOccurrenceStatus(item, transactions, todayIST, workingDaysRule),
    }));
  }, [recurring, transactions, todayIST, workingDaysRule]);

  const filteredItems = useMemo(() => {
    return enrichedItems.filter(({ item, occ }) => {
      if (filter === 'salary') return item.type === 'income';
      if (filter === 'bills') return item.type === 'expense';
      if (filter === 'paid') return occ.status === 'paid';
      if (filter === 'pending') return occ.status !== 'paid' && occ.status !== 'skipped';
      return true;
    });
  }, [enrichedItems, filter]);

  const openCreateModal = (defaultType: RecurringType = 'expense') => {
    setEditingItem(null);
    setType(defaultType);
    setTitle(defaultType === 'income' ? 'Monthly Salary' : '');
    setCategory(defaultType === 'income' ? 'salary' : 'utility');
    setFrequency('monthly');
    setCustomIntervalDays('14');
    setAmount('');
    setDueDay('5');
    setIsLastWorkingDay(defaultType === 'income');
    setItemWorkingRule(workingDaysRule);
    setManualOverrideDate('');
    setAutoReminderDays('3');
    setBillingEntity('');
    setNotes('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: RecurringItem) => {
    setEditingItem(item);
    setType(item.type || 'expense');
    setTitle(item.title);
    setCategory(item.category);
    setFrequency(item.frequency || 'monthly');
    setCustomIntervalDays(String(item.customIntervalDays || 14));
    setAmount(String(item.amount));
    setDueDay(String(item.dueDay || 1));
    setIsLastWorkingDay(!!item.isLastWorkingDay);
    setItemWorkingRule(item.workingDaysRule || workingDaysRule);
    setManualOverrideDate(item.manualDueOverrideByPeriod?.[currentMonthKey] || '');
    setAutoReminderDays(String(item.autoReminderDays || 3));
    setBillingEntity(item.billingEntity || '');
    setNotes(item.notes || '');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (!title.trim()) {
      setFormError('Enter a title.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Enter a valid amount greater than 0.');
      return;
    }

    const dueDayNum = Math.min(31, Math.max(1, parseInt(dueDay, 10) || 1));
    const overrides = { ...(editingItem?.manualDueOverrideByPeriod || {}) };
    if (manualOverrideDate) {
      overrides[currentMonthKey] = manualOverrideDate;
    } else {
      delete overrides[currentMonthKey];
    }

    const payload: Omit<RecurringItem, 'id'> = {
      type,
      title: title.trim(),
      category,
      amount: Math.round(parsedAmount * 100) / 100,
      frequency,
      customIntervalDays:
        frequency === 'custom' ? Math.max(1, parseInt(customIntervalDays, 10) || 14) : undefined,
      dueDay: dueDayNum,
      isLastWorkingDay: category === 'salary' && frequency === 'monthly' ? isLastWorkingDay : false,
      workingDaysRule: itemWorkingRule,
      manualDueOverrideByPeriod: Object.keys(overrides).length > 0 ? overrides : undefined,
      anchorDate:
        editingItem?.anchorDate ||
        (frequency === 'quarterly' || frequency === 'yearly' || frequency === 'custom'
          ? todayIST
          : undefined),
      autoReminderDays: Math.min(14, Math.max(1, parseInt(autoReminderDays, 10) || 3)),
      billingEntity: billingEntity.trim() || undefined,
      status: editingItem?.status || 'active',
      skippedPeriods: editingItem?.skippedPeriods,
      lastPaidDate: editingItem?.lastPaidDate,
      notes: notes.trim() || undefined,
    };

    if (editingItem) {
      onUpdateRecurring(editingItem.id, payload);
    } else {
      onAddRecurring(payload);
    }
    setIsModalOpen(false);
  };

  const lwdPreview = getLastWorkingDayOfMonth(
    curYear,
    curMonth - 1,
    itemWorkingRule,
    manualOverrideDate || undefined
  );

  const statusText = (occ: ReturnType<typeof getRecurringOccurrenceStatus>, isIncome: boolean) => {
    switch (occ.status) {
      case 'paid':
        return <span className="text-[#159A72] font-medium">{isIncome ? 'Credited' : 'Paid'}</span>;
      case 'partially_paid':
        return <span className="text-[#D99A32] font-medium">Partially paid</span>;
      case 'overdue':
        return <span className="text-[#DC5555] font-medium">Overdue {occ.daysDiff}d</span>;
      case 'due_today':
        return <span className="text-[#D99A32] font-medium">Due today</span>;
      case 'due_soon':
        return <span className="text-[#D99A32] font-medium">Due in {occ.daysDiff}d</span>;
      case 'skipped':
        return <span className="text-[#667085] dark:text-slate-400">Skipped</span>;
      default:
        return <span className="text-[#667085] dark:text-slate-400">In {occ.daysDiff}d</span>;
    }
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#172033] dark:text-white">
            Salary & Recurring Bills
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
            Track expected vs actual bill amounts and earned salary periods
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal('income')}
            className="h-10 px-3.5 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs sm:text-sm font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Salary</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('expense')}
            className="ft-btn ft-btn-primary h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Bill</span>
          </button>
        </div>
      </div>

      {/* Salary Reporting Summary Card */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
              Salary Tracking ({currentMonthKey})
            </h3>
            <p className="text-xs text-[#667085] dark:text-slate-400">
              {salaryViewMode === 'income_period'
                ? 'Grouped by the month salary was earned'
                : 'Grouped by actual bank receipt date'}
            </p>
          </div>
          <div className="flex items-center p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setSalaryViewMode('income_period')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                salaryViewMode === 'income_period'
                  ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              Earned Period
            </button>
            <button
              type="button"
              onClick={() => setSalaryViewMode('cash_flow')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                salaryViewMode === 'cash_flow'
                  ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              Receipt Date
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-2 border-t border-[#E7EBF0] dark:border-slate-800">
          <div>
            <div className="text-xs text-[#667085] dark:text-slate-400">Expected Salary</div>
            <div className="text-base font-semibold font-mono-numbers text-[#172033] dark:text-white mt-0.5">
              {fmt(salaryReport.expectedSalary)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#667085] dark:text-slate-400">Received</div>
            <div className="text-base font-semibold font-mono-numbers text-[#159A72] mt-0.5">
              {fmt(salaryReport.receivedSalary)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#667085] dark:text-slate-400">Pending</div>
            <div className="text-base font-semibold font-mono-numbers text-[#D99A32] mt-0.5">
              {fmt(salaryReport.pendingSalary)}
            </div>
          </div>
        </div>
      </SurfaceCard>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800/80 rounded-xl overflow-x-auto no-scrollbar">
        {[
          { key: 'all', label: `All (${recurring.length})` },
          { key: 'salary', label: 'Salary & Income' },
          { key: 'bills', label: 'Bills & Expenses' },
          { key: 'pending', label: 'Pending' },
          { key: 'paid', label: 'Paid / Credited' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key as typeof filter)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === t.key
                ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                : 'text-[#667085] dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Schedules List */}
      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="No recurring schedules"
          description="Set up salary credits and recurring bills with expected amounts, partial payments, and due-date tracking."
          actionLabel="Add First Schedule"
          onAction={() => openCreateModal('expense')}
        />
      ) : (
        <div className="space-y-3">
          {filteredItems.map(({ item, occ }) => {
            const isIncome = item.type === 'income';
            const isDone = occ.status === 'paid' || occ.status === 'skipped';

            return (
              <SurfaceCard key={item.id} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-base font-semibold text-[#172033] dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[#667085] dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="capitalize">{item.frequency}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Due {formatFriendlyDate(occ.dueDateStr, todayIST)} ({occ.dueDateStr})
                      </span>
                      <span aria-hidden="true">·</span>
                      {statusText(occ, isIncome)}
                      {item.billingEntity && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.billingEntity}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-base font-semibold font-mono-numbers text-[#172033] dark:text-white">
                      {fmt(occ.expectedAmount)}
                    </div>
                    {occ.paidAmount > 0 && (
                      <div className="text-xs font-mono-numbers text-[#667085] dark:text-slate-400">
                        Actual: {fmt(occ.paidAmount)}
                        {occ.variance !== 0 &&
                          ` (${occ.variance > 0 ? '+' : ''}${fmt(occ.variance)})`}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#E7EBF0] dark:border-slate-800">
                  <div className="text-xs text-[#667085] dark:text-slate-400">
                    Period {occ.periodKey}
                    {occ.paymentCount > 0 && ` · ${occ.paymentCount} payment(s)`}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isDone && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setPayingTarget({
                              item,
                              periodKey: occ.periodKey,
                              expectedAmount: occ.expectedAmount,
                              remainingAmount: occ.remainingAmount,
                            });
                            setActualAmountInput(String(occ.remainingAmount || occ.expectedAmount));
                            setActualDateInput(todayIST);
                            setSalaryPeriodInput(occ.periodKey.slice(0, 7));
                          }}
                          className="ft-btn ft-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isIncome ? 'Record Credit' : 'Record Payment'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateRecurring(item.id, {
                              skippedPeriods: [...(item.skippedPeriods || []), occ.periodKey],
                            })
                          }
                          className="h-9 px-2.5 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-xs font-medium text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 inline-flex items-center gap-1"
                          title="Skip this occurrence"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Skip</span>
                        </button>
                      </>
                    )}

                    {occ.status === 'skipped' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRecurring(item.id, {
                            skippedPeriods: (item.skippedPeriods || []).filter(
                              (p) => p !== occ.periodKey
                            ),
                          })
                        }
                        className="h-9 px-3 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-xs font-medium text-[#3B82F6]"
                      >
                        Unskip
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="w-9 h-9 rounded-lg text-[#667085] hover:text-[#3B82F6] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
                      aria-label={`Edit ${item.title}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(item)}
                      className="w-9 h-9 rounded-lg text-[#667085] hover:text-[#DC5555] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {/* Record Actual Payment / Salary Credit Modal */}
      <ModalSheet
        isOpen={!!payingTarget}
        onClose={() => setPayingTarget(null)}
        title={payingTarget?.item.type === 'income' ? 'Record Salary Credit' : 'Record Bill Payment'}
        subtitle={
          payingTarget
            ? `Expected ${fmt(payingTarget.expectedAmount)} · Period ${payingTarget.periodKey}`
            : undefined
        }
        maxWidthClass="max-w-sm"
      >
        {payingTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = parseFloat(actualAmountInput);
              if (!Number.isFinite(amt) || amt <= 0) return;
              onMarkPaid(
                payingTarget.item,
                Math.round(amt * 100) / 100,
                actualDateInput,
                payingTarget.item.category === 'salary' ? salaryPeriodInput : undefined
              );
              setPayingTarget(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Actual Amount Paid / Received ({currency})
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={actualAmountInput}
                onChange={(e) => setActualAmountInput(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-base font-mono-numbers font-semibold text-[#172033] dark:text-white"
                required
              />
              <p className="text-[11px] text-[#667085] dark:text-slate-400 mt-1">
                Schedule expected amount stays {fmt(payingTarget.expectedAmount)}; partial payments keep remaining due visible.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Actual Date
              </label>
              <input
                type="date"
                value={actualDateInput}
                onChange={(e) => setActualDateInput(e.target.value)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                required
              />
            </div>

            {payingTarget.item.category === 'salary' && (
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Earned Salary Period
                </label>
                <input
                  type="month"
                  value={salaryPeriodInput}
                  onChange={(e) => setSalaryPeriodInput(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                />
              </div>
            )}

            <button
              type="submit"
              className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold"
            >
              Confirm
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Add / Edit Schedule Modal */}
      <ModalSheet
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Schedule' : 'New Recurring Schedule'}
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 text-[#DC5555] border border-red-200 dark:border-red-500/30 text-xs">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setType('income');
                setCategory('salary');
                setIsLastWorkingDay(true);
              }}
              className={`py-2 rounded-lg text-xs font-semibold ${
                type === 'income'
                  ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              Salary / Income
            </button>
            <button
              type="button"
              onClick={() => {
                setType('expense');
                setCategory('utility');
                setIsLastWorkingDay(false);
              }}
              className={`py-2 rounded-lg text-xs font-semibold ${
                type === 'expense'
                  ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              Recurring Bill
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'income' ? 'e.g. Monthly Salary' : 'e.g. House Rent, Electricity'}
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const val = e.target.value as RecurringCategory;
                  setCategory(val);
                  if (val === 'salary') setIsLastWorkingDay(true);
                }}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              >
                {type === 'income' ? (
                  <>
                    <option value="salary">Salary</option>
                    <option value="freelance">Freelance / Retainer</option>
                    <option value="dividend">Recurring Dividend</option>
                    <option value="other">Other Income</option>
                  </>
                ) : (
                  <>
                    <option value="utility">Utility Bill</option>
                    <option value="rent">Rent / Lease</option>
                    <option value="subscription">Subscription</option>
                    <option value="loan_emi">Loan / EMI</option>
                    <option value="insurance">Insurance</option>
                    <option value="other">Other Bill</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Expected Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as Frequency)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom (Days)</option>
              </select>
            </div>

            {frequency === 'custom' ? (
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Interval (Days)
                </label>
                <input
                  type="number"
                  min="1"
                  value={customIntervalDays}
                  onChange={(e) => setCustomIntervalDays(e.target.value)}
                  className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                />
              </div>
            ) : !isLastWorkingDay ? (
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  {frequency === 'weekly' ? 'Weekday (1=Mon..7=Sun)' : 'Due Day (1–31)'}
                </label>
                <input
                  type="number"
                  min="1"
                  max={frequency === 'weekly' ? 7 : 31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Working Days Rule
                </label>
                <select
                  value={itemWorkingRule}
                  onChange={(e) => setItemWorkingRule(e.target.value as WorkingDaysRule)}
                  className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
                >
                  <option value="mon_sat">Mon–Sat (Sun off)</option>
                  <option value="mon_fri">Mon–Fri (Sat–Sun off)</option>
                </select>
              </div>
            )}
          </div>

          {category === 'salary' && frequency === 'monthly' && (
            <div className="p-3.5 rounded-xl bg-[#F6F8FB] dark:bg-slate-800/70 border border-[#E7EBF0] dark:border-slate-700 space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer text-xs sm:text-sm font-medium text-[#172033] dark:text-slate-200">
                <span>Expect on Last Working Day</span>
                <input
                  type="checkbox"
                  checked={isLastWorkingDay}
                  onChange={(e) => setIsLastWorkingDay(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
              </label>
              {isLastWorkingDay && (
                <p className="text-xs text-[#667085] dark:text-slate-400">
                  This month's expected date: <strong className="font-mono-numbers">{lwdPreview.dateStr}</strong> ({lwdPreview.dayName})
                </p>
              )}
              <div>
                <label className="block text-[11px] font-medium text-[#667085] dark:text-slate-400 mb-1">
                  Manual Date Override for {currentMonthKey} (Optional, e.g. holiday adjustment)
                </label>
                <input
                  type="date"
                  value={manualOverrideDate}
                  onChange={(e) => setManualOverrideDate(e.target.value)}
                  className="w-full h-10 px-3 bg-white dark:bg-slate-900 border border-[#E7EBF0] dark:border-slate-700 rounded-lg text-xs font-mono-numbers text-[#172033] dark:text-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Reminder Days Before
              </label>
              <input
                type="number"
                min="1"
                max="14"
                value={autoReminderDays}
                onChange={(e) => setAutoReminderDays(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Entity / Employer (Optional)
              </label>
              <input
                type="text"
                value={billingEntity}
                onChange={(e) => setBillingEntity(e.target.value)}
                placeholder="e.g. BESCOM, Employer"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold"
          >
            {editingItem ? 'Save Changes' : 'Create Schedule'}
          </button>
        </form>
      </ModalSheet>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        title="Delete Recurring Schedule"
        message={
          confirmDelete
            ? `Delete recurring schedule "${confirmDelete.title}"? Past transactions remain intact.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDelete) onDeleteRecurring(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
