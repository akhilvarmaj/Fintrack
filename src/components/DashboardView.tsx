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
  Wallet,
  AlertCircle,
  Pencil,
  ArrowRight,
  ShieldCheck,
  ArrowDownLeft,
  Receipt,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DebtRecord,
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
import {
  getMonthlyOpeningBalances,
  setMonthlyOpeningBalance,
} from '../utils/storage';

interface DashboardViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  debts?: DebtRecord[];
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
  debts = [],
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

  // Opening Cash Reconciliation Modal
  const [isReconcileModalOpen, setIsReconcileModalOpen] = useState(false);
  const [manualCashInput, setManualCashInput] = useState('');
  const [openingBalancesVersion, setOpeningBalancesVersion] = useState(0);

  // 72-Hour Liquidity Shortfall Warning Modal State
  const [isShortfallModalOpen, setIsShortfallModalOpen] = useState(false);
  const [hasDismissedShortfallModal, setHasDismissedShortfallModal] = useState(false);

  // Financial Domain Calculation Engine (20-Year Accounting Standard)
  const financialData = useMemo(() => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1; // 1-12
    const currentMonthKey = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

    // Current Month Last Working Day
    const currentLWD = getLastWorkingDayOfMonth(currentYear, currentMonth - 1);
    const currentLWDStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(
      currentLWD.dayNum
    ).padStart(2, '0')}`;

    // Previous Month Details
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
    const prevMonthKey = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
    const prevLWD = getLastWorkingDayOfMonth(prevYear, prevMonth - 1);
    const prevLWDStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(
      prevLWD.dayNum
    ).padStart(2, '0')}`;

    // 1. Calculate Unspent Cash Rolled Over from Previous Months
    let cumulativePriorInflows = 0;
    let cumulativePriorExpenses = 0;

    transactions.forEach((tx) => {
      if (tx.date < `${currentMonthKey}-01`) {
        if (tx.type === 'income') cumulativePriorInflows += tx.amount;
        if (tx.type === 'expense') cumulativePriorExpenses += tx.amount;
      }
    });

    const calculatedPriorCash = Math.max(0, cumulativePriorInflows - cumulativePriorExpenses);
    const manualBalances = getMonthlyOpeningBalances();
    const unspentPriorCash =
      manualBalances[currentMonthKey] !== undefined
        ? manualBalances[currentMonthKey]
        : calculatedPriorCash;

    // 2. Month-End Salary Rollover: Salary credited on last working day of last month belongs to THIS month
    let lastMonthSalaryRollover = 0;
    const priorSalaryTx = transactions.find(
      (tx) => tx.date === prevLWDStr && tx.category === 'salary'
    );
    if (priorSalaryTx) {
      lastMonthSalaryRollover = priorSalaryTx.amount;
    } else {
      // Check active recurring salary items
      const recSalary = recurring.find(
        (r) => r.category === 'salary' && r.isLastWorkingDay && r.status === 'active'
      );
      if (recSalary) {
        lastMonthSalaryRollover = recSalary.amount;
      }
    }

    // 3. Current Month Inflows & Outflows
    let currentMonthInflow = 0;
    let currentMonthExpense = 0;
    let monthEndSalaryPreservedForNextMonth = 0;

    transactions.forEach((tx) => {
      if (tx.date.startsWith(currentMonthKey)) {
        if (tx.type === 'income') {
          // If credited on last working day and category is salary, preserve for next month!
          if (tx.date === currentLWDStr && tx.category === 'salary') {
            monthEndSalaryPreservedForNextMonth += tx.amount;
          } else {
            currentMonthInflow += tx.amount;
          }
        }
        if (tx.type === 'expense') {
          currentMonthExpense += tx.amount;
        }
      }
    });

    // Starting Operating Pool = Leftover Cash from Prior Month + Last Month Salary Rollover
    const startingOperatingPool = unspentPriorCash + lastMonthSalaryRollover;
    const totalOperatingFundsAvailable = startingOperatingPool + currentMonthInflow;
    const netLiquidBalance = totalOperatingFundsAvailable - currentMonthExpense;

    // 4. Urgent Dues (Overdue or Due Today)
    const urgent: Array<{
      id: string;
      title: string;
      amount: number;
      dueStatus: ReturnType<typeof getMonthlyDueStatus>;
      type: 'recurring' | 'loan_interest' | 'debt_repayment';
      rawItem: RecurringItem | LoanRecord | DebtRecord;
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

    loans.forEach((loan) => {
      if (loan.status === 'active') {
        const hasPaidThisMonth = loan.repaymentHistory.some(
          (r) => r.type === 'interest' && r.date.startsWith(currentMonthKey)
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

    // Scan Debts (Money Borrowed) for Urgent Repayment & Overdue Warnings
    debts.forEach((debt) => {
      if (debt.status !== 'settled' && debt.remainingBalance > 0) {
        const todayMs = new Date(today.toISOString().split('T')[0]).getTime();
        const dueMs = new Date(debt.dueDate).getTime();
        const daysDiff = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));
        const isOverdue = daysDiff < 0;
        const isTodayDue = daysDiff === 0;
        const isDueSoon = daysDiff > 0 && daysDiff <= 3;

        if (isOverdue || isTodayDue || isDueSoon) {
          urgent.push({
            id: `urgent-debt-${debt.id}`,
            title: `Return to ${debt.lenderName}`,
            amount: debt.remainingBalance,
            dueStatus: {
              status: isOverdue ? 'overdue' : isTodayDue ? 'due_today' : 'due_soon',
              daysDiff,
              dueDateStr: debt.dueDate,
            },
            type: 'debt_repayment',
            rawItem: debt,
          });
        }
      }
    });

    urgent.sort((a, b) => {
      if (a.dueStatus.status === 'overdue' && b.dueStatus.status !== 'overdue') return -1;
      if (b.dueStatus.status === 'overdue' && a.dueStatus.status !== 'overdue') return 1;
      return a.dueStatus.daysDiff - b.dueStatus.daysDiff;
    });

    // 5. 72-Hour (Next 3 Days) Liquidity Guard Calculation
    const next3DaysDues: Array<{
      id: string;
      title: string;
      amount: number;
      dueDateStr: string;
      dueDay: number;
      daysDiff: number;
      type: 'recurring' | 'loan_interest' | 'debt_repayment';
      rawItem: RecurringItem | LoanRecord | DebtRecord;
    }> = [];

    const windowDates: string[] = [];
    for (let i = 0; i <= 3; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      windowDates.push(d.toISOString().split('T')[0]);
    }

    recurring.forEach((item) => {
      if (item.status === 'active' && item.type === 'expense') {
        const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate, item.isLastWorkingDay);
        if (due.status !== 'paid' && windowDates.includes(due.dueDateStr)) {
          next3DaysDues.push({
            id: item.id,
            title: item.title,
            amount: item.amount,
            dueDateStr: due.dueDateStr,
            dueDay: item.dueDay,
            daysDiff: due.daysDiff,
            type: 'recurring',
            rawItem: item,
          });
        }
      }
    });

    debts.forEach((debt) => {
      if (debt.status !== 'settled' && debt.remainingBalance > 0) {
        const todayMs = new Date(today.toISOString().split('T')[0]).getTime();
        const dueMs = new Date(debt.dueDate).getTime();
        const daysDiff = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));
        if (windowDates.includes(debt.dueDate) || debt.dueDate < windowDates[0]) {
          next3DaysDues.push({
            id: `3day-debt-${debt.id}`,
            title: `Debt Return: ${debt.lenderName}`,
            amount: debt.remainingBalance,
            dueDateStr: debt.dueDate,
            dueDay: new Date(debt.dueDate).getDate(),
            daysDiff,
            type: 'debt_repayment',
            rawItem: debt,
          });
        }
      }
    });

    const total3DayDeductions = next3DaysDues.reduce((s, d) => s + d.amount, 0);
    const hasLiquidityShortfall =
      total3DayDeductions > 0 && total3DayDeductions > Math.max(0, netLiquidBalance);
    const liquidityShortfallDeficit = Math.max(0, total3DayDeductions - netLiquidBalance);

    return {
      currentMonthKey,
      unspentPriorCash,
      lastMonthSalaryRollover,
      startingOperatingPool,
      currentMonthInflow,
      currentMonthExpense,
      monthEndSalaryPreservedForNextMonth,
      netLiquidBalance,
      urgentDues: urgent,
      next3DaysDues,
      total3DayDeductions,
      hasLiquidityShortfall,
      liquidityShortfallDeficit,
    };
  }, [transactions, recurring, loans, debts, openingBalancesVersion]);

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
      debtItem?: DebtRecord;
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

    // Map Debts (Money Borrowed that must be returned this month or overdue)
    debts.forEach((debt) => {
      if (debt.status !== 'settled' && debt.remainingBalance > 0) {
        if (debt.dueDate.startsWith(currentMonthPrefix) || debt.dueDate < currentMonthPrefix) {
          const diffMs = new Date(debt.dueDate).getTime() - today.getTime();
          const daysDiff = Math.round(diffMs / (1000 * 60 * 60 * 24));
          const isOverdue = daysDiff < 0;
          const isToday = daysDiff === 0;

          items.push({
            id: `debt-${debt.id}`,
            title: `Return to ${debt.lenderName}`,
            amount: debt.remainingBalance,
            dueDay: new Date(debt.dueDate).getDate(),
            dueDateStr: debt.dueDate,
            type: 'expense',
            category: 'other',
            dueStatus: {
              status: isOverdue ? 'overdue' : isToday ? 'due_today' : 'due_soon',
              daysDiff,
              dueDateStr: debt.dueDate,
            },
            debtItem: debt,
          });
        }
      }
    });

    items.sort((a, b) => a.dueDay - b.dueDay);
    return items;
  }, [recurring, loans, debts]);

  // Auto Trigger 72-Hour Liquidity Shortfall Warning Popup when funds are inadequate
  useEffect(() => {
    if (financialData.hasLiquidityShortfall && !hasDismissedShortfallModal) {
      setIsShortfallModalOpen(true);
    }
  }, [financialData.hasLiquidityShortfall, hasDismissedShortfallModal]);

  const handlePayClick = (item: RecurringItem) => {
    onMarkRecurringPaid(item);
    try {
      confetti({ particleCount: 30, spread: 60, colors: ['#10B981', '#06B6D4'] });
    } catch {}
  };

  const handleSaveOpeningCashReconciliation = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(manualCashInput);
    if (!isNaN(amt) && amt >= 0) {
      setMonthlyOpeningBalance(financialData.currentMonthKey, amt);
      setOpeningBalancesVersion((v) => v + 1);
      setIsReconcileModalOpen(false);
    }
  };

  const currentMonthAudit = deficits.find((d) => d.month === financialData.currentMonthKey);
  const isDeficit = financialData.currentMonthExpense > financialData.startingOperatingPool + financialData.currentMonthInflow;
  const deficitAmount = Math.max(0, financialData.currentMonthExpense - (financialData.startingOperatingPool + financialData.currentMonthInflow));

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
      {/* 72-Hour Liquidity Shortfall Persistent Warning Banner */}
      {financialData.hasLiquidityShortfall && (
        <div className="p-4 sm:p-5 rounded-3xl bg-rose-500/10 dark:bg-rose-950/30 border-2 border-rose-500/40 space-y-3 shadow-lg animate-pulse">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                  <span>72-Hour Liquidity Alert: Deficit of</span>
                  <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-900/50 px-2 py-0.5 rounded-md">
                    {formatCurrency(financialData.liquidityShortfallDeficit, currency)}
                  </span>
                </h4>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  Total deductions of <span className="font-bold">{formatCurrency(financialData.total3DayDeductions, currency)}</span> are due in the next 3 days across {financialData.next3DaysDues.length} commitments, but your available liquid balance is only <span className="font-bold">{formatCurrency(financialData.netLiquidBalance, currency)}</span>.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsShortfallModalOpen(true)}
              className="btn-3d btn-3d-rose px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold shrink-0"
            >
              Resolve Shortfall
            </button>
          </div>
        </div>
      )}

      {/* Hero Financial Health & Starting Liquidity OS Card */}
      <div className="app-card rounded-3xl p-6 sm:p-7 relative overflow-hidden shadow-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Liquid Funds Available
            </span>
            <button
              onClick={() => {
                setManualCashInput(String(financialData.unspentPriorCash));
                setIsReconcileModalOpen(true);
              }}
              className="text-[11px] text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1 font-semibold"
              title="Adjust exact physical cash rollover from last month"
            >
              <Pencil className="w-3 h-3" />
              <span>Reconcile Cash</span>
            </button>
          </div>
          <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
            {new Date().toLocaleString('default', { month: 'short', year: 'numeric' })}
          </span>
        </div>

        {/* Big Net Liquid Balance */}
        <div className="my-2">
          <div className="text-3xl sm:text-5xl font-extrabold font-mono text-slate-900 dark:text-white tracking-tight flex items-baseline gap-1">
            {isPrivacyMode ? (
              <span className="text-slate-400 tracking-widest text-3xl">••••••••</span>
            ) : (
              formatCurrency(financialData.netLiquidBalance, currency, { notation: 'indian' })
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                financialData.netLiquidBalance >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            {financialData.netLiquidBalance >= 0
              ? 'Healthy liquid cashflow on hand'
              : 'Deficit recorded — additional funding needed'}
          </p>
        </div>

        {/* Prior Month Rollover & Starting Capital Breakdown Pill */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 mt-4 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold">
              <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Prior Month Cash Carry-Forward:</span>
            </div>
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {isPrivacyMode ? '••••' : formatCurrency(financialData.unspentPriorCash, currency)}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold">
              <Briefcase className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Last Month-End Salary Rollover:</span>
            </div>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
              +{isPrivacyMode ? '••••' : formatCurrency(financialData.lastMonthSalaryRollover, currency)}
            </span>
          </div>

          {financialData.monthEndSalaryPreservedForNextMonth > 0 && (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-cyan-700 dark:text-cyan-300 font-semibold text-[11px]">
              <span>💡 Salary credited on last working day:</span>
              <span className="font-mono">
                {formatCurrency(financialData.monthEndSalaryPreservedForNextMonth, currency)} (Preserved for Next Month)
              </span>
            </div>
          )}
        </div>

        {/* Inflow vs Outflow Mini Pillars */}
        <div className="grid grid-cols-2 gap-3.5 pt-4 border-t border-slate-200 dark:border-slate-800 mt-4">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              <ArrowDownRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Total Available Pool</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {isPrivacyMode
                ? '••••••'
                : formatCurrency(
                    financialData.startingOperatingPool + financialData.currentMonthInflow,
                    currency,
                    { compact: true }
                  )}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>Month Outflows</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
              {isPrivacyMode
                ? '••••••'
                : formatCurrency(financialData.currentMonthExpense, currency, { compact: true })}
            </div>
          </div>
        </div>

        {/* 72-Hour Guard Status Bar */}
        <div className="pt-3.5 mt-3.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                financialData.hasLiquidityShortfall
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200'
              }`}
            >
              {financialData.hasLiquidityShortfall ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>Next 3 Days: {formatCurrency(financialData.total3DayDeductions, currency)} Due</span>
            </span>

            <button
              onClick={() => onNavigateToTab('calendar')}
              className="px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 text-xs font-bold flex items-center gap-1 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Schedule</span>
            </button>
          </div>

          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {allMonthlyCommitments.length} commitments this cycle
          </span>
        </div>
      </div>

      {/* 72-Hour Liquidity Shortfall Modal */}
      {isShortfallModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="w-full max-w-md app-card rounded-3xl p-6 shadow-2xl flex flex-col max-h-[92vh] border-2 border-rose-500/40">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    72-Hour Liquidity Deficit Alert
                  </h3>
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                    Action required to avoid missed bill payments
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setHasDismissedShortfallModal(true);
                  setIsShortfallModalOpen(false);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-4 overflow-y-auto no-scrollbar">
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 space-y-2 text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-600 dark:text-slate-400">Deductions in next 3 days:</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400 text-sm">
                    {formatCurrency(financialData.total3DayDeductions, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-600 dark:text-slate-400">Available Liquid Funds:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                    {formatCurrency(financialData.netLiquidBalance, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-rose-200 dark:border-rose-900/40 font-bold text-rose-700 dark:text-rose-300">
                  <span>Net Shortfall Deficit:</span>
                  <span className="font-mono text-base">
                    -{formatCurrency(financialData.liquidityShortfallDeficit, currency)}
                  </span>
                </div>
              </div>

              {/* Itemized List of 3-Day Commitments */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                  Commitments Due in 72 Hours ({financialData.next3DaysDues.length})
                </h4>
                <div className="space-y-2">
                  {financialData.next3DaysDues.map((due) => (
                    <div
                      key={due.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white block">
                          {due.title}
                        </span>
                        <span className="text-slate-500 font-mono">
                          Due {due.daysDiff === 0 ? 'Today!' : `in ${due.daysDiff} days`} ({due.dueDateStr})
                        </span>
                      </div>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400 text-sm">
                        -{formatCurrency(due.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsShortfallModalOpen(false);
                    onOpenQuickAdd();
                  }}
                  className="btn-3d btn-3d-emerald w-full py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Log Capital Inflow / Top Up Balance</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsShortfallModalOpen(false);
                    onNavigateToTab('bills');
                  }}
                  className="btn-3d btn-3d-amber w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-4 h-4" />
                  <span>Manage Bills & Adjust Due Dates</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Opening Cash Reconciliation Modal */}
      {isReconcileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Reconcile Opening Cash
              </h3>
              <button
                onClick={() => setIsReconcileModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOpeningCashReconciliation} className="pt-4 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Enter your physical cash in hand / bank balance carried over from last month into this cycle.
              </p>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Opening Cash Amount ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  value={manualCashInput}
                  onChange={(e) => setManualCashInput(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>Update Opening Cash</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Urgent Reminders / Automated Payment Alerts */}
      {financialData.urgentDues.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Action Required ({financialData.urgentDues.length} Pending)
            </h3>
            <button
              onClick={() => onNavigateToTab('bills')}
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
            >
              View all bills
            </button>
          </div>

          <div className="space-y-2.5">
            {financialData.urgentDues.map((dueItem) => {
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
                      ) : dueItem.type === 'debt_repayment' ? (
                        <ArrowDownLeft className="w-6 h-6 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <Zap className="w-6 h-6" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {dueItem.title}
                      </div>
                      <div className="text-xs font-mono text-slate-600 dark:text-slate-400 flex items-center gap-2 mt-1 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                          {isPrivacyMode
                            ? '••••'
                            : formatCurrency(dueItem.amount, currency)}
                        </span>
                        <span>·</span>
                        <span
                          className={`font-semibold whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded ${
                            isOverdue
                              ? 'text-rose-700 bg-rose-100 dark:bg-rose-900/40 dark:text-rose-300'
                              : isToday
                              ? 'text-amber-700 bg-amber-100 dark:bg-amber-900/40 dark:text-amber-300'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {isOverdue
                            ? `Overdue by ${Math.abs(dueItem.dueStatus.daysDiff)}d`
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
                  ) : dueItem.type === 'debt_repayment' ? (
                    <button
                      onClick={() => onNavigateToTab('loans')}
                      className="btn-3d btn-3d-rose px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5"
                    >
                      <Receipt className="w-4 h-4" />
                      <span>Return</span>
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

                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5 flex-wrap">
                          <span>{item.title}</span>
                          {item.isSalary && (
                            <span className="text-[10px] bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.2 rounded font-semibold whitespace-nowrap">
                              Last Working Day
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                          <span
                            className={`whitespace-nowrap shrink-0 ${
                              item.type === 'expense'
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            }`}
                          >
                            {item.type === 'expense' ? 'Scheduled Expense' : 'Scheduled Inflow'}
                          </span>
                          <span>·</span>
                          <span
                            className={`font-semibold whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded ${
                              isPaid
                                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                                : isOverdue
                                ? 'text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/40'
                                : isToday
                                ? 'text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/40'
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
                          className={`text-sm sm:text-base font-mono font-bold whitespace-nowrap ${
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
                        <div className="text-[10px] text-slate-500 whitespace-nowrap">
                          {formatFriendlyDate(item.dueDateStr)}
                        </div>
                      </div>

                      {!isPaid && item.rawItem && (
                        <button
                          onClick={() => handlePayClick(item.rawItem!)}
                          className="btn-3d btn-3d-emerald px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Pay</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Recent Activity Log */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Recent Audit Log ({transactions.length})
          </h3>
          <button
            onClick={onOpenQuickAdd}
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Transaction</span>
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="app-card p-8 rounded-3xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <DollarSign className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Clean Ledger: No transactions recorded yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Tap + below to record your first salary credit, rent payment, or expense.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {recentTransactions.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <div
                  key={tx.id}
                  className="app-card p-3.5 sm:p-4 rounded-2xl flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        isIncome
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {getCategoryIcon(tx.category)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {tx.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                        <span>{formatFriendlyDate(tx.date)}</span>
                        <span>·</span>
                        <span className="capitalize">{CATEGORY_LABELS[tx.category] || tx.category}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono font-bold text-sm sm:text-base whitespace-nowrap ${
                        isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isPrivacyMode
                        ? '••••'
                        : `${isIncome ? '+' : '-'}${formatCurrency(tx.amount, currency)}`}
                    </span>
                    <button
                      onClick={() => onEditTransaction(tx)}
                      className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteTransaction(tx.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
