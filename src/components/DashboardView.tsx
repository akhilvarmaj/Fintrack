import React, { useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Clock,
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
  ShieldCheck,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  Transaction,
  RecurringItem,
  LoanRecord,
  CurrencyCode,
  TransactionCategory,
} from '../types/finance';
import { formatCurrency, formatFriendlyDate, getMonthlyDueStatus, CATEGORY_LABELS } from '../utils/formatters';

interface DashboardViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onMarkRecurringPaid: (item: RecurringItem) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onNavigateToTab: (tab: 'bills' | 'loans' | 'calendar') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  transactions,
  recurring,
  loans,
  currency,
  isPrivacyMode,
  onMarkRecurringPaid,
  onEditTransaction,
  onDeleteTransaction,
  onNavigateToTab,
}) => {
  // Current month calculations
  const { totalIncome, totalExpense, netBalance, urgentDues } = useMemo(() => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const currentMonthPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

    let income = 0;
    let expense = 0;

    transactions.forEach((tx) => {
      // Month to date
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
        const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate);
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
        // Find if paid in current month
        const hasPaidThisMonth = loan.repaymentHistory.some(
          (r) => r.type === 'interest' && r.date.startsWith(currentMonthPrefix)
        );
        const due = getMonthlyDueStatus(
          loan.monthlyInterestDueDay,
          hasPaidThisMonth ? `${currentYear}-${String(currentMonth).padStart(2, '0')}-01` : undefined
        );
        if (due.status === 'overdue' || due.status === 'due_today' || due.status === 'due_soon') {
          const interestAmount =
            loan.ratePeriod === 'monthly'
              ? (loan.remainingPrincipal * loan.interestRatePercent) / 100
              : (loan.remainingPrincipal * loan.interestRatePercent) / 1200;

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

    // Sort urgent by urgency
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

  // Trigger celebration on bill paid
  const handlePayClick = (item: RecurringItem) => {
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#10B981', '#06B6D4', '#F59E0B'],
      });
    } catch {
      // ignore
    }
    onMarkRecurringPaid(item);
  };

  // Category Icon helper
  const getCategoryIcon = (category: TransactionCategory) => {
    switch (category) {
      case 'salary':
        return <Briefcase className="w-4 h-4 text-emerald-400" />;
      case 'dividend':
        return <TrendingUp className="w-4 h-4 text-cyan-400" />;
      case 'loan_interest':
      case 'loan_principal':
        return <HandCoins className="w-4 h-4 text-violet-400" />;
      case 'rent':
        return <Home className="w-4 h-4 text-amber-400" />;
      case 'utility':
        return <Zap className="w-4 h-4 text-amber-300" />;
      case 'subscription':
        return <Tv className="w-4 h-4 text-rose-400" />;
      default:
        return <DollarSign className="w-4 h-4 text-slate-400" />;
    }
  };

  // Sort recent transactions
  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10);
  }, [transactions]);

  return (
    <div className="space-y-5 pb-24 animate-fadeIn">
      {/* Hero Financial Health Card */}
      <div className="obsidian-card obsidian-card-glow rounded-3xl p-6 relative overflow-hidden shadow-2xl">
        {/* Glow backdrop */}
        <div className="absolute top-0 right-0 w-44 h-44 bg-gradient-to-br from-emerald-500/15 to-cyan-500/15 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Net Monthly Cashflow
          </span>
          <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            {new Date().toLocaleString('default', { month: 'short', year: 'numeric' })}
          </span>
        </div>

        {/* Big Net Balance */}
        <div className="my-3">
          <div className="text-3xl sm:text-4xl font-extrabold font-mono text-white tracking-tight flex items-baseline gap-1">
            {isPrivacyMode ? (
              <span className="text-slate-500 tracking-widest text-2xl">••••••••</span>
            ) : (
              formatCurrency(netBalance, currency, { notation: 'indian' })
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                netBalance >= 0 ? 'bg-emerald-400' : 'bg-rose-400'
              }`}
            />
            {netBalance >= 0
              ? 'Surplus balance available for reinvestment & savings'
              : 'Deficit recorded for this month'}
          </p>
        </div>

        {/* Inflow vs Outflow Mini Pillars */}
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/[0.08] mt-4">
          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.04]">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <ArrowDownRight className="w-3.5 h-3.5 text-emerald-400" />
              <span>Total Inflow</span>
            </div>
            <div className="text-base sm:text-lg font-bold font-mono text-emerald-400">
              {isPrivacyMode
                ? '••••••'
                : formatCurrency(totalIncome, currency, { compact: true })}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.04]">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
              <span>Total Outflow</span>
            </div>
            <div className="text-base sm:text-lg font-bold font-mono text-rose-400">
              {isPrivacyMode
                ? '••••••'
                : formatCurrency(totalExpense, currency, { compact: true })}
            </div>
          </div>
        </div>
      </div>

      {/* Urgent Reminders / Automated Payment Alerts Section */}
      {urgentDues.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Action Required ({urgentDues.length} Pending)
            </h3>
            <button
              onClick={() => onNavigateToTab('bills')}
              className="text-[11px] text-slate-400 hover:text-white transition"
            >
              View all bills
            </button>
          </div>

          <div className="space-y-2">
            {urgentDues.map((dueItem) => {
              const isOverdue = dueItem.dueStatus.status === 'overdue';
              const isToday = dueItem.dueStatus.status === 'due_today';

              return (
                <div
                  key={dueItem.id}
                  className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    isOverdue
                      ? 'bg-rose-950/30 border-rose-500/30'
                      : isToday
                      ? 'bg-amber-950/30 border-amber-500/30'
                      : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isOverdue
                          ? 'bg-rose-500/20 text-rose-400'
                          : isToday
                          ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-cyan-500/20 text-cyan-400'
                      }`}
                    >
                      {dueItem.type === 'loan_interest' ? (
                        <HandCoins className="w-5 h-5" />
                      ) : (
                        <Zap className="w-5 h-5" />
                      )}
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-bold text-white truncate">
                        {dueItem.title}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2 mt-0.5">
                        <span className="font-bold text-white">
                          {isPrivacyMode
                            ? '••••'
                            : formatCurrency(dueItem.amount, currency)}
                        </span>
                        <span>·</span>
                        <span
                          className={`font-semibold ${
                            isOverdue
                              ? 'text-rose-400'
                              : isToday
                              ? 'text-amber-400'
                              : 'text-slate-400'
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
                      className="btn-3d btn-3d-emerald px-3.5 py-2 rounded-xl text-xs font-bold text-slate-950 shrink-0 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Pay</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => onNavigateToTab('loans')}
                      className="btn-3d btn-3d-cyan px-3 py-2 rounded-xl text-xs font-bold text-slate-950 shrink-0"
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

      {/* Income Stream Breakdown Summary */}
      <div className="obsidian-card rounded-3xl p-5 border border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Income Streams & Investments
          </h3>
          <button
            onClick={() => onNavigateToTab('loans')}
            className="text-[11px] text-cyan-400 hover:text-cyan-300 transition"
          >
            Manage Portfolios
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="p-3 rounded-2xl bg-slate-900/60 border border-white/[0.04] text-center">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Salary</span>
            <span className="text-sm font-bold font-mono text-emerald-400 mt-1 block">
              {isPrivacyMode ? '••••' : formatCurrency(185000, currency, { compact: true })}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900/60 border border-white/[0.04] text-center">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Dividends</span>
            <span className="text-sm font-bold font-mono text-cyan-400 mt-1 block">
              {isPrivacyMode ? '••••' : formatCurrency(35000, currency, { compact: true })}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-900/60 border border-white/[0.04] text-center">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Lending Yield</span>
            <span className="text-sm font-bold font-mono text-violet-400 mt-1 block">
              {isPrivacyMode ? '••••' : formatCurrency(14000, currency, { compact: true })}
            </span>
          </div>
        </div>
      </div>

      {/* Date-wise Recent Transactions Stream */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Recent Cash Activity
          </h3>
          <button
            onClick={() => onNavigateToTab('calendar')}
            className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 transition"
          >
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            Calendar View
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="p-8 text-center obsidian-card rounded-2xl border border-white/[0.05]">
            <p className="text-xs text-slate-400">No transactions recorded yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recentTransactions.map((tx) => (
              <div
                key={tx.id}
                className="obsidian-card p-3.5 rounded-2xl border border-white/[0.05] hover:border-white/[0.12] transition flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-800/80 border border-white/[0.06] flex items-center justify-center shrink-0">
                    {getCategoryIcon(tx.category)}
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-semibold text-white truncate">
                      {tx.title}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span>{formatFriendlyDate(tx.date)}</span>
                      <span>·</span>
                      <span className="text-slate-400">{CATEGORY_LABELS[tx.category] || tx.category}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div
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
                  </div>

                  {/* Actions: Edit & Delete */}
                  <div className="flex items-center opacity-70 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => onEditTransaction(tx)}
                      className="p-1.5 text-slate-400 hover:text-cyan-400 rounded-lg hover:bg-white/[0.05] transition"
                      title="Edit"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onDeleteTransaction(tx.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-white/[0.05] transition"
                      title="Delete"
                    >
                      <Trash2 className="w-3 h-3" />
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
