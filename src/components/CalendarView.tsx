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
} from 'lucide-react';
import { Transaction, RecurringItem, LoanRecord, CurrencyCode } from '../types/finance';
import { formatCurrency, formatFriendlyDate, CATEGORY_LABELS } from '../utils/formatters';

interface CalendarViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onOpenQuickAddWithDate: (date: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  transactions,
  recurring,
  loans,
  currency,
  isPrivacyMode,
  onOpenQuickAddWithDate,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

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

  const dateMap = useMemo(() => {
    const map: Record<
      string,
      {
        inflow: number;
        outflow: number;
        transactions: Transaction[];
        scheduledBills: RecurringItem[];
        scheduledLoanInterest: LoanRecord[];
      }
    > = {};

    transactions.forEach((tx) => {
      if (!map[tx.date]) {
        map[tx.date] = {
          inflow: 0,
          outflow: 0,
          transactions: [],
          scheduledBills: [],
          scheduledLoanInterest: [],
        };
      }
      if (tx.type === 'income') {
        map[tx.date].inflow += tx.amount;
      } else {
        map[tx.date].outflow += tx.amount;
      }
      map[tx.date].transactions.push(tx);
    });

    recurring.forEach((item) => {
      if (item.status === 'active') {
        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(
          item.dueDay
        ).padStart(2, '0')}`;
        if (!map[dateKey]) {
          map[dateKey] = {
            inflow: 0,
            outflow: 0,
            transactions: [],
            scheduledBills: [],
            scheduledLoanInterest: [],
          };
        }
        map[dateKey].scheduledBills.push(item);
      }
    });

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
          };
        }
        map[dateKey].scheduledLoanInterest.push(loan);
      }
    });

    return map;
  }, [transactions, recurring, loans, year, month]);

  const selectedDayData = dateMap[selectedDate] || {
    inflow: 0,
    outflow: 0,
    transactions: [],
    scheduledBills: [],
    scheduledLoanInterest: [],
  };

  const selectedNet = selectedDayData.inflow - selectedDayData.outflow;

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Calendar Header with Month Navigation */}
      <div className="app-card rounded-3xl p-5 flex items-center justify-between">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">
            Financial Calendar
          </span>
          <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">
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
              setCurrentDate(new Date());
              setSelectedDate(new Date().toISOString().split('T')[0]);
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900"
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

      {/* Calendar Grid Card */}
      <div className="app-card rounded-3xl p-4 sm:p-5">
        <div className="grid grid-cols-7 gap-1 text-center mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span key={d} className="text-xs font-bold uppercase tracking-wider text-slate-500 py-1">
              {d}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-14 rounded-xl opacity-20 pointer-events-none" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNum = idx + 1;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
              dayNum
            ).padStart(2, '0')}`;
            const data = dateMap[dateStr];
            const isSelected = selectedDate === dateStr;
            const isToday = new Date().toISOString().split('T')[0] === dateStr;

            const hasIncome = data && data.inflow > 0;
            const hasExpense = data && data.outflow > 0;
            const hasBills = data && data.scheduledBills.length > 0;
            const hasLoans = data && data.scheduledLoanInterest.length > 0;

            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDate(dateStr)}
                className={`min-h-[58px] p-1.5 rounded-xl text-left flex flex-col justify-between transition-all relative ${
                  isSelected
                    ? 'bg-emerald-50 dark:bg-emerald-500/20 border-2 border-emerald-500 shadow-md shadow-emerald-500/10'
                    : isToday
                    ? 'bg-cyan-50/70 dark:bg-slate-800 border-2 border-cyan-400'
                    : 'bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/40 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-sm font-bold font-mono ${
                      isToday
                        ? 'text-cyan-700 dark:text-cyan-400 font-extrabold'
                        : isSelected
                        ? 'text-emerald-700 dark:text-emerald-300 font-extrabold'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {dayNum}
                  </span>

                  {hasIncome && !hasExpense && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  )}
                  {hasExpense && !hasIncome && (
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                  )}
                  {hasIncome && hasExpense && (
                    <span className="w-2 h-2 rounded-full bg-cyan-500" />
                  )}
                </div>

                <div className="flex items-center gap-1 w-full overflow-hidden mt-1">
                  {hasIncome && <div className="h-1.5 flex-1 rounded-full bg-emerald-500" />}
                  {hasExpense && <div className="h-1.5 flex-1 rounded-full bg-rose-500" />}
                  {hasBills && <div className="h-1.5 flex-1 rounded-full bg-amber-500" />}
                  {hasLoans && <div className="h-1.5 flex-1 rounded-full bg-violet-500" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Date Detail Drawer */}
      <div className="app-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs uppercase font-bold text-slate-500 dark:text-slate-400 block">
              Daily Ledger
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 mt-0.5">
              <CalendarIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>{formatFriendlyDate(selectedDate)} ({selectedDate})</span>
            </h3>
          </div>

          <div className="flex items-center gap-2.5">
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
              className="btn-3d btn-3d-emerald px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {selectedDayData.transactions.length === 0 &&
          selectedDayData.scheduledBills.length === 0 &&
          selectedDayData.scheduledLoanInterest.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">
              No transactions or scheduled commitments on this date.
            </p>
          ) : (
            <>
              {selectedDayData.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-3"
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
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDeleteTransaction(tx.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              {selectedDayData.scheduledBills.map((b) => (
                <div
                  key={b.id}
                  className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/20 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <Zap className="w-5 h-5 text-amber-500" />
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">{b.title}</span>
                      <span className="text-xs text-amber-700 dark:text-amber-300">Scheduled Recurring Bill</span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                    {isPrivacyMode ? '••••' : formatCurrency(b.amount, currency)}
                  </span>
                </div>
              ))}

              {selectedDayData.scheduledLoanInterest.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-2xl bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-500/20 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <HandCoins className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">
                        Interest from {l.borrowerName}
                      </span>
                      <span className="text-xs text-violet-700 dark:text-violet-300">
                        Scheduled Loan Repayment
                      </span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-violet-700 dark:text-violet-400">
                    +
                    {isPrivacyMode
                      ? '••••'
                      : formatCurrency(
                          (l.remainingPrincipal * l.interestRatePercent) / 100,
                          currency
                        )}
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
