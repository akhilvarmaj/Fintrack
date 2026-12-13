import React, { useState, useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DebtRecord,
  BusinessInvestment,
  DividendRecord,
  CurrencyCode,
} from '../types/finance';
import { formatCurrency, CATEGORY_LABELS } from '../utils/formatters';
import {
  getCurrentMonthKeyIST,
  addMonthsToMonthKey,
  getMonthLabel,
  getTodayIST,
  WorkingDaysRule,
} from '../utils/dates';
import {
  calculateCashBalances,
  calculateHistoricalBalances,
  calculateSalaryReport,
  calculateLoanMetrics,
  calculateDebtMetrics,
  calculateBusinessMetrics,
  classifyTransaction,
} from '../utils/financeEngine';
import { EmptyState, SurfaceCard } from './ui/Primitives';

interface ReportsViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  debts: DebtRecord[];
  businesses: BusinessInvestment[];
  dividends: DividendRecord[];
  openingBalance?: number;
  workingDaysRule: WorkingDaysRule;
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  recurring,
  loans,
  debts,
  businesses,
  dividends,
  openingBalance = 0,
  workingDaysRule,
  currency,
  notation,
  isPrivacyMode,
}) => {
  const currentMonthKey = getCurrentMonthKeyIST();
  const todayIST = getTodayIST();

  const [monthsRange, setMonthsRange] = useState<6 | 12>(6);
  const [salaryReportMode, setSalaryReportMode] = useState<'cash_flow' | 'income_period'>('cash_flow');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey);

  const monthSeries = useMemo(() => {
    const keys: string[] = [];
    for (let i = monthsRange - 1; i >= 0; i--) {
      keys.push(addMonthsToMonthKey(currentMonthKey, -i));
    }
    return keys.map((mk) => {
      const [y, m] = mk.split('-').map(Number);
      const report = calculateHistoricalBalances(transactions, openingBalance, y, m);
      return {
        ...report,
        shortLabel: getMonthLabel(mk, true).split(' ')[0],
      };
    });
  }, [transactions, openingBalance, monthsRange, currentMonthKey]);

  const cashSummary = useMemo(
    () => calculateCashBalances(transactions, openingBalance),
    [transactions, openingBalance]
  );

  const loanSummary = useMemo(() => calculateLoanMetrics(loans, todayIST), [loans, todayIST]);
  const debtSummary = useMemo(() => calculateDebtMetrics(debts), [debts]);
  const businessSummary = useMemo(
    () => calculateBusinessMetrics(businesses, dividends),
    [businesses, dividends]
  );

  const [selY, selM] = selectedMonthKey.split('-').map(Number);
  const salaryComparison = useMemo(
    () =>
      calculateSalaryReport(
        transactions,
        recurring,
        selY,
        selM,
        salaryReportMode,
        workingDaysRule
      ),
    [transactions, recurring, selY, selM, salaryReportMode, workingDaysRule]
  );

  // Category Breakdowns for selected month (or all months in range)
  const { expenseCategories, incomeCategories, totalMonthExpenses, totalMonthIncome } = useMemo(() => {
    const expMap = new Map<string, number>();
    const incMap = new Map<string, number>();
    let totExp = 0;
    let totInc = 0;

    for (const tx of transactions) {
      if (!tx.date.startsWith(selectedMonthKey)) continue;
      const cls = classifyTransaction(tx);
      if (!cls.isValid) continue;

      if (cls.isExpenseReportable) {
        expMap.set(tx.category, (expMap.get(tx.category) || 0) + tx.amount);
        totExp += tx.amount;
      } else if (cls.isIncomeReportable) {
        incMap.set(tx.category, (incMap.get(tx.category) || 0) + tx.amount);
        totInc += tx.amount;
      }
    }

    const sortEntries = (m: Map<string, number>) =>
      Array.from(m.entries())
        .map(([cat, amount]) => ({
          category: cat,
          label: CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS] || cat,
          amount,
        }))
        .sort((a, b) => b.amount - a.amount);

    return {
      expenseCategories: sortEntries(expMap),
      incomeCategories: sortEntries(incMap),
      totalMonthExpenses: totExp,
      totalMonthIncome: totInc,
    };
  }, [transactions, selectedMonthKey]);

  const fmt = (val: number, compact = false) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation, compact });

  const maxFlowValue = Math.max(
    1,
    ...monthSeries.map((m) => Math.max(m.monthIncome, m.monthExpenses))
  );

  const minBalance = Math.min(0, ...monthSeries.map((m) => m.closingBalance));
  const maxBalance = Math.max(1, ...monthSeries.map((m) => m.closingBalance));
  const balanceSpan = Math.max(1, maxBalance - minBalance);

  if (transactions.length === 0 && loans.length === 0 && debts.length === 0) {
    return (
      <div className="space-y-4 pb-24 lg:pb-10">
        <h2 className="text-xl sm:text-2xl font-semibold text-[#172033] dark:text-white">
          Reports & Analytics
        </h2>
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="No financial data to report yet"
          description="Once you record transactions, loans, or business entries, reconciled charts and breakdowns will appear here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      {/* Header & Range Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#172033] dark:text-white">
            Reports & Reconciliation
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
            Powered by centralized ledger accounting
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedMonthKey}
            onChange={(e) => setSelectedMonthKey(e.target.value)}
            aria-label="Select report month"
            className="h-9 px-3 bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-800 rounded-xl text-xs font-semibold text-[#172033] dark:text-white"
          >
            {monthSeries.map((m) => (
              <option key={m.monthKey} value={m.monthKey}>
                {getMonthLabel(m.monthKey, true)}
              </option>
            ))}
          </select>

          <div className="flex items-center p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setMonthsRange(6)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                monthsRange === 6
                  ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              6M
            </button>
            <button
              type="button"
              onClick={() => setMonthsRange(12)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                monthsRange === 12
                  ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              12M
            </button>
          </div>
        </div>
      </div>

      {/* 1. Cash Reconciliation Equation */}
      <SurfaceCard className="p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
          Cash Balance Reconciliation (All Time)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <div className="text-xs text-[#667085] dark:text-slate-400">Opening Balance</div>
            <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white mt-0.5">
              {fmt(cashSummary.openingBalance)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#667085] dark:text-slate-400">+ Cash Inflows</div>
            <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#159A72] mt-0.5">
              {fmt(cashSummary.cashInflows)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#667085] dark:text-slate-400">- Cash Outflows</div>
            <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#DC5555] mt-0.5">
              {fmt(cashSummary.cashOutflows)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#667085] dark:text-slate-400">= Available Cash</div>
            <div
              className={`text-base sm:text-lg font-bold font-mono-numbers mt-0.5 ${
                cashSummary.availableCash < 0
                  ? 'text-[#DC5555]'
                  : 'text-[#172033] dark:text-white'
              }`}
            >
              {fmt(cashSummary.availableCash)}
            </div>
          </div>
        </div>
      </SurfaceCard>

      {/* 2. Charts Grid: Income vs Expenses & Closing Balance Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Income vs Expenses Bar Chart */}
        <SurfaceCard className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                Monthly Income vs Expenses
              </h3>
              <p className="text-xs text-[#667085] dark:text-slate-400">
                Excludes loan principal and capital transfers
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 text-[#159A72] font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#159A72]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1 text-[#DC5555] font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#DC5555]" />
                Expenses
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 sm:grid-cols-6 gap-2 items-end h-44 pt-4 border-b border-[#E7EBF0] dark:border-slate-800 pb-2">
            {monthSeries.slice(-6).map((m) => {
              const incH = Math.round((m.monthIncome / maxFlowValue) * 100);
              const expH = Math.round((m.monthExpenses / maxFlowValue) * 100);
              return (
                <div key={m.monthKey} className="flex flex-col items-center h-full justify-end gap-1.5">
                  <div className="flex items-end gap-1 h-32 w-full justify-center">
                    <div
                      className="w-3 sm:w-4 rounded-t-sm bg-[#159A72] transition-all"
                      style={{ height: `${Math.max(2, incH)}%` }}
                      title={`Income: ${fmt(m.monthIncome)}`}
                    />
                    <div
                      className="w-3 sm:w-4 rounded-t-sm bg-[#DC5555] transition-all"
                      style={{ height: `${Math.max(2, expH)}%` }}
                      title={`Expenses: ${fmt(m.monthExpenses)}`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#667085] dark:text-slate-400">
                    {m.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div>
              <span className="text-[#667085] dark:text-slate-400">Selected ({getMonthLabel(selectedMonthKey, true)}) Income: </span>
              <span className="font-mono-numbers font-semibold text-[#159A72]">
                {fmt(totalMonthIncome)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[#667085] dark:text-slate-400">Expenses: </span>
              <span className="font-mono-numbers font-semibold text-[#DC5555]">
                {fmt(totalMonthExpenses)}
              </span>
            </div>
          </div>
        </SurfaceCard>

        {/* Monthly Closing Cash Balance Trend */}
        <SurfaceCard className="p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
              Monthly Closing Balance Trend
            </h3>
            <p className="text-xs text-[#667085] dark:text-slate-400">
              End-of-month available cash position ({monthsRange} months)
            </p>
          </div>

          <div className="w-full h-44">
            <svg viewBox="0 0 360 140" className="w-full h-full overflow-visible" role="img" aria-label="Closing cash balance trend">
              {/* Zero line */}
              {minBalance < 0 && (
                <line
                  x1="12"
                  x2="348"
                  y1={120 - ((0 - minBalance) / balanceSpan) * 100}
                  y2={120 - ((0 - minBalance) / balanceSpan) * 100}
                  stroke="#DC5555"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}
              {/* Polyline */}
              <polyline
                fill="none"
                stroke="#3B82F6"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={monthSeries
                  .map((m, idx) => {
                    const x =
                      monthSeries.length === 1
                        ? 180
                        : 18 + (idx / (monthSeries.length - 1)) * 324;
                    const y = 115 - ((m.closingBalance - minBalance) / balanceSpan) * 95;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />
              {monthSeries.map((m, idx) => {
                const x =
                  monthSeries.length === 1
                    ? 180
                    : 18 + (idx / (monthSeries.length - 1)) * 324;
                const y = 115 - ((m.closingBalance - minBalance) / balanceSpan) * 95;
                return (
                  <g key={m.monthKey}>
                    <circle
                      cx={x}
                      cy={y}
                      r="4"
                      fill={m.closingBalance < 0 ? '#DC5555' : '#172B4D'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <text
                      x={x}
                      y="135"
                      textAnchor="middle"
                      fontSize="10"
                      fill="#667085"
                    >
                      {m.shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </SurfaceCard>
      </div>

      {/* 3. Expense & Income Category Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard className="p-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
            Expense Breakdown · {getMonthLabel(selectedMonthKey, true)}
          </h3>
          {expenseCategories.length === 0 ? (
            <p className="text-xs text-[#667085] dark:text-slate-400 py-4">
              No operating expenses recorded for this month.
            </p>
          ) : (
            <div className="space-y-3">
              {expenseCategories.map((c) => {
                const pct = totalMonthExpenses > 0 ? Math.round((c.amount / totalMonthExpenses) * 100) : 0;
                return (
                  <div key={c.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#172033] dark:text-slate-200">
                        {c.label}
                      </span>
                      <span className="font-mono-numbers text-[#172033] dark:text-slate-200">
                        {fmt(c.amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#F1F5F9] dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-[#DC5555] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
            Income Sources · {getMonthLabel(selectedMonthKey, true)}
          </h3>
          {incomeCategories.length === 0 ? (
            <p className="text-xs text-[#667085] dark:text-slate-400 py-4">
              No earned income recorded for this month.
            </p>
          ) : (
            <div className="space-y-3">
              {incomeCategories.map((c) => {
                const pct = totalMonthIncome > 0 ? Math.round((c.amount / totalMonthIncome) * 100) : 0;
                return (
                  <div key={c.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#172033] dark:text-slate-200">
                        {c.label}
                      </span>
                      <span className="font-mono-numbers text-[#159A72]">
                        {fmt(c.amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#F1F5F9] dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-[#159A72] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>
      </div>

      {/* 4. Salary Reporting View Toggle + Portfolio Position */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard className="p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
              Salary Reporting · {getMonthLabel(selectedMonthKey, true)}
            </h3>
            <div className="flex items-center p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setSalaryReportMode('cash_flow')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  salaryReportMode === 'cash_flow'
                    ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                    : 'text-[#667085] dark:text-slate-400'
                }`}
              >
                Cash Receipt
              </button>
              <button
                type="button"
                onClick={() => setSalaryReportMode('income_period')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  salaryReportMode === 'income_period'
                    ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                    : 'text-[#667085] dark:text-slate-400'
                }`}
              >
                Earned Period
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <div className="text-xs text-[#667085] dark:text-slate-400">Expected</div>
              <div className="text-sm font-semibold font-mono-numbers text-[#172033] dark:text-white mt-0.5">
                {fmt(salaryComparison.expectedSalary)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#667085] dark:text-slate-400">Received</div>
              <div className="text-sm font-semibold font-mono-numbers text-[#159A72] mt-0.5">
                {fmt(salaryComparison.receivedSalary)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#667085] dark:text-slate-400">Pending</div>
              <div className="text-sm font-semibold font-mono-numbers text-[#D99A32] mt-0.5">
                {fmt(salaryComparison.pendingSalary)}
              </div>
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
            Assets & Liabilities Summary
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[#667085] dark:text-slate-400 block">Loan Principal Receivable</span>
              <span className="text-sm font-semibold font-mono-numbers text-[#172033] dark:text-white">
                {fmt(loanSummary.totalOutstandingPrincipal)}
              </span>
            </div>
            <div>
              <span className="text-[#667085] dark:text-slate-400 block">Loan Interest Earned (All Time)</span>
              <span className="text-sm font-semibold font-mono-numbers text-[#159A72]">
                {fmt(loanSummary.totalInterestReceivedAllTime)}
              </span>
            </div>
            <div>
              <span className="text-[#667085] dark:text-slate-400 block">Net Business Capital</span>
              <span className="text-sm font-semibold font-mono-numbers text-[#172033] dark:text-white">
                {fmt(businessSummary.netCapitalInvested)}
              </span>
            </div>
            <div>
              <span className="text-[#667085] dark:text-slate-400 block">Outstanding Debt Liability</span>
              <span className="text-sm font-semibold font-mono-numbers text-[#DC5555]">
                {fmt(debtSummary.totalOutstandingLiability)}
              </span>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
};
