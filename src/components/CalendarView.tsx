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
import { ConfirmDialog, SurfaceCard } from './ui/Primitives';

interface CalendarViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  openingBalance?: number;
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
    () => calculateHistoricalBalances(transactions, openingBalance, year, month),
    [transactions, openingBalance, year, month]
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
      } else if (item.frequency === 'weekly' || item.frequency === 'custom') {
        // Place weekly/custom items on clamped day if monthly view doesn't anchor them
        const clamped = clampDayToMonth(year, month, item.dueDay || 1);
        dateKey = formatDateOnly(year, month, clamped);
      } else {
        const clamped = clampDayToMonth(year, month, item.dueDay || 1);
        dateKey = formatDateOnly(year, month, clamped);
      }

      ensureBucket(dateKey).scheduledBills.push(item);
    });

    loans.forEach((loan) => {
      if (loan.status !== 'active' || loan.recurring === false || loan.remainingPrincipal <= 0) return;

      // Respect firstInterestDueDate if set in a future month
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
    <div className="space-y-6 pb-24 lg:pb-10">
      {/* Header & Month Switcher */}
      <SurfaceCard className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#667085] dark:text-slate-400">
            Financial Calendar · IST
          </div>
          <h2 className="text-xl font-semibold text-[#172033] dark:text-white mt-0.5">
            {getMonthLabel(viewedMonthKey)}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="w-10 h-10 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleGoToday}
            className="h-10 px-3.5 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
          >
            Today
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            className="w-10 h-10 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </SurfaceCard>

      {/* Calendar Grid */}
      <SurfaceCard className="p-4 sm:p-5">
        <div className="grid grid-cols-7 gap-1 text-center mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span
              key={d}
              className="text-[11px] font-semibold text-[#667085] dark:text-slate-400 py-1"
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

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                className={`min-h-[56px] sm:min-h-[64px] p-1.5 sm:p-2 rounded-xl text-left flex flex-col justify-between transition-colors border ${
                  isSelected
                    ? 'bg-[#172B4D]/6 dark:bg-blue-500/15 border-[#172B4D] dark:border-[#3B82F6]'
                    : isToday
                    ? 'bg-blue-50/60 dark:bg-slate-800/80 border-[#3B82F6]/60'
                    : 'bg-[#F6F8FB] dark:bg-slate-800/40 border-[#E7EBF0] dark:border-slate-800 hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs sm:text-sm font-mono-numbers font-semibold ${
                      isToday
                        ? 'text-[#3B82F6]'
                        : isSelected
                        ? 'text-[#172B4D] dark:text-white'
                        : 'text-[#172033] dark:text-slate-200'
                    }`}
                  >
                    {dayNum}
                  </span>
                </div>

                <div className="flex items-center gap-1 w-full mt-1">
                  {hasInflow && <span className="h-1.5 flex-1 rounded-full bg-[#159A72]" />}
                  {hasOutflow && <span className="h-1.5 flex-1 rounded-full bg-[#DC5555]" />}
                  {hasBills && <span className="h-1.5 flex-1 rounded-full bg-[#D99A32]" />}
                  {hasLoans && <span className="h-1.5 flex-1 rounded-full bg-[#3B82F6]" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 mt-4 pt-3 border-t border-[#E7EBF0] dark:border-slate-800 text-[11px] text-[#667085] dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-1.5 rounded-full bg-[#159A72]" /> Cash Inflow
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-1.5 rounded-full bg-[#DC5555]" /> Cash Outflow
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-1.5 rounded-full bg-[#D99A32]" /> Scheduled Salary/Bill
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-1.5 rounded-full bg-[#3B82F6]" /> Loan Interest Due
          </span>
        </div>
      </SurfaceCard>

      {/* Selected Date Detail Ledger */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-medium text-[#667085] dark:text-slate-400 block">
              Daily Ledger
            </span>
            <h3 className="text-base sm:text-lg font-semibold text-[#172033] dark:text-white flex items-center gap-2 mt-0.5">
              <CalendarIcon className="w-4 h-4 text-[#172B4D] dark:text-blue-400" />
              <span>
                {formatFriendlyDate(selectedDate)} ({selectedDate})
              </span>
            </h3>
            {selectedDayClosingBalance !== undefined && (
              <p className="text-xs text-[#667085] dark:text-slate-400 mt-0.5">
                Closing Cash Balance:{' '}
                <span
                  className={`font-mono-numbers font-semibold ${
                    selectedDayClosingBalance < 0
                      ? 'text-[#DC5555]'
                      : 'text-[#172033] dark:text-slate-200'
                  }`}
                >
                  {fmt(selectedDayClosingBalance)}
                </span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="text-right">
              <div className="text-[11px] text-[#667085] dark:text-slate-400">Day Net Cash</div>
              <div
                className={`text-sm font-mono-numbers font-semibold ${
                  selectedNet > 0
                    ? 'text-[#159A72]'
                    : selectedNet < 0
                    ? 'text-[#DC5555]'
                    : 'text-[#667085] dark:text-slate-400'
                }`}
              >
                {selectedNet >= 0 ? '+' : ''}
                {fmt(selectedNet)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenQuickAddWithDate(selectedDate)}
              className="ft-btn ft-btn-primary h-10 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Entry</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {selectedDayData.transactions.length === 0 &&
          selectedDayData.scheduledBills.length === 0 &&
          selectedDayData.scheduledLoanInterest.length === 0 ? (
            <p className="text-sm text-[#667085] dark:text-slate-400 text-center py-6">
              No transactions or scheduled commitments on this date.
            </p>
          ) : (
            <>
              {selectedDayData.transactions.map((tx) => {
                const cls = classifyTransaction(tx);
                return (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded-xl bg-[#F6F8FB] dark:bg-slate-800/60 border border-[#E7EBF0] dark:border-slate-700/60 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          cls.isTransfer
                            ? 'bg-blue-50 text-[#3B82F6] dark:bg-blue-500/15'
                            : cls.isCashInflow
                            ? 'bg-emerald-50 text-[#159A72] dark:bg-emerald-500/15'
                            : 'bg-red-50 text-[#DC5555] dark:bg-red-500/15'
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
                        <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                          {tx.title}
                        </div>
                        <div className="text-xs text-[#667085] dark:text-slate-400 truncate">
                          {CATEGORY_LABELS[tx.category] || tx.category}
                          {tx.salaryPeriod ? ` · Period ${tx.salaryPeriod}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-mono-numbers font-semibold ${
                          cls.isTransfer
                            ? 'text-[#3B82F6]'
                            : cls.isCashInflow
                            ? 'text-[#159A72]'
                            : 'text-[#172033] dark:text-slate-100'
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
                        className="min-w-[36px] min-h-[36px] rounded-lg text-[#667085] hover:text-[#3B82F6] flex items-center justify-center"
                        aria-label="Edit transaction"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTx(tx)}
                        className="min-w-[36px] min-h-[36px] rounded-lg text-[#667085] hover:text-[#DC5555] flex items-center justify-center"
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
                  className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/30 flex items-center justify-between text-sm gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CalendarClock className="w-4 h-4 text-[#D99A32] shrink-0" />
                    <div className="min-w-0">
                      <span className="font-medium text-[#172033] dark:text-white block truncate">
                        {b.title}
                      </span>
                      <span className="text-xs text-[#B47A1D] dark:text-amber-300">
                        Scheduled {b.type === 'income' ? 'Salary / Inflow' : 'Recurring Bill'}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono-numbers font-semibold text-[#B47A1D] dark:text-amber-300 shrink-0">
                    {b.type === 'income' ? '+' : '-'}
                    {fmt(b.amount)}
                  </span>
                </div>
              ))}

              {selectedDayData.scheduledLoanInterest.map(({ loan, expectedInterest }) => (
                <div
                  key={loan.id}
                  className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-500/30 flex items-center justify-between text-sm gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <HandCoins className="w-4 h-4 text-[#3B82F6] shrink-0" />
                    <div className="min-w-0">
                      <span className="font-medium text-[#172033] dark:text-white block truncate">
                        Interest due from {loan.borrowerName}
                      </span>
                      <span className="text-xs text-[#3B82F6]">Scheduled Lending Interest</span>
                    </div>
                  </div>
                  <span className="font-mono-numbers font-semibold text-[#3B82F6] shrink-0">
                    +{fmt(expectedInterest)}
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
      </SurfaceCard>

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
