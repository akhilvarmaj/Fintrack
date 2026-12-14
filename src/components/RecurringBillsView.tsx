import React, { useState, useMemo } from 'react';
import {
  Plus,
  CheckCircle2,
  Pencil,
  Trash2,
  CalendarClock,
  SkipForward,
  Info,
  Calendar,
  Home,
  Zap,
  Briefcase,
  CreditCard,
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
  getMonthLabel,
  WorkingDaysRule,
} from '../utils/dates';
import {
  getRecurringOccurrenceStatus,
  calculateSalaryReport,
} from '../utils/financeEngine';
import { Button, ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';
import {
  CompositionBar,
  NumericStepper,
  RadialDial,
  SegmentedTabs,
  TactileSlider,
  TactileSwitch,
} from './ui/InteractiveControls';
import { StaggerItem, StaggerList } from './ui/MotionPrimitives';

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

function getScheduleIcon(category: RecurringCategory, type: RecurringType) {
  if (type === 'income' || category === 'salary') return <Briefcase className="w-4.5 h-4.5" />;
  if (category === 'rent') return <Home className="w-4.5 h-4.5" />;
  if (category === 'utility') return <Zap className="w-4.5 h-4.5" />;
  if (category === 'loan_emi' || category === 'insurance') return <CreditCard className="w-4.5 h-4.5" />;
  return <CalendarClock className="w-4.5 h-4.5" />;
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
  const [salaryViewMode, setSalaryViewMode] = useState<'income_period' | 'cash_flow'>('income_period');
  const [salaryTab, setSalaryTab] = useState<'details' | 'history'>('details');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<RecurringItem | null>(null);

  const [payingTarget, setPayingTarget] = useState<{
    item: RecurringItem;
    periodKey: string;
    expectedAmount: number;
    remainingAmount: number;
  } | null>(null);
  const [actualAmountInput, setActualAmountInput] = useState('');
  const [actualDateInput, setActualDateInput] = useState(todayIST);
  const [salaryPeriodInput, setSalaryPeriodInput] = useState(currentMonthKey);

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

  const salaryHistoryTxs = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'income' && t.category === 'salary')
        .slice(0, 6),
    [transactions]
  );

  const enrichedItems = useMemo(() => {
    return recurring.map((item) => ({
      item,
      occ: getRecurringOccurrenceStatus(item, transactions, todayIST, workingDaysRule),
    }));
  }, [recurring, transactions, todayIST, workingDaysRule]);

  const settledStats = useMemo(() => {
    const bills = enrichedItems.filter(({ item }) => item.type !== 'income');
    const paidBills = bills.filter(({ occ }) => occ.status === 'paid' || occ.status === 'skipped');
    const pendingCount = Math.max(0, bills.length - paidBills.length);
    const billTotal = bills.reduce((s, { occ }) => s + occ.expectedAmount, 0);
    const billPaid = bills.reduce((s, { occ }) => s + Math.min(occ.paidAmount, occ.expectedAmount), 0);
    const pct = billTotal > 0 ? Math.round((billPaid / billTotal) * 100) : bills.length > 0 ? Math.round((paidBills.length / bills.length) * 100) : 100;
    return { totalCount: bills.length, paidCount: paidBills.length, pendingCount, billTotal, billPaid, pct };
  }, [enrichedItems]);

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

  const primarySalaryItem = enrichedItems.find(({ item }) => item.category === 'salary');

  const statusText = (occ: ReturnType<typeof getRecurringOccurrenceStatus>, isIncome: boolean) => {
    switch (occ.status) {
      case 'paid':
        return <span className="text-[#16A34A] dark:text-[#4ADE80] font-semibold">{isIncome ? 'Credited' : 'Paid'}</span>;
      case 'partially_paid':
        return <span className="text-[#D97706] dark:text-[#FBBF24] font-semibold">Partially paid</span>;
      case 'overdue':
        return <span className="text-[#DC2626] dark:text-[#FB7185] font-semibold">Overdue {occ.daysDiff}d</span>;
      case 'due_today':
        return <span className="text-[#D97706] dark:text-[#FBBF24] font-semibold">Due today</span>;
      case 'due_soon':
        return <span className="text-[#D97706] dark:text-[#FBBF24] font-semibold">Due in {occ.daysDiff}d</span>;
      case 'skipped':
        return <span className="text-[#6B7280] dark:text-[#94A3B8]">Skipped</span>;
      default:
        return <span className="text-[#6B7280] dark:text-[#94A3B8]">In {occ.daysDiff}d</span>;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-[#F8FAFC]">
            Recurring
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#94A3B8] mt-0.5">
            Salary Last Working Day, bills, and monthly settlement tracker
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="md" onClick={() => openCreateModal('income')}>
            <Plus className="w-4 h-4 text-[#0B1F3B] dark:text-[#C9A24E]" />
            <span>Add Salary</span>
          </Button>
          <Button variant="primary" size="md" onClick={() => openCreateModal('expense')}>
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Bill</span>
          </Button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="overflow-x-auto no-scrollbar">
        <SegmentedTabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Active', badge: recurring.length },
            { value: 'salary', label: 'Salary' },
            { value: 'bills', label: 'Bills' },
            { value: 'pending', label: 'Pending' },
            { value: 'paid', label: 'Paid' },
          ]}
        />
      </div>

      {/* Schedules List (Screen 3 Clean Card Rows) */}
      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="w-5 h-5" />}
          title="No recurring schedules"
          description="Set up salary credits and recurring bills with expected amounts and due-date tracking."
          actionLabel="Add First Schedule"
          onAction={() => openCreateModal('expense')}
        />
      ) : (
        <StaggerList className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filteredItems.map(({ item, occ }, idx) => {
            const isIncome = item.type === 'income';
            const isDone = occ.status === 'paid' || occ.status === 'skipped';

            return (
              <StaggerItem key={item.id} index={idx}>
                <SurfaceCard className="p-4 flex flex-col justify-between gap-3 h-full">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isIncome
                            ? 'bg-[#C9A24E]/22 text-[#0B1F3B] dark:text-[#C9A24E]'
                            : 'ft-well text-[#0B1F3B] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {getScheduleIcon(item.category, item.type)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="capitalize">{item.frequency}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-numbers font-semibold text-[#111827] dark:text-[#F8FAFC]">
                            Expected: {fmt(occ.expectedAmount)}
                          </span>
                          <span aria-hidden="true">·</span>
                          {statusText(occ, isIncome)}
                        </div>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-xl bg-[#F4F6F9] dark:bg-[#0D1626] border border-[#0B1F3B]/10 dark:border-white/10 text-[11px] font-semibold text-[#4B5563] dark:text-[#CBD5E1] whitespace-nowrap shrink-0">
                      Next: {formatFriendlyDate(occ.dueDateStr, todayIST)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#0B1F3B]/8 dark:border-white/8">
                    <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] font-mono-numbers">
                      {occ.paidAmount > 0 ? `Actual: ${fmt(occ.paidAmount)}` : occ.periodKey}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isDone && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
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
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isIncome ? 'Record Credit' : 'Pay'}</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              onUpdateRecurring(item.id, {
                                skippedPeriods: [...(item.skippedPeriods || []), occ.periodKey],
                              })
                            }
                            title="Skip this occurrence"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </Button>
                        </>
                      )}

                      {occ.status === 'skipped' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            onUpdateRecurring(item.id, {
                              skippedPeriods: (item.skippedPeriods || []).filter(
                                (p) => p !== occ.periodKey
                              ),
                            })
                          }
                        >
                          Unskip
                        </Button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="ft-btn min-w-[36px] min-h-[36px] rounded-xl text-[#6B7280] dark:text-[#94A3B8] hover:text-[#0B1F3B] dark:hover:text-[#C9A24E] hover:bg-[#EDF1F7] dark:hover:bg-[#16233B] flex items-center justify-center"
                        aria-label={`Edit ${item.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(item)}
                        className="ft-btn min-w-[36px] min-h-[36px] rounded-xl text-[#6B7280] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#FB7185] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/15 flex items-center justify-center"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </SurfaceCard>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}

      {/* This Month Summary Card + Salary LWD Cockpit */}
      <SurfaceCard className="p-5 sm:p-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#111827] dark:text-[#F8FAFC]">
                  This Month ({getMonthLabel(currentMonthKey, true).split(' ')[0]})
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  {settledStats.pct}% Paid · {settledStats.pendingCount} Pending
                </p>
              </div>
              <div className="flex items-center gap-6">
                <div>
                  <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">Expected</div>
                  <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                    {fmt(settledStats.billTotal)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">Actual (Paid)</div>
                  <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#0B1F3B] dark:text-[#C9A24E]">
                    {fmt(settledStats.billPaid)}
                  </div>
                </div>
              </div>
            </div>

            <CompositionBar
              heightClass="h-2.5"
              segments={[
                { label: 'Paid', value: settledStats.billPaid, color: '#C9A24E' },
                {
                  label: 'Remaining',
                  value: Math.max(0, settledStats.billTotal - settledStats.billPaid),
                  color: '#E5E7EB',
                },
              ]}
            />

            <div className="pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SegmentedTabs
                  size="sm"
                  value={salaryTab}
                  onChange={setSalaryTab}
                  options={[
                    { value: 'details', label: 'Salary Details' },
                    { value: 'history', label: 'History', badge: salaryHistoryTxs.length },
                  ]}
                />

                <SegmentedTabs
                  size="sm"
                  value={salaryViewMode}
                  onChange={setSalaryViewMode}
                  options={[
                    { value: 'income_period', label: 'Earned Period' },
                    { value: 'cash_flow', label: 'Receipt Date' },
                  ]}
                />
              </div>

              {salaryTab === 'details' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="ft-well rounded-xl p-3">
                      <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#C9A24E]" />
                        <span>Expected LWD ({currentMonthKey})</span>
                      </div>
                      <div className="text-sm font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-1">
                        {formatFriendlyDate(lwdPreview.dateStr)}
                      </div>
                    </div>

                    <div className="ft-well rounded-xl p-3">
                      <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">
                        Salary Expected
                      </div>
                      <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-1">
                        {fmt(salaryReport.expectedSalary)}
                      </div>
                    </div>

                    <div className="ft-well rounded-xl p-3">
                      <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">
                        Received / Pending
                      </div>
                      <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80] mt-1">
                        {fmt(salaryReport.receivedSalary)}
                        {salaryReport.pendingSalary > 0 && (
                          <span className="text-xs text-[#D97706] dark:text-[#FBBF24] ml-1.5">
                            ({fmt(salaryReport.pendingSalary)} due)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl px-3.5 py-2.5 ft-well flex items-center justify-between gap-2.5 text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                    <span className="flex items-center gap-2">
                      <Info className="w-4 h-4 shrink-0 text-[#C9A24E]" />
                      <span>Salary tracks by earned period while cash updates on credit date.</span>
                    </span>
                    {primarySalaryItem && primarySalaryItem.occ.status !== 'paid' && (
                      <Button
                        variant="gold"
                        size="sm"
                        onClick={() => {
                          setPayingTarget({
                            item: primarySalaryItem.item,
                            periodKey: primarySalaryItem.occ.periodKey,
                            expectedAmount: primarySalaryItem.occ.expectedAmount,
                            remainingAmount: primarySalaryItem.occ.remainingAmount,
                          });
                          setActualAmountInput(
                            String(primarySalaryItem.occ.remainingAmount || primarySalaryItem.occ.expectedAmount)
                          );
                          setActualDateInput(todayIST);
                          setSalaryPeriodInput(primarySalaryItem.occ.periodKey.slice(0, 7));
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Credit Salary</span>
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {salaryHistoryTxs.length === 0 ? (
                    <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] py-4">
                      No salary credits logged yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#0B1F3B]/8 dark:divide-white/8 ft-well rounded-xl overflow-hidden">
                      {salaryHistoryTxs.map((tx) => (
                        <div key={tx.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-semibold text-[#111827] dark:text-[#F8FAFC]">{tx.title}</div>
                            <div className="text-[#6B7280] dark:text-[#94A3B8]">
                              Credited {formatFriendlyDate(tx.date, todayIST)}
                              {tx.salaryPeriod ? ` · Period ${tx.salaryPeriod}` : ''}
                            </div>
                          </div>
                          <span className="font-mono-numbers font-bold text-[#16A34A] dark:text-[#4ADE80]">
                            +{fmt(tx.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="xl:col-span-4 flex items-center justify-center">
            <RadialDial
              value={settledStats.pct}
              min={0}
              max={100}
              size={136}
              strokeWidth={10}
              label="Bills Paid"
              displayValue={`${settledStats.paidCount}/${settledStats.totalCount}`}
              sublabel={`${settledStats.pct}% settled`}
              accentColor="#C9A24E"
            />
          </div>
        </div>
      </SurfaceCard>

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
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
                Actual Amount Paid / Received ({currency})
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={actualAmountInput}
                onChange={(e) => setActualAmountInput(e.target.value)}
                className="ft-input w-full h-11 px-3 rounded-xl text-base font-mono-numbers font-bold"
                required
              />
              {payingTarget.expectedAmount > 0 && (
                <TactileSlider
                  label="Quick Amount Fine-Tuner"
                  value={Math.max(0, parseFloat(actualAmountInput || '0') || 0)}
                  min={0}
                  max={Math.round(payingTarget.expectedAmount * 1.5)}
                  step={Math.max(50, Math.round(payingTarget.expectedAmount / 40))}
                  onChange={(v) => setActualAmountInput(v > 0 ? String(v) : '')}
                  formatValue={(v) => fmt(v)}
                  presets={[
                    { label: '50%', value: Math.round(payingTarget.expectedAmount * 0.5) },
                    { label: 'Expected', value: payingTarget.expectedAmount },
                    { label: '+10%', value: Math.round(payingTarget.expectedAmount * 1.1) },
                  ]}
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Actual Date
              </label>
              <input
                type="date"
                value={actualDateInput}
                onChange={(e) => setActualDateInput(e.target.value)}
                className="ft-input w-full h-11 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>

            {payingTarget.item.category === 'salary' && (
              <div>
                <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                  Earned Salary Period
                </label>
                <input
                  type="month"
                  value={salaryPeriodInput}
                  onChange={(e) => setSalaryPeriodInput(e.target.value)}
                  className="ft-input w-full h-11 px-3 rounded-xl text-sm font-mono-numbers"
                />
              </div>
            )}

            <Button type="submit" variant="primary" size="md" className="w-full">
              Save
            </Button>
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
            <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#FB7185] border border-[#DC2626]/40 text-xs font-semibold">
              {formError}
            </div>
          )}

          <SegmentedTabs
            fullWidth
            value={type}
            onChange={(next) => {
              setType(next);
              if (next === 'income') {
                setCategory('salary');
                setIsLastWorkingDay(true);
              } else {
                setCategory('utility');
                setIsLastWorkingDay(false);
              }
            }}
            options={[
              { value: 'income', label: 'Salary / Income' },
              { value: 'expense', label: 'Recurring Bill' },
            ]}
          />

          <div>
            <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'income' ? 'e.g. Monthly Salary' : 'e.g. House Rent, Electricity'}
              className="ft-input w-full h-11 px-3 rounded-xl text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const val = e.target.value as RecurringCategory;
                  setCategory(val);
                  if (val === 'salary') setIsLastWorkingDay(true);
                }}
                className="ft-input w-full h-11 px-3 rounded-xl text-sm"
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
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Expected Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="ft-input w-full h-11 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as Frequency)}
                className="ft-input w-full h-11 px-3 rounded-xl text-sm"
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom (Days)</option>
              </select>
            </div>

            {frequency === 'custom' ? (
              <NumericStepper
                label="Interval (Days)"
                value={Math.max(1, parseInt(customIntervalDays, 10) || 14)}
                min={1}
                max={365}
                suffix="d"
                onChange={(v) => setCustomIntervalDays(String(v))}
              />
            ) : !isLastWorkingDay ? (
              <NumericStepper
                label={frequency === 'weekly' ? 'Weekday (1=Mon..7=Sun)' : 'Due Day (1–31)'}
                value={Math.min(frequency === 'weekly' ? 7 : 31, Math.max(1, parseInt(dueDay, 10) || 1))}
                min={1}
                max={frequency === 'weekly' ? 7 : 31}
                onChange={(v) => setDueDay(String(v))}
              />
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                  Working Days Rule
                </label>
                <SegmentedTabs
                  fullWidth
                  size="sm"
                  value={itemWorkingRule}
                  onChange={setItemWorkingRule}
                  options={[
                    { value: 'mon_sat', label: 'Mon–Sat' },
                    { value: 'mon_fri', label: 'Mon–Fri' },
                  ]}
                />
              </div>
            )}
          </div>

          {category === 'salary' && frequency === 'monthly' && (
            <div className="p-3.5 rounded-xl ft-well space-y-3">
              <TactileSwitch
                checked={isLastWorkingDay}
                onChange={setIsLastWorkingDay}
                label="Expect on Last Working Day"
              />
              {isLastWorkingDay && (
                <p className="text-xs font-semibold text-[#0B1F3B] dark:text-[#C9A24E]">
                  Expected date: <strong className="font-mono-numbers">{lwdPreview.dateStr}</strong> ({lwdPreview.dayName})
                </p>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1">
                  Manual Date Override for {currentMonthKey} (Optional)
                </label>
                <input
                  type="date"
                  value={manualOverrideDate}
                  onChange={(e) => setManualOverrideDate(e.target.value)}
                  className="ft-input w-full h-10 px-3 rounded-xl text-xs font-mono-numbers"
                />
              </div>
            </div>
          )}

          <TactileSlider
            label="Auto Reminder Lead Time"
            value={Math.min(14, Math.max(1, parseInt(autoReminderDays, 10) || 3))}
            min={1}
            max={14}
            step={1}
            onChange={(v) => setAutoReminderDays(String(v))}
            formatValue={(v) => `${v} day${v > 1 ? 's' : ''} before`}
            presets={[
              { label: '1d', value: 1 },
              { label: '3d', value: 3 },
              { label: '7d', value: 7 },
            ]}
          />

          <div>
            <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Entity / Employer (Optional)
            </label>
            <input
              type="text"
              value={billingEntity}
              onChange={(e) => setBillingEntity(e.target.value)}
              placeholder="e.g. BESCOM, Employer"
              className="ft-input w-full h-11 px-3 rounded-xl text-sm"
            />
          </div>

          <Button type="submit" variant="primary" size="md" className="w-full">
            {editingItem ? 'Save' : 'Create Schedule'}
          </Button>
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
