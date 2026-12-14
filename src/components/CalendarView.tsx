import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowDownRight,
  ArrowUpRight,
  ArrowLeftRight,
  Calendar as CalendarIcon,
  Trash2,
  Pencil,
  CalendarClock,
  HandCoins,
} from 'lucide-react';
import { Transaction, RecurringItem, LoanRecord, CurrencyCode } from '../types/finance';
import { formatCurrency, CATEGORY_LABELS } from '../utils/formatters';
import {
  getTodayIST,
  getCurrentMonthKeyIST,
  addMonthsToMonthKey,
  getMonthLabel,
  getDaysInMonth,
  clampDayToMonth,
  formatDateOnly,
  formatFriendlyDate,
  getLastWorkingDayOfMonth,
  normalizeToISTDateOnly,
  WorkingDaysRule,
} from '../utils/dates';
import {
  calculateHistoricalBalances,
  classifyTransaction,
  getLoanExpectedInterestForMonth,
} from '../utils/financeEngine';
import { Button, ConfirmDialog, SurfaceCard } from './ui/Primitives';
import { CompositionBar } from './ui/InteractiveControls';

interface CalendarViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  openingBalance?: number;
  openingBalances?: Record<string, number>;
  workingDaysRule: WorkingDaysRule;
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onOpenQuickAddWithDate: (date: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  transactions,
  recurring,
  loans,
  openingBalance = 0,
  openingBalances,
  workingDaysRule,
  currency,
  notation,
  isPrivacyMode,
  onOpenQuickAddWithDate,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const todayIST = getTodayIST();
  const currentMonthKey = getCurrentMonthKeyIST();

  const [viewedMonthKey, setViewedMonthKey] = useState<string>(currentMonthKey);
  const [selectedDate, setSelectedDate] = useState<string>(todayIST);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<Transaction | null>(null);

  const [year, month] = viewedMonthKey.split('-').map(Number);
  const daysInMonth = getDaysInMonth(year, month);
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  const historical = useMemo(
    () =>
      calculateHistoricalBalances(
        transactions,
        openingBalance,
        year,
        month,
        openingBalances
      ),
    [transactions, openingBalance, year, month, openingBalances]
  );

  const dailyBalanceMap = useMemo(() => {
    const m = new Map<string, number>();
    historical.dailyBalances.forEach((pt) => m.set(pt.date, pt.closingBalance));
    return m;
  }, [historical]);

  const dateMap = useMemo(() => {
    const map: Record<
      string,
      {
        inflow: number;
        outflow: number;
        transactions: Transaction[];
        scheduledBills: RecurringItem[];
        scheduledLoanInterest: Array<{ loan: LoanRecord; expectedInterest: number }>;
      }
    > = {};

    const ensureBucket = (dateKey: string) => {
      if (!map[dateKey]) {
        map[dateKey] = {
          inflow: 0,
          outflow: 0,
          transactions: [],
          scheduledBills: [],
          scheduledLoanInterest: [],
        };
      }
      return map[dateKey];
    };

    transactions.forEach((tx) => {
      const txDate = normalizeToISTDateOnly(tx.date);
      if (!txDate || !txDate.startsWith(viewedMonthKey)) return;
      const bucket = ensureBucket(txDate);
      const cls = classifyTransaction(tx);
      if (cls.isCashInflow) bucket.inflow += tx.amount;
      if (cls.isCashOutflow) bucket.outflow += tx.amount;
      bucket.transactions.push(tx);
    });

    recurring.forEach((item) => {
      if (item.status !== 'active') return;
      if (item.skippedPeriods?.includes(viewedMonthKey)) return;

      let dateKey: string;
      const manualOverride = item.manualDueOverrideByPeriod?.[viewedMonthKey];
      if (manualOverride && manualOverride.startsWith(viewedMonthKey)) {
        dateKey = manualOverride;
      } else if (item.isLastWorkingDay && item.frequency === 'monthly') {
        dateKey = getLastWorkingDayOfMonth(
          year,
          month - 1,
          item.workingDaysRule || workingDaysRule
        ).dateStr;
      } else {
        const clamped = clampDayToMonth(year, month, item.dueDay || 1);
        dateKey = formatDateOnly(year, month, clamped);
      }

      ensureBucket(dateKey).scheduledBills.push(item);
    });

    loans.forEach((loan) => {
      if (loan.status !== 'active' || loan.recurring === false || loan.remainingPrincipal <= 0) return;
      if (loan.firstInterestDueDate && loan.firstInterestDueDate.slice(0, 7) > viewedMonthKey) {
        return;
      }

      let dateKey: string;
      if (loan.firstInterestDueDate && loan.firstInterestDueDate.slice(0, 7) === viewedMonthKey) {
        dateKey = loan.firstInterestDueDate;
      } else {
        const clamped = clampDayToMonth(year, month, loan.monthlyInterestDueDay || 1);
        dateKey = formatDateOnly(year, month, clamped);
      }

      const expectedInterest = getLoanExpectedInterestForMonth(loan, viewedMonthKey);
      ensureBucket(dateKey).scheduledLoanInterest.push({ loan, expectedInterest });
    });

    return map;
  }, [transactions, recurring, loans, viewedMonthKey, year, month, workingDaysRule]);

  const handlePrevMonth = () => {
    const prevKey = addMonthsToMonthKey(viewedMonthKey, -1);
    setViewedMonthKey(prevKey);
    setSelectedDate(`${prevKey}-01`);
  };

  const handleNextMonth = () => {
    const nextKey = addMonthsToMonthKey(viewedMonthKey, 1);
    setViewedMonthKey(nextKey);
    setSelectedDate(`${nextKey}-01`);
  };

  const handleGoToday = () => {
    setViewedMonthKey(currentMonthKey);
    setSelectedDate(todayIST);
  };

  const selectedDayData = dateMap[selectedDate] || {
    inflow: 0,
    outflow: 0,
    transactions: [],
    scheduledBills: [],
    scheduledLoanInterest: [],
  };

  const selectedNet = selectedDayData.inflow - selectedDayData.outflow;
  const selectedDayClosingBalance = dailyBalanceMap.get(selectedDate);

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

  return (
    <div className="space-y-6">
      {/* Header, Month Switcher & Month Cashflow Summary */}
      <SurfaceCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
              Financial Calendar · IST
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#111827] dark:text-[#F8FAFC] mt-0.5">
              {getMonthLabel(viewedMonthKey)}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl border border-[#0B1F3B]/14 dark:border-white/12 bg-[#EDF1F7] dark:bg-[#16233B] text-[#111827] dark:text-[#F8FAFC] hover:bg-[#0B1F3B] hover:text-white flex items-center justify-center"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.25]" />
            </button>
            <Button variant="gold" size="sm" onClick={handleGoToday}>
              Today
            </Button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl border border-[#0B1F3B]/14 dark:border-white/12 bg-[#EDF1F7] dark:bg-[#16233B] text-[#111827] dark:text-[#F8FAFC] hover:bg-[#0B1F3B] hover:text-white flex items-center justify-center"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.25]" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10 text-xs">
          <div>
            <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Month Opening</span>
            <span className="text-sm font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
              {fmt(historical.openingBalance)}
            </span>
          </div>
          <div>
            <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Cash Inflows</span>
            <span className="text-sm font-bold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80]">
              +{fmt(historical.monthInflows)}
            </span>
          </div>
          <div>
            <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Cash Outflows</span>
            <span className="text-sm font-bold font-mono-numbers text-[#DC2626] dark:text-[#FB7185]">
              -{fmt(historical.monthOutflows)}
            </span>
          </div>
          <div>
            <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Month Closing</span>
            <span
              className={`text-sm font-extrabold font-mono-numbers ${
                historical.closingBalance < 0
                  ? 'text-[#DC2626] dark:text-[#FB7185]'
                  : 'text-[#111827] dark:text-[#F8FAFC]'
              }`}
            >
              {fmt(historical.closingBalance)}
            </span>
          </div>
        </div>

        <CompositionBar
          heightClass="h-2"
          segments={[
            { label: 'Inflows', value: historical.monthInflows, color: '#0B1F3B' },
            { label: 'Outflows', value: historical.monthOutflows, color: '#C9A24E' },
          ]}
        />
      </SurfaceCard>

      {/* Calendar Grid + Daily Ledger Split on Large Screens */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <SurfaceCard className="xl:col-span-7 p-4 sm:p-5">
          <div className="grid grid-cols-7 gap-1 text-center mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <span
                key={d}
                className="text-xs font-bold text-[#6B7280] dark:text-[#94A3B8] py-1"
              >
                {d}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-14 sm:h-16" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateStr = formatDateOnly(year, month, dayNum);
              const data = dateMap[dateStr];
              const isSelected = selectedDate === dateStr;
              const isToday = todayIST === dateStr;

              const hasInflow = Boolean(data && data.inflow > 0);
              const hasOutflow = Boolean(data && data.outflow > 0);
              const hasBills = Boolean(data && data.scheduledBills.length > 0);
              const hasLoans = Boolean(data && data.scheduledLoanInterest.length > 0);
              const entryCount =
                (data?.transactions.length || 0) +
                (data?.scheduledBills.length || 0) +
                (data?.scheduledLoanInterest.length || 0);

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`ft-btn min-h-[56px] sm:min-h-[64px] p-1.5 sm:p-2 rounded-xl text-left flex flex-col justify-between border ${
                    isSelected
                      ? 'bg-[#0B1F3B] dark:bg-[#C9A24E] text-white dark:text-[#0B1F3B] border-[#0B1F3B] dark:border-[#C9A24E] shadow-[0_3px_10px_rgba(11,31,59,0.24)]'
                      : isToday
                      ? 'bg-[#C9A24E]/15 dark:bg-[#C9A24E]/20 border-[#C9A24E]'
                      : 'bg-[#EDF1F7] dark:bg-[#0D1626] border-[#0B1F3B]/10 dark:border-white/8 hover:border-[#0B1F3B]/35 dark:hover:border-[#C9A24E]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs sm:text-sm font-mono-numbers font-bold ${
                        isSelected
                          ? 'text-white dark:text-[#0B1F3B]'
                          : isToday
                          ? 'text-[#0B1F3B] dark:text-[#D4AF5A]'
                          : 'text-[#111827] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {entryCount > 0 && (
                      <span
                        className={`text-[11px] font-mono-numbers font-bold ${
                          isSelected ? 'text-white/80 dark:text-[#0B1F3B]/80' : 'text-[#6B7280] dark:text-[#94A3B8]'
                        }`}
                      >
                        {entryCount}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 w-full mt-1">
                    {hasInflow && <span className="h-1.5 flex-1 rounded-full bg-[#16A34A] dark:bg-[#4ADE80]" />}
                    {hasOutflow && <span className="h-1.5 flex-1 rounded-full bg-[#DC2626] dark:bg-[#FB7185]" />}
                    {hasBills && <span className="h-1.5 flex-1 rounded-full bg-[#C9A24E]" />}
                    {hasLoans && <span className="h-1.5 flex-1 rounded-full bg-[#0B1F3B] dark:bg-[#93C5FD]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 mt-4 pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10 text-xs font-medium text-[#4B5563] dark:text-[#CBD5E1]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1.5 rounded-full bg-[#16A34A] dark:bg-[#4ADE80]" /> Cash Inflow
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1.5 rounded-full bg-[#DC2626] dark:bg-[#FB7185]" /> Cash Outflow
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1.5 rounded-full bg-[#C9A24E]" /> Scheduled Bill/Salary
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1.5 rounded-full bg-[#0B1F3B] dark:bg-[#93C5FD]" /> Loan Interest Due
            </span>
          </div>
        </SurfaceCard>

        {/* Selected Date Detail Ledger */}
        <SurfaceCard className="xl:col-span-5 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] block">
                Daily Ledger
              </span>
              <h3 className="text-base sm:text-lg font-display font-bold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2 mt-0.5">
                <CalendarIcon className="w-4 h-4 text-[#C9A24E]" />
                <span>
                  {formatFriendlyDate(selectedDate)} ({selectedDate})
                </span>
              </h3>
              {selectedDayClosingBalance !== undefined && (
                <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-0.5">
                  Closing Cash Balance:{' '}
                  <span
                    className={`font-mono-numbers font-bold ${
                      selectedDayClosingBalance < 0
                        ? 'text-[#DC2626] dark:text-[#FB7185]'
                        : 'text-[#111827] dark:text-[#F8FAFC]'
                    }`}
                  >
                    {fmt(selectedDayClosingBalance)}
                  </span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Day Net Cash</div>
                <div
                  className={`text-sm font-mono-numbers font-extrabold ${
                    selectedNet > 0
                      ? 'text-[#16A34A] dark:text-[#4ADE80]'
                      : selectedNet < 0
                      ? 'text-[#DC2626] dark:text-[#FB7185]'
                      : 'text-[#4B5563] dark:text-[#CBD5E1]'
                  }`}
                >
                  {selectedNet >= 0 ? '+' : ''}
                  {fmt(selectedNet)}
                </div>
              </div>

              <Button
                variant="gold"
                size="sm"
                onClick={() => onOpenQuickAddWithDate(selectedDate)}
              >
                <Plus className="w-4 h-4 stroke-[2.25]" />
                <span>Add Entry</span>
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            {selectedDayData.transactions.length === 0 &&
            selectedDayData.scheduledBills.length === 0 &&
            selectedDayData.scheduledLoanInterest.length === 0 ? (
              <p className="text-sm text-[#6B7280] dark:text-[#94A3B8] text-center py-8">
                No transactions or scheduled commitments on this date.
              </p>
            ) : (
              <>
                {selectedDayData.transactions.map((tx) => {
                  const cls = classifyTransaction(tx);
                  return (
                    <div
                      key={tx.id}
                      className="p-3.5 rounded-xl ft-well flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            cls.isTransfer
                              ? 'bg-[#C9A24E]/20 text-[#0B1F3B] dark:text-[#D4AF5A]'
                              : cls.isCashInflow
                              ? 'bg-[#DCFCE7] text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]'
                              : 'bg-[#FEE2E2] text-[#DC2626] dark:bg-[#DC2626]/20 dark:text-[#FB7185]'
                          }`}
                        >
                          {cls.isTransfer ? (
                            <ArrowLeftRight className="w-4 h-4" />
                          ) : cls.isCashInflow ? (
                            <ArrowDownRight className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
                            {tx.title}
                          </div>
                          <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] truncate">
                            {CATEGORY_LABELS[tx.category] || tx.category}
                            {tx.salaryPeriod ? ` · Period ${tx.salaryPeriod}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-sm font-mono-numbers font-extrabold ${
                            cls.isTransfer
                              ? 'text-[#0B1F3B] dark:text-[#D4AF5A]'
                              : cls.isCashInflow
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#111827] dark:text-[#F8FAFC]'
                          }`}
                        >
                          {isPrivacyMode
                            ? '••••'
                            : `${cls.isTransfer ? '' : cls.isCashInflow ? '+' : '-'}${formatCurrency(
                                tx.amount,
                                currency,
                                { notation }
                              )}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="ft-btn min-w-[36px] min-h-[36px] rounded-lg text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#0B1F3B] dark:hover:text-[#D4AF5A] flex items-center justify-center"
                          aria-label="Edit transaction"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTx(tx)}
                          className="ft-btn min-w-[36px] min-h-[36px] rounded-lg text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#DC2626] dark:hover:text-[#FB7185] flex items-center justify-center"
                          aria-label="Delete transaction"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {selectedDayData.scheduledBills.map((b) => (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl bg-[#C9A24E]/15 dark:bg-[#C9A24E]/18 border border-[#C9A24E]/45 flex items-center justify-between text-sm gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CalendarClock className="w-4 h-4 text-[#0B1F3B] dark:text-[#D4AF5A] shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold text-[#111827] dark:text-[#F8FAFC] block truncate">
                          {b.title}
                        </span>
                        <span className="text-xs font-semibold text-[#92691D] dark:text-[#D4AF5A]">
                          Scheduled {b.type === 'income' ? 'Salary / Inflow' : 'Recurring Bill'}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono-numbers font-extrabold text-[#0B1F3B] dark:text-[#D4AF5A] shrink-0">
                      {b.type === 'income' ? '+' : '-'}
                      {fmt(b.amount)}
                    </span>
                  </div>
                ))}

                {selectedDayData.scheduledLoanInterest.map(({ loan, expectedInterest }) => (
                  <div
                    key={loan.id}
                    className="p-3.5 rounded-xl bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/15 dark:border-white/12 flex items-center justify-between text-sm gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <HandCoins className="w-4 h-4 text-[#0B1F3B] dark:text-[#D4AF5A] shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold text-[#111827] dark:text-[#F8FAFC] block truncate">
                          Interest due from {loan.borrowerName}
                        </span>
                        <span className="text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
                          Scheduled Lending Interest
                        </span>
                      </div>
                    </div>
                    <span className="font-mono-numbers font-extrabold text-[#16A34A] dark:text-[#4ADE80] shrink-0">
                      +{fmt(expectedInterest)}
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        </SurfaceCard>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteTx)}
        title="Delete Transaction?"
        message={
          confirmDeleteTx
            ? `Remove "${confirmDeleteTx.title}" (${fmt(confirmDeleteTx.amount)})? Your cash balance will recalculate immediately.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDeleteTx) onDeleteTransaction(confirmDeleteTx.id);
          setConfirmDeleteTx(null);
        }}
        onCancel={() => setConfirmDeleteTx(null)}
      />
    </div>
  );
};
