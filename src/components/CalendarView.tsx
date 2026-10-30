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
  AlertCircle,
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
  const month = currentDate.getMonth(); // 0 to 11

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });

  // Compute days in month and starting day of week
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun, 1=Mon...

  // Map transactions & scheduled dues by date (YYYY-MM-DD)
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

    // 1. Transactions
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

    // 2. Scheduled Recurring Bills for current viewed month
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

    // 3. Scheduled Loan Interest for current viewed month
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

  // Selected date details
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
      <div className="obsidian-card rounded-3xl p-4 sm:p-5 border border-white/[0.08] flex items-center justify-between">
        <div>
          <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400">
            Financial Calendar
          </span>
          <h2 className="text-lg sm:text-xl font-bold font-display text-white">{monthName}</h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handlePrevMonth}
            className="w-8 h-8 rounded-xl bg-slate-900 border border-white/[0.07] text-slate-300 hover:text-white flex items-center justify-center transition"
            aria-label="Previous Month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setCurrentDate(new Date());
              setSelectedDate(new Date().toISOString().split('T')[0]);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/[0.07] text-[11px] font-semibold text-slate-300 hover:text-white"
          >
            Today
          </button>
          <button
            onClick={handleNextMonth}
            className="w-8 h-8 rounded-xl bg-slate-900 border border-white/[0.07] text-slate-300 hover:text-white flex items-center justify-center transition"
            aria-label="Next Month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Calendar Grid Card */}
      <div className="obsidian-card rounded-3xl p-3 sm:p-4 border border-white/[0.08]">
        {/* Day-of-week headers */}
        <div className="grid grid-cols-7 gap-1 text-center mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <span key={d} className="text-[10px] font-bold uppercase tracking-wider text-slate-500 py-1">
              {d}
            </span>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1">
          {/* Empty spacer cells before month start */}
          {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-12 rounded-xl opacity-20 pointer-events-none" />
          ))}

          {/* Actual days */}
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
                className={`min-h-[52px] p-1 rounded-xl text-left flex flex-col justify-between transition-all relative ${
                  isSelected
                    ? 'bg-emerald-500/20 border-2 border-emerald-400 shadow-md shadow-emerald-500/20'
                    : isToday
                    ? 'bg-slate-900/90 border border-cyan-500/40'
                    : 'bg-slate-900/40 border border-white/[0.03] hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs font-bold font-mono ${
                      isToday
                        ? 'text-cyan-400'
                        : isSelected
                        ? 'text-white'
                        : 'text-slate-300'
                    }`}
                  >
                    {dayNum}
                  </span>

                  {/* Net indicator dot */}
                  {hasIncome && !hasExpense && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  )}
                  {hasExpense && !hasIncome && (
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                  )}
                  {hasIncome && hasExpense && (
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  )}
                </div>

                {/* Micro indicators bar */}
                <div className="flex items-center gap-1 w-full overflow-hidden mt-1">
                  {hasIncome && (
                    <div className="h-1 flex-1 rounded-full bg-emerald-400/80" title="Income" />
                  )}
                  {hasExpense && (
                    <div className="h-1 flex-1 rounded-full bg-rose-400/80" title="Expense" />
                  )}
                  {hasBills && (
                    <div className="h-1 flex-1 rounded-full bg-amber-400/80" title="Bill Due" />
                  )}
                  {hasLoans && (
                    <div className="h-1 flex-1 rounded-full bg-violet-400/80" title="Loan Interest" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Date Detail Drawer */}
      <div className="obsidian-card rounded-3xl p-5 border border-white/[0.08] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">
              Daily Ledger
            </span>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-emerald-400" />
              <span>{formatFriendlyDate(selectedDate)} ({selectedDate})</span>
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-mono font-bold px-2.5 py-1 rounded-xl ${
                selectedNet > 0
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : selectedNet < 0
                  ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              Net: {isPrivacyMode ? '••••' : formatCurrency(selectedNet, currency)}
            </span>

            <button
              onClick={() => onOpenQuickAddWithDate(selectedDate)}
              className="btn-3d btn-3d-emerald px-3 py-1.5 rounded-xl text-xs font-bold text-slate-950 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Transactions Recorded on this day */}
        <div className="space-y-2">
          {selectedDayData.transactions.length === 0 &&
          selectedDayData.scheduledBills.length === 0 &&
          selectedDayData.scheduledLoanInterest.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              No transactions or scheduled commitments on this date.
            </p>
          ) : (
            <>
              {selectedDayData.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 rounded-2xl bg-slate-900/70 border border-white/[0.05] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <ArrowDownRight className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-semibold text-white truncate">{tx.title}</div>
                      <div className="text-[10px] text-slate-400">{CATEGORY_LABELS[tx.category] || tx.category}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-mono font-bold ${
                        tx.type === 'income' ? 'text-emerald-400' : 'text-slate-200'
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
                      className="p-1 text-slate-400 hover:text-cyan-400"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onDeleteTransaction(tx.id)}
                      className="p-1 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Scheduled Recurring Bills on this day */}
              {selectedDayData.scheduledBills.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-2xl bg-amber-950/20 border border-amber-500/20 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <div>
                      <span className="font-bold text-white block">{b.title}</span>
                      <span className="text-[10px] text-amber-300">Scheduled Recurring Bill</span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-amber-400">
                    {isPrivacyMode ? '••••' : formatCurrency(b.amount, currency)}
                  </span>
                </div>
              ))}

              {/* Scheduled Loan Interest on this day */}
              {selectedDayData.scheduledLoanInterest.map((l) => (
                <div
                  key={l.id}
                  className="p-3 rounded-2xl bg-violet-950/20 border border-violet-500/20 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <HandCoins className="w-4 h-4 text-violet-400" />
                    <div>
                      <span className="font-bold text-white block">
                        Interest from {l.borrowerName}
                      </span>
                      <span className="text-[10px] text-violet-300">
                        Scheduled Loan Repayment Day
                      </span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-violet-400">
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
