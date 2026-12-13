import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  HandCoins,
  Plus,
  Briefcase,
  Landmark,
  Wallet,
  CalendarClock,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DebtRecord,
  BusinessInvestment,
  DividendRecord,
  CurrencyCode,
  DeficitAuditEntry,
} from '../types/finance';
import { formatCurrency, CATEGORY_LABELS } from '../utils/formatters';
import {
  getTodayIST,
  getCurrentMonthKeyIST,
  addMonthsToMonthKey,
  getMonthLabel,
  formatFriendlyDate,
  compareDatesDesc,
  WorkingDaysRule,
} from '../utils/dates';
import {
  calculateCashBalances,
  calculateHistoricalBalances,
  calculateSalaryReport,
  getRecurringOccurrenceStatus,
  calculateLoanMetrics,
  calculateDebtMetrics,
  calculateBusinessMetrics,
  classifyTransaction,
} from '../utils/financeEngine';
import { AppTab } from './BottomNavBar';
import { ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';

interface DashboardViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  debts: DebtRecord[];
  businesses: BusinessInvestment[];
  dividends: DividendRecord[];
  deficits: DeficitAuditEntry[];
  openingBalance?: number;
  workingDaysRule: WorkingDaysRule;
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onMarkRecurringPaid: (item: RecurringItem, actualAmount?: number, paidDate?: string, salaryPeriod?: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onNavigateToTab: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  onOpenOpeningBalanceSetup: () => void;
  onSaveDeficitAudit: (entry: Omit<DeficitAuditEntry, 'id' | 'createdAt'>) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  transactions,
  recurring,
  loans,
  debts,
  businesses,
  dividends,
  deficits,
  openingBalance,
  workingDaysRule,
  currency,
  notation,
  isPrivacyMode,
  onMarkRecurringPaid,
  onEditTransaction,
  onDeleteTransaction,
  onNavigateToTab,
  onOpenQuickAdd,
  onOpenOpeningBalanceSetup,
  onSaveDeficitAudit,
}) => {
  const currentMonthKey = getCurrentMonthKeyIST();
  const todayIST = getTodayIST();

  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey);
  const [isDeficitModalOpen, setIsDeficitModalOpen] = useState(false);
  const [fundingSource, setFundingSource] = useState<DeficitAuditEntry['fundingSource']>('savings');
  const [deficitExplanation, setDeficitExplanation] = useState('');
  const [dismissedDeficitMonth, setDismissedDeficitMonth] = useState<string | null>(null);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<Transaction | null>(null);

  // Quick bill pay modal for entering actual amount
  const [payingBill, setPayingBill] = useState<RecurringItem | null>(null);
  const [billActualAmount, setBillActualAmount] = useState('');
  const [billPayDate, setBillPayDate] = useState(todayIST);

  const [selectedYear, selectedMonth] = selectedMonthKey.split('-').map(Number);
  const isCurrentMonth = selectedMonthKey === currentMonthKey;

  const safeOpening = openingBalance ?? 0;

  // All calculations come strictly from the centralized financeEngine
  const liveCashSummary = useMemo(
    () => calculateCashBalances(transactions, safeOpening),
    [transactions, safeOpening]
  );

  const monthReport = useMemo(
    () => calculateHistoricalBalances(transactions, safeOpening, selectedYear, selectedMonth),
    [transactions, safeOpening, selectedYear, selectedMonth]
  );

  const salaryReport = useMemo(
    () =>
      calculateSalaryReport(
        transactions,
        recurring,
        selectedYear,
        selectedMonth,
        'income_period',
        workingDaysRule
      ),
    [transactions, recurring, selectedYear, selectedMonth, workingDaysRule]
  );

  const loanSummary = useMemo(
    () => calculateLoanMetrics(loans, todayIST),
    [loans, todayIST]
  );

  const debtSummary = useMemo(() => calculateDebtMetrics(debts), [debts]);

  const businessSummary = useMemo(
    () => calculateBusinessMetrics(businesses, dividends),
    [businesses, dividends]
  );

  // Upcoming / overdue recurring items & loan collections
  const obligations = useMemo(() => {
    const list: Array<{
      id: string;
      kind: 'bill' | 'salary' | 'loan_interest';
      title: string;
      expectedAmount: number;
      remainingAmount: number;
      dueDateStr: string;
      status: string;
      daysDiff: number;
      recurringItem?: RecurringItem;
    }> = [];

    for (const item of recurring) {
      if (item.status !== 'active') continue;
      const occ = getRecurringOccurrenceStatus(item, transactions, todayIST, workingDaysRule);
      if (
        occ.status === 'overdue' ||
        occ.status === 'due_today' ||
        occ.status === 'due_soon' ||
        occ.status === 'partially_paid'
      ) {
        list.push({
          id: `rec-${item.id}`,
          kind: item.type === 'income' && item.category === 'salary' ? 'salary' : 'bill',
          title: item.title,
          expectedAmount: occ.expectedAmount,
          remainingAmount: occ.remainingAmount,
          dueDateStr: occ.dueDateStr,
          status: occ.status,
          daysDiff: occ.daysDiff,
          recurringItem: item,
        });
      }
    }

    for (const ld of loanSummary.loanDetails) {
      if (
        ld.dueStatus === 'overdue' ||
        ld.dueStatus === 'due_today' ||
        ld.dueStatus === 'due_soon' ||
        ld.dueStatus === 'partially_paid'
      ) {
        list.push({
          id: `loan-${ld.loan.id}`,
          kind: 'loan_interest',
          title: `Interest: ${ld.loan.borrowerName}`,
          expectedAmount: ld.monthlyInterestExpected,
          remainingAmount: ld.interestOutstandingCurrentCycle,
          dueDateStr: ld.currentCycleDueDate,
          status: ld.dueStatus,
          daysDiff: ld.daysDiff,
        });
      }
    }

    const rank: Record<string, number> = {
      overdue: 0,
      due_today: 1,
      partially_paid: 2,
      due_soon: 3,
    };

    return list.sort((a, b) => {
      const ra = rank[a.status] ?? 9;
      const rb = rank[b.status] ?? 9;
      if (ra !== rb) return ra - rb;
      return a.daysDiff - b.daysDiff;
    });
  }, [recurring, transactions, todayIST, workingDaysRule, loanSummary.loanDetails]);

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => compareDatesDesc(a.date, b.date, a.createdAt, b.createdAt))
      .slice(0, 8);
  }, [transactions]);

  const isDeficit = monthReport.monthExpenses > monthReport.monthIncome;
  const deficitAmount = Math.max(0, monthReport.monthExpenses - monthReport.monthIncome);
  const currentMonthAudit = deficits.find((d) => d.month === selectedMonthKey);

  // End-of-month reflection prompt only for current month on or after 25th
  useEffect(() => {
    const todayDay = Number(todayIST.split('-')[2]);
    if (
      isCurrentMonth &&
      todayDay >= 25 &&
      isDeficit &&
      !currentMonthAudit &&
      dismissedDeficitMonth !== selectedMonthKey
    ) {
      setIsDeficitModalOpen(true);
    }
  }, [isCurrentMonth, todayIST, isDeficit, currentMonthAudit, dismissedDeficitMonth, selectedMonthKey]);

  const fmt = (val: number, compact = false) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation, compact });

  const displayCash = isCurrentMonth ? liveCashSummary.availableCash : monthReport.closingBalance;
  const isCashNegative = displayCash < 0;

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      {/* Month & Year Selector Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#172033] dark:text-white tracking-tight">
            Financial Overview
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
            {isCurrentMonth
              ? 'Live available cash and monthly activity'
              : `Historical snapshot for ${getMonthLabel(selectedMonthKey)}`}
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-800 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSelectedMonthKey(addMonthsToMonthKey(selectedMonthKey, -1))}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#667085] hover:text-[#172033] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedMonthKey(currentMonthKey)}
            className="px-3 h-9 rounded-lg text-xs sm:text-sm font-semibold text-[#172033] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {getMonthLabel(selectedMonthKey, true)}
          </button>
          <button
            type="button"
            onClick={() => setSelectedMonthKey(addMonthsToMonthKey(selectedMonthKey, 1))}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#667085] hover:text-[#172033] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary Hero Anchor: Available Cash Balance */}
      <SurfaceCard className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-[#667085] dark:text-slate-400">
              <span>{isCurrentMonth ? 'Available Cash Balance' : 'Month Closing Balance'}</span>
              <span aria-hidden="true">·</span>
              <span>
                Opening {fmt(isCurrentMonth ? safeOpening : monthReport.openingBalance)}
              </span>
            </div>

            <div
              className={`text-3xl sm:text-4xl font-bold font-mono-numbers tracking-tight ${
                isCashNegative
                  ? 'text-[#DC5555]'
                  : 'text-[#172033] dark:text-white'
              }`}
            >
              {fmt(displayCash)}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#667085] dark:text-slate-400 pt-0.5">
              {isCashNegative && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#DC5555]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Negative cash balance</span>
                </span>
              )}
              {openingBalance === undefined && (
                <button
                  type="button"
                  onClick={onOpenOpeningBalanceSetup}
                  className="text-[#3B82F6] hover:underline font-medium"
                >
                  Set initial opening balance
                </button>
              )}
              {liveCashSummary.invalidTransactions.length > 0 && (
                <span className="text-[#D99A32] font-medium">
                  {liveCashSummary.invalidTransactions.length} record(s) need amount/date review
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="ft-btn ft-btn-primary h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Transaction</span>
          </button>
        </div>

        {/* Monthly Income / Expenses / Net Flow Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 mt-5 border-t border-[#E7EBF0] dark:border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-[#667085] dark:text-slate-400">
              <ArrowDownRight className="w-3.5 h-3.5 text-[#159A72]" />
              <span>Income ({getMonthLabel(selectedMonthKey, true)})</span>
            </div>
            <div className="text-lg sm:text-xl font-semibold font-mono-numbers text-[#159A72]">
              {fmt(monthReport.monthIncome)}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-[#667085] dark:text-slate-400">
              <ArrowUpRight className="w-3.5 h-3.5 text-[#DC5555]" />
              <span>Expenses ({getMonthLabel(selectedMonthKey, true)})</span>
            </div>
            <div className="text-lg sm:text-xl font-semibold font-mono-numbers text-[#DC5555]">
              {fmt(monthReport.monthExpenses)}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs text-[#667085] dark:text-slate-400">Net Cash Flow</div>
            <div
              className={`text-lg sm:text-xl font-semibold font-mono-numbers ${
                monthReport.monthNetOperatingFlow >= 0
                  ? 'text-[#172033] dark:text-white'
                  : 'text-[#DC5555]'
              }`}
            >
              {monthReport.monthNetOperatingFlow > 0 && !isPrivacyMode ? '+' : ''}
              {fmt(monthReport.monthNetOperatingFlow)}
            </div>
          </div>
        </div>
      </SurfaceCard>

      {/* Deficit Alert Banner (when operating expenses exceed earned income) */}
      {isDeficit && (
        <SurfaceCard className="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-[#D99A32] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#172033] dark:text-white">
                  Monthly deficit of {fmt(deficitAmount)}
                </div>
                <p className="text-xs text-[#667085] dark:text-slate-400 mt-0.5">
                  {currentMonthAudit
                    ? `Funded via ${currentMonthAudit.fundingSource.replace('_', ' ')}: ${currentMonthAudit.explanation}`
                    : 'Expenses exceed income for this month. Record how the shortfall was covered.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDeficitModalOpen(true)}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {currentMonthAudit ? 'Edit Note' : 'Record Funding'}
            </button>
          </div>
        </SurfaceCard>
      )}

      {/* Split Column: Upcoming Activity & Expected Salary + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Top: Expected Salary & Upcoming Obligations */}
        <div className="lg:col-span-5 space-y-4">
          {/* Expected Salary Card */}
          {salaryReport.schedules.length > 0 && (
            <SurfaceCard className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                  Salary ({getMonthLabel(selectedMonthKey, true)})
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateToTab('bills')}
                  className="text-xs font-medium text-[#3B82F6] hover:underline"
                >
                  Manage
                </button>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-xs text-[#667085] dark:text-slate-400">Received</div>
                  <div className="text-lg font-semibold font-mono-numbers text-[#159A72]">
                    {fmt(salaryReport.receivedSalary)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#667085] dark:text-slate-400">Expected</div>
                  <div className="text-sm font-semibold font-mono-numbers text-[#172033] dark:text-slate-200">
                    {fmt(salaryReport.expectedSalary)}
                  </div>
                </div>
              </div>
              {salaryReport.schedules.map((s) => (
                <div
                  key={s.item.id}
                  className="pt-2.5 border-t border-[#E7EBF0] dark:border-slate-800 flex items-center justify-between text-xs gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#172033] dark:text-slate-200 truncate">
                      {s.item.title}
                    </div>
                    <div className="text-[#667085] dark:text-slate-400 mt-0.5">
                      Expected {formatFriendlyDate(s.expectedDate)}
                      {s.actualDates.length > 0 && ` · Credited ${formatFriendlyDate(s.actualDates[0])}`}
                    </div>
                  </div>
                  <span
                    className={`font-medium shrink-0 ${
                      s.status === 'paid'
                        ? 'text-[#159A72]'
                        : s.status === 'overdue'
                        ? 'text-[#DC5555]'
                        : 'text-[#D99A32]'
                    }`}
                  >
                    {s.status === 'paid'
                      ? 'Received'
                      : s.status === 'partially_paid'
                      ? 'Partial'
                      : 'Pending'}
                  </span>
                </div>
              ))}
            </SurfaceCard>
          )}

          {/* Upcoming Bills & Loan Collections */}
          <SurfaceCard className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                Upcoming & Due ({obligations.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigateToTab('bills')}
                className="text-xs font-medium text-[#3B82F6] hover:underline"
              >
                All schedules
              </button>
            </div>

            {obligations.length === 0 ? (
              <div className="py-6 text-center space-y-1.5">
                <CalendarClock className="w-6 h-6 text-[#667085] dark:text-slate-500 mx-auto" />
                <p className="text-xs text-[#667085] dark:text-slate-400">
                  No overdue or upcoming obligations due soon.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E7EBF0] dark:divide-slate-800">
                {obligations.slice(0, 5).map((item) => {
                  const isOverdue = item.status === 'overdue';
                  const isToday = item.status === 'due_today';
                  return (
                    <div
                      key={item.id}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#172033] dark:text-slate-100 truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[#667085] dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono-numbers font-medium text-[#172033] dark:text-slate-200">
                            {fmt(item.remainingAmount)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              isOverdue
                                ? 'text-[#DC5555] font-medium'
                                : isToday
                                ? 'text-[#D99A32] font-medium'
                                : ''
                            }
                          >
                            {isOverdue
                              ? `Overdue ${item.daysDiff}d`
                              : isToday
                              ? 'Due today'
                              : `Due in ${item.daysDiff}d`}
                          </span>
                        </div>
                      </div>

                      {item.recurringItem ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingBill(item.recurringItem!);
                            setBillActualAmount(String(item.remainingAmount));
                            setBillPayDate(todayIST);
                          }}
                          className="h-9 px-3 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-xs font-semibold text-[#172033] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors shrink-0"
                        >
                          {item.kind === 'salary' ? 'Credit' : 'Pay'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigateToTab('lending')}
                          className="h-9 px-3 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-xs font-semibold text-[#172033] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors shrink-0"
                        >
                          Collect
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </SurfaceCard>
        </div>

        {/* Right / Bottom: Recent Activity */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
              Recent Transactions
            </h3>
            <button
              type="button"
              onClick={() => onNavigateToTab('transactions')}
              className="text-xs font-medium text-[#3B82F6] hover:underline"
            >
              View all ({transactions.length})
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <EmptyState
              icon={<Wallet className="w-6 h-6" />}
              title="No transactions recorded"
              description="Add your first income, expense, loan, or transfer to begin tracking your cash balance."
              actionLabel="Add First Transaction"
              onAction={onOpenQuickAdd}
            />
          ) : (
            <SurfaceCard className="divide-y divide-[#E7EBF0] dark:divide-slate-800 overflow-hidden">
              {recentTransactions.map((tx) => {
                const cls = classifyTransaction(tx);
                const amountColor = cls.isTransfer
                  ? 'text-[#667085] dark:text-slate-400'
                  : cls.cashDelta >= 0
                  ? 'text-[#159A72]'
                  : 'text-[#172033] dark:text-slate-100';

                return (
                  <div
                    key={tx.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F6F8FB]/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#172033] dark:text-slate-100 truncate">
                        {tx.title}
                      </div>
                      <div className="text-xs text-[#667085] dark:text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                        <span>{formatFriendlyDate(tx.date, todayIST)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{CATEGORY_LABELS[tx.category] || tx.category}</span>
                        {tx.salaryPeriod && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Period {tx.salaryPeriod}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-sm font-mono-numbers font-semibold ${amountColor}`}>
                        {isPrivacyMode
                          ? '••••'
                          : `${cls.isTransfer ? '' : cls.cashDelta >= 0 ? '+' : '-'}${formatCurrency(
                              tx.amount,
                              currency,
                              { notation }
                            )}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="p-2 text-[#667085] hover:text-[#3B82F6] rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
                        aria-label={`Edit ${tx.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTx(tx)}
                        className="p-2 text-[#667085] hover:text-[#DC5555] rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
                        aria-label={`Delete ${tx.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </SurfaceCard>
          )}
        </div>
      </div>

      {/* Progressive Disclosure Portfolio Strip: Lending, Business, Liabilities */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigateToTab('lending')}
          className="ft-card rounded-2xl p-4 text-left hover:border-[#3B82F6]/50 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs text-[#667085] dark:text-slate-400">
            <span>Money Lent (Receivable)</span>
            <HandCoins className="w-4 h-4 text-[#172B4D] dark:text-blue-400" />
          </div>
          <div className="text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white">
            {fmt(loanSummary.totalOutstandingPrincipal)}
          </div>
          <div className="text-xs text-[#667085] dark:text-slate-400">
            Interest due this cycle: {fmt(loanSummary.totalCurrentCycleInterestOutstanding)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab('business')}
          className="ft-card rounded-2xl p-4 text-left hover:border-[#3B82F6]/50 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs text-[#667085] dark:text-slate-400">
            <span>Business Capital</span>
            <Briefcase className="w-4 h-4 text-[#172B4D] dark:text-blue-400" />
          </div>
          <div className="text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white">
            {fmt(businessSummary.netCapitalInvested)}
          </div>
          <div className="text-xs text-[#159A72]">
            Dividends received: {fmt(businessSummary.totalDividendsReceived)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab('debts')}
          className="ft-card rounded-2xl p-4 text-left hover:border-[#3B82F6]/50 transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs text-[#667085] dark:text-slate-400">
            <span>Borrowed Liabilities</span>
            <Landmark className="w-4 h-4 text-[#172B4D] dark:text-blue-400" />
          </div>
          <div className="text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white">
            {fmt(debtSummary.totalOutstandingLiability)}
          </div>
          <div className="text-xs text-[#667085] dark:text-slate-400">
            {debtSummary.activeDebtCount} active debt(s)
          </div>
        </button>
      </div>

      {/* Actual Bill Amount Entry Modal */}
      <ModalSheet
        isOpen={!!payingBill}
        onClose={() => setPayingBill(null)}
        title={payingBill?.type === 'income' ? 'Confirm Salary / Inflow' : 'Record Bill Payment'}
        subtitle={payingBill ? `Expected: ${formatCurrency(payingBill.amount, currency, { notation })}` : undefined}
        maxWidthClass="max-w-sm"
      >
        {payingBill && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = parseFloat(billActualAmount);
              if (!Number.isFinite(amt) || amt <= 0) return;
              onMarkRecurringPaid(
                payingBill,
                amt,
                billPayDate,
                payingBill.category === 'salary' ? selectedMonthKey : undefined
              );
              setPayingBill(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Actual Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={billActualAmount}
                onChange={(e) => setBillActualAmount(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-base font-mono-numbers font-semibold text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Actual Payment / Receipt Date
              </label>
              <input
                type="date"
                value={billPayDate}
                onChange={(e) => setBillPayDate(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
                required
              />
            </div>

            <button
              type="submit"
              className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm Payment</span>
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Deficit Funding Modal */}
      <ModalSheet
        isOpen={isDeficitModalOpen}
        onClose={() => {
          setDismissedDeficitMonth(selectedMonthKey);
          setIsDeficitModalOpen(false);
        }}
        title="Monthly Deficit Funding"
        subtitle={`Shortfall for ${getMonthLabel(selectedMonthKey)}: ${fmt(deficitAmount)}`}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveDeficitAudit({
              month: selectedMonthKey,
              deficitAmount,
              totalIncome: monthReport.monthIncome,
              totalExpense: monthReport.monthExpenses,
              fundingSource,
              explanation: deficitExplanation.trim() || 'Covered via contingency savings',
            });
            setIsDeficitModalOpen(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'savings', label: 'Existing Savings' },
              { id: 'credit_card', label: 'Credit Card' },
              { id: 'borrowing', label: 'Borrowing' },
              { id: 'family', label: 'Family Support' },
              { id: 'other', label: 'Other Source' },
            ].map((src) => (
              <button
                type="button"
                key={src.id}
                onClick={() => setFundingSource(src.id as DeficitAuditEntry['fundingSource'])}
                className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors ${
                  fundingSource === src.id
                    ? 'border-[#172B4D] dark:border-blue-500 bg-[#F1F5F9] dark:bg-blue-500/15 text-[#172033] dark:text-white font-semibold'
                    : 'border-[#E7EBF0] dark:border-slate-700 text-[#667085] dark:text-slate-300'
                }`}
              >
                {src.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Explanation
            </label>
            <textarea
              value={deficitExplanation}
              onChange={(e) => setDeficitExplanation(e.target.value)}
              rows={3}
              placeholder="Briefly note how the shortfall was covered..."
              className="w-full p-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6] resize-none"
              required
            />
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setDismissedDeficitMonth(selectedMonthKey);
                setIsDeficitModalOpen(false);
              }}
              className="flex-1 h-11 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs sm:text-sm font-semibold text-[#667085] dark:text-slate-300"
            >
              Later
            </button>
            <button
              type="submit"
              className="ft-btn ft-btn-primary flex-1 h-11 rounded-xl text-xs sm:text-sm font-semibold"
            >
              Save Note
            </button>
          </div>
        </form>
      </ModalSheet>

      <ConfirmDialog
        isOpen={!!confirmDeleteTx}
        title="Delete Transaction"
        message={
          confirmDeleteTx
            ? `Permanently delete "${confirmDeleteTx.title}" (${formatCurrency(
                confirmDeleteTx.amount,
                currency,
                { notation }
              )})? Cash balances will recalculate immediately.`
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
