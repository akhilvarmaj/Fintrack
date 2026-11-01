import React, { useState, useMemo, useEffect } from 'react';
import {
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Trash2,
  Edit2,
  DollarSign,
  Briefcase,
  Zap,
  Home,
  Tv,
  ArrowUpRight,
  ArrowDownRight,
  HandCoins,
  Plus,
  HelpCircle,
  X,
  ShieldAlert,
  CalendarDays,
  Clock,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  Transaction,
  RecurringItem,
  LoanRecord,
  CurrencyCode,
  TransactionCategory,
  DeficitAuditEntry,
} from '../types/finance';
import {
  formatCurrency,
  formatFriendlyDate,
  getMonthlyDueStatus,
  CATEGORY_LABELS,
  getLastWorkingDayOfMonth,
} from '../utils/formatters';

interface DashboardViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  deficits?: DeficitAuditEntry[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onMarkRecurringPaid: (item: RecurringItem) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onNavigateToTab: (tab: 'bills' | 'loans' | 'calendar') => void;
  onOpenQuickAdd: () => void;
  onSaveDeficitAudit?: (entry: Omit<DeficitAuditEntry, 'id' | 'createdAt'>) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  transactions,
  recurring,
  loans,
  deficits = [],
  currency,
  isPrivacyMode,
  onMarkRecurringPaid,
  onEditTransaction,
  onDeleteTransaction,
  onNavigateToTab,
  onOpenQuickAdd,
  onSaveDeficitAudit,
}) => {
  const [isDeficitModalOpen, setIsDeficitModalOpen] = useState(false);
  const [fundingSource, setFundingSource] = useState<DeficitAuditEntry['fundingSource']>('savings');
  const [deficitExplanation, setDeficitExplanation] = useState('');
  const [dismissedDeficitMonth, setDismissedDeficitMonth] = useState<string | null>(null);
  const [commitmentsFilter, setCommitmentsFilter] = useState<'pending' | 'all'>('pending');
  // Current month calculations
  const { totalIncome, totalExpense, netBalance, urgentDues } = useMemo(() => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const currentMonthPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

    let income = 0;
    let expense = 0;

    transactions.forEach((tx) => {
      if (tx.date.startsWith(currentMonthPrefix)) {
        if (tx.type === 'income') income += tx.amount;
        if (tx.type === 'expense') expense += tx.amount;
      }
    });

    // Check urgent dues in recurring bills
    const urgent: Array<{
      id: string;
      title: string;
      amount: number;
      dueStatus: ReturnType<typeof getMonthlyDueStatus>;
      type: 'recurring' | 'loan_interest';
      rawItem: RecurringItem | LoanRecord;
    }> = [];

    recurring.forEach((item) => {
      if (item.status === 'active') {
        const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate, item.isLastWorkingDay);
        if (due.status === 'overdue' || due.status === 'due_today' || due.status === 'due_soon') {
          urgent.push({
            id: item.id,
            title: item.title,
            amount: item.amount,
            dueStatus: due,
            type: 'recurring',
            rawItem: item,
          });
        }
      }
    });

    // Check urgent peer loan interest due
    loans.forEach((loan) => {
      if (loan.status === 'active') {
        const hasPaidThisMonth = loan.repaymentHistory.some(
          (r) => r.type === 'interest' && r.date.startsWith(currentMonthPrefix)
        );
        const due = getMonthlyDueStatus(
          loan.monthlyInterestDueDay,
          hasPaidThisMonth ? `${currentYear}-${String(currentMonth).padStart(2, '0')}-01` : undefined
        );
        if (due.status === 'overdue' || due.status === 'due_today' || due.status === 'due_soon') {
          const interestAmount =
            loan.currentMonthInterestOverride !== undefined
              ? loan.currentMonthInterestOverride
              : (loan.remainingPrincipal * loan.interestRatePercent) / 100;

          urgent.push({
            id: `loan-due-${loan.id}`,
            title: `Interest from ${loan.borrowerName}`,
            amount: interestAmount,
            dueStatus: due,
            type: 'loan_interest',
            rawItem: loan,
          });
        }
      }
    });

    urgent.sort((a, b) => {
      if (a.dueStatus.status === 'overdue' && b.dueStatus.status !== 'overdue') return -1;
      if (b.dueStatus.status === 'overdue' && a.dueStatus.status !== 'overdue') return 1;
      return a.dueStatus.daysDiff - b.dueStatus.daysDiff;
    });

    return {
      totalIncome: income,
      totalExpense: expense,
      netBalance: income - expense,
      urgentDues: urgent,
    };
  }, [transactions, recurring, loans]);

  // Full monthly expected timeline (Answers "How will I know what date is expected expense")
  const allMonthlyCommitments = useMemo(() => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth(); // 0-indexed: 0..11
    const currentMonthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
    const lwd = getLastWorkingDayOfMonth(currentYear, currentMonth);

    const items: Array<{
      id: string;
      title: string;
      amount: number;
      dueDay: number;
      dueDateStr: string;
      type: 'expense' | 'income';
      category: string;
      isSalary?: boolean;
      dueStatus: ReturnType<typeof getMonthlyDueStatus>;
      rawItem?: RecurringItem;
      loanItem?: LoanRecord;
    }> = [];

    recurring.forEach((item) => {
      if (item.status === 'active') {
        let actualDay = item.dueDay;
        if (item.isLastWorkingDay) {
          actualDay = lwd.dayNum;
        }
        const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate, item.isLastWorkingDay);
        const isIncome =
          item.category === 'salary' ||
          item.category === 'freelance' ||
          item.category === 'dividend';

        items.push({
          id: item.id,
          title: item.title,
          amount: item.amount,
          dueDay: actualDay,
          dueDateStr: due.dueDateStr,
          type: isIncome ? 'income' : 'expense',
          category: item.category,
          isSalary: item.isLastWorkingDay || item.category === 'salary',
          dueStatus: due,
          rawItem: item,
        });
      }
    });

    loans.forEach((loan) => {
      if (loan.status === 'active') {
        const hasPaidThisMonth = loan.repaymentHistory.some(
          (r) => r.type === 'interest' && r.date.startsWith(currentMonthPrefix)
        );
        const due = getMonthlyDueStatus(
          loan.monthlyInterestDueDay,
          hasPaidThisMonth ? `${currentMonthPrefix}-01` : undefined
        );
        const interestAmount =
          loan.currentMonthInterestOverride !== undefined
            ? loan.currentMonthInterestOverride
            : (loan.remainingPrincipal * loan.interestRatePercent) / 100;

        items.push({
          id: `loan-${loan.id}`,
          title: `Interest from ${loan.borrowerName}`,
          amount: interestAmount,
          dueDay: loan.monthlyInterestDueDay,
          dueDateStr: due.dueDateStr,
          type: 'income',
          category: 'loan_interest',
          dueStatus: due,
          loanItem: loan,
        });
      }
    });

    items.sort((a, b) => a.dueDay - b.dueDay);
    return items;
  }, [recurring, loans]);

  const currentMonthKey = `${new Date().getFullYear()}-${String(
    new Date().getMonth() + 1
  ).padStart(2, '0')}`;
  const currentMonthAudit = deficits.find((d) => d.month === currentMonthKey);
  const isDeficit = totalExpense > totalIncome;
  const deficitAmount = Math.max(0, totalExpense - totalIncome);

  // End-of-month auto reflection popup (25th or later of the month)
  useEffect(() => {
    const today = new Date();
    const day = today.getDate();
    if (
      day >= 25 &&
      isDeficit &&
      !currentMonthAudit &&
      dismissedDeficitMonth !== currentMonthKey
    ) {
      setIsDeficitModalOpen(true);
    }
  }, [isDeficit, currentMonthAudit, dismissedDeficitMonth, currentMonthKey]);

  const handleDeficitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSaveDeficitAudit) {
      onSaveDeficitAudit({
        month: currentMonthKey,
        deficitAmount,
        totalIncome,
        totalExpense,
        fundingSource,
        explanation: deficitExplanation.trim() || 'Covered via personal contingency funds',
      });
    }
    try {
      confetti({ particleCount: 40, spread: 50, colors: ['#059669', '#0284C7'] });
    } catch {}
    setIsDeficitModalOpen(false);
  };

  const handlePayClick = (item: RecurringItem) => {
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        colors: ['#059669', '#0284C7', '#D97706'],
      });
    } catch {}
    onMarkRecurringPaid(item);
  };

  const getCategoryIcon = (category: TransactionCategory) => {
    switch (category) {
      case 'salary':
        return <Briefcase className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
      case 'dividend':
        return <TrendingUp className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />;
      case 'loan_interest':
      case 'loan_principal':
        return <HandCoins className="w-5 h-5 text-violet-600 dark:text-violet-400" />;
      case 'rent':
        return <Home className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
      case 'utility':
        return <Zap className="w-5 h-5 text-amber-500 dark:text-amber-300" />;
      case 'subscription':
        return <Tv className="w-5 h-5 text-rose-500 dark:text-rose-400" />;
      default:
        return <DollarSign className="w-5 h-5 text-slate-500" />;
    }
  };

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 15);
  }, [transactions]);

  return (
    <div className="space-y-6 pb-24 animate-fadeIn">
      {/* Hero Financial Health Card */}
      <div className="app-card rounded-3xl p-6 sm:p-7 relative overflow-hidden shadow-md">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Net Monthly Cashflow
          </span>
          <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
            {new Date().toLocaleString('default', { month: 'short', year: 'numeric' })}
          </span>
        </div>

        {/* Big Net Balance */}
        <div className="my-3">
          <div className="text-3xl sm:text-5xl font-extrabold font-mono text-slate-900 dark:text-white tracking-tight flex items-baseline gap-1">
            {isPrivacyMode ? (
              <span className="text-slate-400 tracking-widest text-3xl">••••••••</span>
            ) : (
              formatCurrency(netBalance, currency, { notation: 'indian' })
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                netBalance >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            {netBalance >= 0
              ? 'Positive surplus for this month'
              : 'Deficit recorded for this month'}
          </p>
        </div>

        {/* Inflow vs Outflow Mini Pillars */}
        <div className="grid grid-cols-2 gap-3.5 pt-4 border-t border-slate-200 dark:border-slate-800 mt-4">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              <ArrowDownRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Total Inflow</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {isPrivacyMode
                ? '••••••'
                : formatCurrency(totalIncome, currency, { compact: true })}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>Total Outflow</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
              {isPrivacyMode
                ? '••••••'
                : formatCurrency(totalExpense, currency, { compact: true })}
            </div>
          </div>
        </div>

        {/* Quick Direct Jump to Financial Calendar & Bills */}
        <div className="pt-3.5 mt-3.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigateToTab('calendar')}
              className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 text-xs font-bold flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition"
              title="Open full interactive financial calendar"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Financial Calendar</span>
            </button>
            <button
              onClick={() => onNavigateToTab('bills')}
              className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Bills & Dues</span>
            </button>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {allMonthlyCommitments.length} commitments this cycle
          </span>
        </div>
      </div>

      {/* Live Deficit Warning & End-of-Month Reflection Banner */}
      {isDeficit && (
        <div className="p-4 sm:p-5 rounded-3xl bg-amber-500/10 dark:bg-amber-950/20 border border-amber-500/30 dark:border-amber-500/40 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Deficit Alert: Outflow exceeds Inflow</span>
                  <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-500/20">
                    -{formatCurrency(deficitAmount, currency)}
                  </span>
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {currentMonthAudit ? (
                    <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                      ✓ Managed via {currentMonthAudit.fundingSource.replace('_', ' ')}: "{currentMonthAudit.explanation}"
                    </span>
                  ) : (
                    <span>
                      Your monthly spending is higher than your earnings this cycle. How did you cover the deficit?
                    </span>
                  )}
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsDeficitModalOpen(true)}
              className="btn-3d btn-3d-amber px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold shrink-0"
            >
              {currentMonthAudit ? 'Edit Strategy' : 'Record Solution'}
            </button>
          </div>
        </div>
      )}

      {/* Deficit Management Modal */}
      {isDeficitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md app-card rounded-3xl p-6 shadow-2xl flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Expense Deficit Reflection
                  </h3>
                  <p className="text-xs text-slate-500">
                    Monthly Shortfall: {formatCurrency(deficitAmount, currency)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setDismissedDeficitMonth(currentMonthKey);
                  setIsDeficitModalOpen(false);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDeficitSubmit} className="pt-4 space-y-4">
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                For this month, total expenses ({formatCurrency(totalExpense, currency)}) exceed income ({formatCurrency(totalIncome, currency)}). Please log how you covered this difference to keep your ledger realistic:
              </p>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  How Did You Cover This Deficit?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'savings', label: 'Emergency Savings' },
                    { id: 'credit_card', label: 'Credit Card' },
                    { id: 'borrowing', label: 'Loan / Borrowing' },
                    { id: 'family', label: 'Family / Friend Gift' },
                    { id: 'other', label: 'Other Funds' },
                  ].map((src) => (
                    <button
                      type="button"
                      key={src.id}
                      onClick={() => setFundingSource(src.id as any)}
                      className={`p-2.5 rounded-xl border text-xs font-semibold text-left transition ${
                        fundingSource === src.id
                          ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 font-bold'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {src.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Explanation / Management Strategy
                </label>
                <textarea
                  value={deficitExplanation}
                  onChange={(e) => setDeficitExplanation(e.target.value)}
                  rows={3}
                  placeholder="e.g. Paid annual car insurance and home repairs; used savings buffer, will replenish next month."
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none resize-none"
                  required
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDismissedDeficitMonth(currentMonthKey);
                    setIsDeficitModalOpen(false);
                  }}
                  className="flex-1 py-3 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
                >
                  Remind Later
                </button>
                <button
                  type="submit"
                  className="btn-3d btn-3d-amber flex-1 py-3 text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>Save Audit</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Urgent Reminders / Automated Payment Alerts */}
      {urgentDues.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Action Required ({urgentDues.length} Pending)
            </h3>
            <button
              onClick={() => onNavigateToTab('bills')}
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
            >
              View all bills
            </button>
          </div>

          <div className="space-y-2.5">
            {urgentDues.map((dueItem) => {
              const isOverdue = dueItem.dueStatus.status === 'overdue';
              const isToday = dueItem.dueStatus.status === 'due_today';

              return (
                <div
                  key={dueItem.id}
                  className={`app-card p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    isOverdue
                      ? 'border-rose-400/50 bg-rose-50/70 dark:bg-rose-950/20'
                      : isToday
                      ? 'border-amber-400/50 bg-amber-50/70 dark:bg-amber-950/20'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        isOverdue
                          ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400'
                          : isToday
                          ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400'
                          : 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400'
                      }`}
                    >
                      {dueItem.type === 'loan_interest' ? (
                        <HandCoins className="w-6 h-6" />
                      ) : (
                        <Zap className="w-6 h-6" />
                      )}
                    </div>
                    <div className="truncate">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {dueItem.title}
                      </div>
                      <div className="text-xs font-mono text-slate-600 dark:text-slate-400 flex items-center gap-2 mt-1">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {isPrivacyMode
                            ? '••••'
                            : formatCurrency(dueItem.amount, currency)}
                        </span>
                        <span>·</span>
                        <span
                          className={`font-semibold ${
                            isOverdue
                              ? 'text-rose-600 dark:text-rose-400'
                              : isToday
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {isOverdue
                            ? `Overdue by ${dueItem.dueStatus.daysDiff}d`
                            : isToday
                            ? 'Due Today!'
                            : `Due in ${dueItem.dueStatus.daysDiff}d`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {dueItem.type === 'recurring' ? (
                    <button
                      onClick={() => handlePayClick(dueItem.rawItem as RecurringItem)}
                      className="btn-3d btn-3d-emerald px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Pay</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => onNavigateToTab('loans')}
                      className="btn-3d btn-3d-cyan px-4 py-2.5 rounded-xl text-xs font-bold shrink-0"
                    >
                      Collect
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expected Expenses & Commitments Schedule (Answers "How will I know what date is expected expense") */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1 flex-wrap gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Expected Expenses & Dues Schedule</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Exact calendar dates when each bill, loan due, or salary credit is expected
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setCommitmentsFilter('pending')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  commitmentsFilter === 'pending'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Pending Dues
              </button>
              <button
                onClick={() => setCommitmentsFilter('all')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  commitmentsFilter === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                All Month
              </button>
            </div>

            <button
              onClick={() => onNavigateToTab('calendar')}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 transition"
            >
              <span>Full Calendar</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {allMonthlyCommitments.length === 0 ? (
          <div className="app-card p-6 rounded-2xl text-center text-slate-500 text-xs">
            No recurring bills or loan interest commitments scheduled for this month yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {allMonthlyCommitments
              .filter((c) => {
                if (commitmentsFilter === 'pending') {
                  return c.dueStatus.status !== 'paid';
                }
                return true;
              })
              .map((item) => {
                const isPaid = item.dueStatus.status === 'paid';
                const isOverdue = item.dueStatus.status === 'overdue';
                const isToday = item.dueStatus.status === 'due_today';

                return (
                  <div
                    key={`dash-comm-${item.id}`}
                    className={`app-card p-3.5 sm:p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                      isPaid
                        ? 'border-emerald-200/60 dark:border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/10'
                        : isOverdue
                        ? 'border-rose-300 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-950/20'
                        : isToday
                        ? 'border-amber-300 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Date Chip */}
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center shrink-0 shadow-xs">
                        <span className="text-[10px] uppercase font-bold text-slate-500">
                          {new Date(item.dueDateStr + 'T00:00:00').toLocaleDateString('en-US', {
                            month: 'short',
                          })}
                        </span>
                        <span className="text-sm font-extrabold font-mono text-slate-900 dark:text-white leading-none">
                          {item.dueDay}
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
                          <span
                            className={
                              item.type === 'expense'
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            }
                          >
                            {item.type === 'expense' ? 'Scheduled Expense' : 'Scheduled Inflow'}
                          </span>
                          <span>·</span>
                          <span
                            className={`font-semibold ${
                              isPaid
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isOverdue
                                ? 'text-rose-600 dark:text-rose-400 font-bold'
                                : isToday
                                ? 'text-amber-600 dark:text-amber-400 font-bold'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {isPaid
                              ? '✓ Paid for this month'
                              : isOverdue
                              ? `Overdue by ${item.dueStatus.daysDiff}d`
                              : isToday
                              ? 'Due Today!'
                              : `Due in ${item.dueStatus.daysDiff}d`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div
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
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {formatFriendlyDate(item.dueDateStr)}
                        </div>
                      </div>

                      {!isPaid && item.rawItem && (
                        <button
                          onClick={() => handlePayClick(item.rawItem!)}
                          className="btn-3d btn-3d-emerald px-3 py-1.5 rounded-xl text-xs font-bold"
                          title="Mark this bill as paid"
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

      {/* Date-wise Recent Transactions Stream */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Recent Cash Activity
          </h3>
          <button
            onClick={() => onNavigateToTab('calendar')}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 transition"
          >
            <Calendar className="w-3.5 h-3.5" />
            Calendar Matrix
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="app-card p-10 rounded-3xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Plus className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                No Transactions Yet
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                All demo data has been cleared. Tap the button below to log your salary, dividend,
                or first expense.
              </p>
            </div>
            <button
              onClick={onOpenQuickAdd}
              className="btn-3d btn-3d-emerald px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Log First Record</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentTransactions.map((tx) => (
              <div
                key={tx.id}
                className="app-card p-4 rounded-2xl hover:border-slate-300 dark:hover:border-slate-700 transition flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    {getCategoryIcon(tx.category)}
                  </div>
                  <div className="truncate">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {tx.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{formatFriendlyDate(tx.date)}</span>
                      <span>·</span>
                      <span>{CATEGORY_LABELS[tx.category] || tx.category}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div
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
                  </div>

                  <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition">
                    <button
                      onClick={() => onEditTransaction(tx)}
                      className="p-1.5 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDeleteTransaction(tx.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
