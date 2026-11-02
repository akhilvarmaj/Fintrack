import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowDownRight,
  ArrowUpRight,
  Calendar as CalendarIcon,
  Trash2,
  Edit2,
  Zap,
  HandCoins,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Briefcase,
  Check,
  ArrowDownLeft,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Transaction, RecurringItem, LoanRecord, DebtRecord, CurrencyCode } from '../types/finance';
import {
  formatCurrency,
  formatFriendlyDate,
  CATEGORY_LABELS,
  getLastWorkingDayOfMonth,
  getMonthlyDueStatus,
} from '../utils/formatters';

interface CalendarViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  debts?: DebtRecord[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onOpenQuickAddWithDate: (date: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onMarkRecurringPaid?: (item: RecurringItem) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  transactions,
  recurring,
  loans,
  debts = [],
  currency,
  isPrivacyMode,
  onOpenQuickAddWithDate,
  onEditTransaction,
  onDeleteTransaction,
  onMarkRecurringPaid,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [viewFilter, setViewFilter] = useState<'all' | 'expenses_only' | 'income_only'>('all');

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  // Pre-calculate last working day for this calendar month
  const lastWorkingDay = useMemo(() => {
    return getLastWorkingDayOfMonth(year, month);
  }, [year, month]);

  const dateMap = useMemo(() => {
    const map: Record<
      string,
      {
        inflow: number;
        outflow: number;
        transactions: Transaction[];
        scheduledBills: RecurringItem[];
        scheduledLoanInterest: LoanRecord[];
        scheduledDebts: DebtRecord[];
        totalScheduledExpense: number;
        totalScheduledInflow: number;
      }
    > = {};

    // 1. Map recorded transactions
    transactions.forEach((tx) => {
      if (!map[tx.date]) {
        map[tx.date] = {
          inflow: 0,
          outflow: 0,
          transactions: [],
          scheduledBills: [],
          scheduledLoanInterest: [],
          scheduledDebts: [],
          totalScheduledExpense: 0,
          totalScheduledInflow: 0,
        };
      }
      if (tx.type === 'income') {
        map[tx.date].inflow += tx.amount;
      } else {
        map[tx.date].outflow += tx.amount;
      }
      map[tx.date].transactions.push(tx);
    });

    // 2. Map scheduled recurring bills & salary
    recurring.forEach((item) => {
      if (item.status === 'active') {
        let actualDay = item.dueDay;
        if (item.isLastWorkingDay) {
          actualDay = lastWorkingDay.dayNum;
        }
        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(
          actualDay
        ).padStart(2, '0')}`;

        if (!map[dateKey]) {
          map[dateKey] = {
            inflow: 0,
            outflow: 0,
            transactions: [],
            scheduledBills: [],
            scheduledLoanInterest: [],
            scheduledDebts: [],
            totalScheduledExpense: 0,
            totalScheduledInflow: 0,
          };
        }
        map[dateKey].scheduledBills.push(item);
        if (item.category === 'salary' || item.category === 'freelance' || item.category === 'dividend') {
          map[dateKey].totalScheduledInflow += item.amount;
        } else {
          map[dateKey].totalScheduledExpense += item.amount;
        }
      }
    });

    // 3. Map scheduled peer loan interest
    loans.forEach((loan) => {
      if (loan.status === 'active') {
        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(
          loan.monthlyInterestDueDay
        ).padStart(2, '0')}`;
        if (!map[dateKey]) {
          map[dateKey] = {
            inflow: 0,
            outflow: 0,
            transactions: [],
            scheduledBills: [],
            scheduledLoanInterest: [],
            scheduledDebts: [],
            totalScheduledExpense: 0,
            totalScheduledInflow: 0,
          };
        }
        map[dateKey].scheduledLoanInterest.push(loan);
        const interestAmount =
          loan.currentMonthInterestOverride ??
          (loan.remainingPrincipal * loan.interestRatePercent) / 100;
        map[dateKey].totalScheduledInflow += interestAmount;
      }
    });

    // 4. Map scheduled debts (money borrowed that must be returned)
    debts.forEach((debt) => {
      if (debt.status !== 'settled' && debt.remainingBalance > 0) {
        const dateKey = debt.dueDate;
        if (!map[dateKey]) {
          map[dateKey] = {
            inflow: 0,
            outflow: 0,
            transactions: [],
            scheduledBills: [],
            scheduledLoanInterest: [],
            scheduledDebts: [],
            totalScheduledExpense: 0,
            totalScheduledInflow: 0,
          };
        }
        map[dateKey].scheduledDebts.push(debt);
        map[dateKey].totalScheduledExpense += debt.remainingBalance;
      }
    });

    return map;
  }, [transactions, recurring, loans, debts, year, month, lastWorkingDay]);

  // All expected commitments sorted chronologically for this month
  const monthlyCommitmentsSchedule = useMemo(() => {
    const list: Array<{
      dateStr: string;
      dayNum: number;
      title: string;
      amount: number;
      type: 'expense' | 'income';
      category: string;
      isSalary?: boolean;
      isPaidThisMonth: boolean;
      rawItem?: RecurringItem;
      loanItem?: LoanRecord;
      dueStatus: ReturnType<typeof getMonthlyDueStatus>;
    }> = [];

    recurring.forEach((item) => {
      if (item.status === 'active') {
        let actualDay = item.dueDay;
        if (item.isLastWorkingDay) {
          actualDay = lastWorkingDay.dayNum;
        }
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
          actualDay
        ).padStart(2, '0')}`;

        const isIncome =
          item.category === 'salary' ||
          item.category === 'freelance' ||
          item.category === 'dividend';

        const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate, item.isLastWorkingDay);

        list.push({
          dateStr,
          dayNum: actualDay,
          title: item.title,
          amount: item.amount,
          type: isIncome ? 'income' : 'expense',
          category: item.category,
          isSalary: item.isLastWorkingDay || item.category === 'salary',
          isPaidThisMonth: due.status === 'paid',
          rawItem: item,
          dueStatus: due,
        });
      }
    });

    loans.forEach((loan) => {
      if (loan.status === 'active') {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
          loan.monthlyInterestDueDay
        ).padStart(2, '0')}`;
        const currentMonthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
        const hasPaidThisMonth = loan.repaymentHistory.some(
          (r) => r.type === 'interest' && r.date.startsWith(currentMonthPrefix)
        );
        const due = getMonthlyDueStatus(
          loan.monthlyInterestDueDay,
          hasPaidThisMonth ? `${currentMonthPrefix}-01` : undefined
        );
        const interestAmount =
          loan.currentMonthInterestOverride ??
          (loan.remainingPrincipal * loan.interestRatePercent) / 100;

        list.push({
          dateStr,
          dayNum: loan.monthlyInterestDueDay,
          title: `Interest from ${loan.borrowerName}`,
          amount: interestAmount,
          type: 'income',
          category: 'loan_interest',
          isPaidThisMonth: hasPaidThisMonth,
          loanItem: loan,
          dueStatus: due,
        });
      }
    });

    // Debts Due This Month
    const currentMonthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    debts.forEach((debt) => {
      if (debt.status !== 'settled' && debt.remainingBalance > 0) {
        if (debt.dueDate.startsWith(currentMonthPrefix) || debt.dueDate < currentMonthPrefix) {
          const diffMs = new Date(debt.dueDate).getTime() - new Date().getTime();
          const daysDiff = Math.round(diffMs / (1000 * 60 * 60 * 24));
          list.push({
            dateStr: debt.dueDate,
            dayNum: new Date(debt.dueDate).getDate(),
            title: `Return Debt: ${debt.lenderName}`,
            amount: debt.remainingBalance,
            type: 'expense',
            category: 'other',
            isSalary: false,
            isPaidThisMonth: false,
            dueStatus: {
              status: daysDiff < 0 ? 'overdue' : daysDiff === 0 ? 'due_today' : 'due_soon',
              daysDiff,
              dueDateStr: debt.dueDate,
            },
          });
        }
      }
    });

    list.sort((a, b) => a.dayNum - b.dayNum);
    return list;
  }, [recurring, loans, debts, year, month, lastWorkingDay]);

  // Monthly summary figures
  const monthTotals = useMemo(() => {
    let expectedExpenses = 0;
    let expectedInflow = 0;
    let pendingExpensesCount = 0;

    monthlyCommitmentsSchedule.forEach((item) => {
      if (item.type === 'expense') {
        expectedExpenses += item.amount;
        if (!item.isPaidThisMonth) pendingExpensesCount++;
      } else {
        expectedInflow += item.amount;
      }
    });

    return { expectedExpenses, expectedInflow, pendingExpensesCount };
  }, [monthlyCommitmentsSchedule]);

  const selectedDayData = dateMap[selectedDate] || {
    inflow: 0,
    outflow: 0,
    transactions: [],
    scheduledBills: [],
    scheduledLoanInterest: [],
    scheduledDebts: [],
    totalScheduledExpense: 0,
    totalScheduledInflow: 0,
  };

  const selectedNet = selectedDayData.inflow - selectedDayData.outflow;

  const handlePayBill = (item: RecurringItem) => {
    if (onMarkRecurringPaid) {
      try {
        confetti({ particleCount: 50, spread: 60, colors: ['#059669', '#0284C7'] });
      } catch {}
      onMarkRecurringPaid(item);
    }
  };

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Calendar Header with Month Navigation */}
      <div className="app-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-500/20">
              Financial Calendar
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Expected dates & ledger
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">
            {monthName}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevMonth}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 flex items-center justify-center transition"
            aria-label="Previous Month"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => {
              const todayStr = new Date().toISOString().split('T')[0];
              setCurrentDate(new Date());
              setSelectedDate(todayStr);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900"
          >
            Today
          </button>
          <button
            onClick={handleNextMonth}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 flex items-center justify-center transition"
            aria-label="Next Month"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Expected Commitments Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="app-card rounded-2xl p-3.5 border-l-4 border-l-rose-500">
          <div className="text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Expected Outflow</span>
            <span className="text-[10px] text-rose-600 font-semibold">{monthTotals.pendingExpensesCount} pending</span>
          </div>
          <div className="text-base sm:text-lg font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
            {isPrivacyMode ? '••••' : formatCurrency(monthTotals.expectedExpenses, currency, { compact: true })}
          </div>
        </div>

        <div className="app-card rounded-2xl p-3.5 border-l-4 border-l-emerald-500">
          <div className="text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400">
            <span>Expected Inflow</span>
          </div>
          <div className="text-base sm:text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {isPrivacyMode ? '••••' : formatCurrency(monthTotals.expectedInflow, currency, { compact: true })}
          </div>
        </div>

        <div className="app-card rounded-2xl p-3.5 border-l-4 border-l-blue-500 col-span-2 sm:col-span-1">
          <div className="text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400">
            <span>Scheduled Dues</span>
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-200 mt-1">
            {monthlyCommitmentsSchedule.length} Dates Booked
          </div>
        </div>
      </div>

      {/* Calendar Grid Card */}
      <div className="app-card rounded-3xl p-3 sm:p-5">
        <div className="grid grid-cols-7 gap-1 text-center mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span key={d} className="text-xs font-bold uppercase tracking-wider text-slate-500 py-1">
              {d}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-xl opacity-20 pointer-events-none" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNum = idx + 1;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
              dayNum
            ).padStart(2, '0')}`;
            const data = dateMap[dateStr];
            const isSelected = selectedDate === dateStr;
            const isToday = new Date().toISOString().split('T')[0] === dateStr;

            const hasTransactions = data && data.transactions.length > 0;
            const hasBills = data && data.scheduledBills.length > 0;
            const hasLoans = data && data.scheduledLoanInterest.length > 0;
            const hasExpectedExpense = data && data.totalScheduledExpense > 0;
            const hasExpectedInflow = data && data.totalScheduledInflow > 0;

            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDate(dateStr)}
                className={`min-h-[64px] sm:min-h-[76px] p-1.5 rounded-xl sm:rounded-2xl text-left flex flex-col justify-between transition-all relative ${
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-500/20 border-2 border-blue-500 shadow-md shadow-blue-500/10'
                    : isToday
                    ? 'bg-cyan-50/70 dark:bg-slate-800 border-2 border-cyan-400'
                    : 'bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/40 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {/* Top: Day number + indicators */}
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs sm:text-sm font-bold font-mono ${
                      isToday
                        ? 'text-cyan-700 dark:text-cyan-400 font-extrabold'
                        : isSelected
                        ? 'text-blue-700 dark:text-blue-300 font-extrabold'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {dayNum}
                  </span>

                  {/* Dot status */}
                  <div className="flex items-center gap-0.5">
                    {hasExpectedExpense && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Expected Expense Due" />
                    )}
                    {hasExpectedInflow && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Expected Inflow" />
                    )}
                    {hasTransactions && (
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500" title="Transactions logged" />
                    )}
                  </div>
                </div>

                {/* Middle: Clear Expected Expense Badge */}
                <div className="my-0.5 w-full overflow-hidden">
                  {hasExpectedExpense && (
                    <div className="bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 rounded px-1 py-0.5 text-[9px] sm:text-[10px] font-mono font-bold truncate">
                      {isPrivacyMode ? '••' : `-${formatCurrency(data.totalScheduledExpense, currency, { compact: true })}`}
                    </div>
                  )}
                  {!hasExpectedExpense && hasExpectedInflow && (
                    <div className="bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 rounded px-1 py-0.5 text-[9px] sm:text-[10px] font-mono font-bold truncate">
                      {isPrivacyMode ? '••' : `+${formatCurrency(data.totalScheduledInflow, currency, { compact: true })}`}
                    </div>
                  )}
                </div>

                {/* Bottom line pill */}
                <div className="flex items-center gap-0.5 w-full overflow-hidden">
                  {hasExpectedExpense && <div className="h-1 flex-1 rounded-full bg-amber-500" />}
                  {hasExpectedInflow && <div className="h-1 flex-1 rounded-full bg-emerald-500" />}
                  {data && data.outflow > 0 && <div className="h-1 flex-1 rounded-full bg-rose-500" />}
                  {data && data.inflow > 0 && <div className="h-1 flex-1 rounded-full bg-cyan-500" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Date Detail Drawer */}
      <div className="app-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <span className="text-xs uppercase font-bold text-slate-500 dark:text-slate-400 block">
              Daily Ledger & Expected Commitments
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 mt-0.5">
              <CalendarIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>{formatFriendlyDate(selectedDate)} ({selectedDate})</span>
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`text-xs sm:text-sm font-mono font-bold px-3 py-1.5 rounded-xl ${
                selectedNet > 0
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200'
                  : selectedNet < 0
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border border-rose-200'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              Net: {isPrivacyMode ? '••••' : formatCurrency(selectedNet, currency)}
            </span>

            <button
              onClick={() => onOpenQuickAddWithDate(selectedDate)}
              className="btn-3d btn-3d-emerald px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Expected Commitments on Selected Date */}
        {(selectedDayData.scheduledBills.length > 0 ||
          selectedDayData.scheduledLoanInterest.length > 0 ||
          selectedDayData.scheduledDebts.length > 0) && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Zap className="w-4 h-4" />
              Expected Commitments Due on this Date
            </span>

            {selectedDayData.scheduledBills.map((b) => {
              const due = getMonthlyDueStatus(b.dueDay, b.lastPaidDate, b.isLastWorkingDay);
              const isPaid = due.status === 'paid';

              return (
                <div
                  key={`sched-bill-${b.id}`}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    isPaid
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/20'
                      : 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-500/30'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isPaid
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600'
                          : 'bg-amber-100 dark:bg-amber-500/20 text-amber-600'
                      }`}
                    >
                      {b.isLastWorkingDay ? <Briefcase className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
                    </div>
                    <div>
                      <span className="text-sm font-bold text-slate-900 dark:text-white block">
                        {b.title}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {b.isLastWorkingDay
                          ? 'Salary credit on last working day'
                          : `Scheduled Recurring Bill (Due Day ${b.dueDay})`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="font-mono font-bold text-sm block text-slate-900 dark:text-white">
                        {isPrivacyMode ? '••••' : formatCurrency(b.amount, currency)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isPaid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {isPaid ? '✓ Paid this month' : 'Pending payment'}
                      </span>
                    </div>

                    {!isPaid && onMarkRecurringPaid && (
                      <button
                        onClick={() => handlePayBill(b)}
                        className="btn-3d btn-3d-emerald px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Pay</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {selectedDayData.scheduledLoanInterest.map((l) => (
              <div
                key={`sched-loan-${l.id}`}
                className="p-3.5 rounded-2xl bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-500/20 flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-3">
                  <HandCoins className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block">
                      Interest from {l.borrowerName}
                    </span>
                    <span className="text-xs text-violet-700 dark:text-violet-300">
                      Scheduled Peer Loan Interest (Due Day {l.monthlyInterestDueDay})
                    </span>
                  </div>
                </div>
                <span className="font-mono font-bold text-violet-700 dark:text-violet-400">
                  +
                  {isPrivacyMode
                    ? '••••'
                    : formatCurrency(
                        l.currentMonthInterestOverride ??
                          (l.remainingPrincipal * l.interestRatePercent) / 100,
                        currency
                      )}
                </span>
              </div>
            ))}

            {selectedDayData.scheduledDebts.map((debt) => (
              <div
                key={`sched-debt-${debt.id}`}
                className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-3">
                  <ArrowDownLeft className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block">
                      Return to {debt.lenderName}
                    </span>
                    <span className="text-xs text-rose-700 dark:text-rose-400">
                      Promised Debt Return Date (Borrowed on {formatFriendlyDate(debt.borrowDate)})
                    </span>
                  </div>
                </div>
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                  -
                  {isPrivacyMode
                    ? '••••'
                    : formatCurrency(debt.remainingBalance, currency)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Transactions Recorded on Selected Date */}
        <div className="space-y-2.5 pt-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Recorded Transactions
          </span>

          {selectedDayData.transactions.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800">
              No transactions logged yet for this date.
            </p>
          ) : (
            selectedDayData.transactions.map((tx) => (
              <div
                key={tx.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      tx.type === 'income'
                        ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'
                        : 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? (
                      <ArrowDownRight className="w-5 h-5" />
                    ) : (
                      <ArrowUpRight className="w-5 h-5" />
                    )}
                  </div>
                  <div className="truncate">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {tx.title}
                    </div>
                    <div className="text-xs text-slate-500">{CATEGORY_LABELS[tx.category] || tx.category}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`text-sm sm:text-base font-mono font-bold ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {isPrivacyMode
                      ? '••••'
                      : `${tx.type === 'income' ? '+' : '-'}${formatCurrency(
                          tx.amount,
                          currency
                        )}`}
                  </span>
                  <button
                    onClick={() => onEditTransaction(tx)}
                    className="p-1.5 text-slate-400 hover:text-cyan-600"
                    title="Edit transaction"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onDeleteTransaction(tx.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                    title="Delete transaction"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chronological Monthly Expected Commitments Schedule (Answers "How will I know what date is expected expense") */}
      <div className="app-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>{monthName} Expected Expenses & Dues Schedule</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chronological calendar timeline showing which date each expense and inflow falls on
            </p>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setViewFilter('all')}
              className={`px-2.5 py-1 rounded-lg transition ${
                viewFilter === 'all' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setViewFilter('expenses_only')}
              className={`px-2.5 py-1 rounded-lg transition ${
                viewFilter === 'expenses_only' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              Expenses
            </button>
            <button
              onClick={() => setViewFilter('income_only')}
              className={`px-2.5 py-1 rounded-lg transition ${
                viewFilter === 'income_only' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              Inflow
            </button>
          </div>
        </div>

        {monthlyCommitmentsSchedule.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-sm">
            No recurring bills, salary, or loan interest commitments defined yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {monthlyCommitmentsSchedule
              .filter((item) => {
                if (viewFilter === 'expenses_only') return item.type === 'expense';
                if (viewFilter === 'income_only') return item.type === 'income';
                return true;
              })
              .map((item, idx) => {
                const isSelected = selectedDate === item.dateStr;
                const isOverdue = item.dueStatus.status === 'overdue';
                const isDueToday = item.dueStatus.status === 'due_today';

                return (
                  <div
                    key={`sched-${item.dateStr}-${item.title}-${idx}`}
                    onClick={() => setSelectedDate(item.dateStr)}
                    className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                        : isOverdue
                        ? 'border-rose-300/80 bg-rose-50/60 dark:bg-rose-950/20'
                        : isDueToday
                        ? 'border-amber-300/80 bg-amber-50/60 dark:bg-amber-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Date Badge */}
                      <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center shrink-0 shadow-xs">
                        <span className="text-[10px] uppercase font-bold text-slate-500">
                          {new Date(item.dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short' })}
                        </span>
                        <span className="text-sm font-extrabold font-mono text-slate-900 dark:text-white leading-none">
                          {item.dayNum}
                        </span>
                      </div>

                      <div className="truncate">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                          <span>{item.title}</span>
                          {item.isSalary && (
                            <span className="text-[10px] bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded font-semibold">
                              Last Working Day
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                          <span className={item.type === 'expense' ? 'text-rose-600 font-semibold' : 'text-emerald-600 font-semibold'}>
                            {item.type === 'expense' ? 'Scheduled Expense' : 'Scheduled Inflow'}
                          </span>
                          <span>·</span>
                          <span
                            className={
                              item.isPaidThisMonth
                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                : isOverdue
                                ? 'text-rose-600 dark:text-rose-400 font-bold'
                                : isDueToday
                                ? 'text-amber-600 dark:text-amber-400 font-bold'
                                : 'text-slate-500'
                            }
                          >
                            {item.isPaidThisMonth
                              ? '✓ Paid'
                              : isOverdue
                              ? `Overdue by ${item.dueStatus.daysDiff}d`
                              : isDueToday
                              ? 'Due Today!'
                              : `Due in ${item.dueStatus.daysDiff}d`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-sm sm:text-base font-mono font-bold ${
                          item.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isPrivacyMode
                          ? '••••'
                          : `${item.type === 'income' ? '+' : '-'}${formatCurrency(
                              item.amount,
                              currency
                            )}`}
                      </span>

                      {!item.isPaidThisMonth && item.rawItem && onMarkRecurringPaid && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePayBill(item.rawItem!);
                          }}
                          className="btn-3d btn-3d-emerald px-3 py-1.5 rounded-xl text-xs font-bold"
                        >
                          Pay
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
};
