import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { BarChart3, ChevronLeft, ChevronRight, ArrowUpRight, Calendar, TrendingUp } from 'lucide-react';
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
import {
  CompositionBar,
  RadialDial,
  SegmentedTabs,
  TactileSlider,
} from './ui/InteractiveControls';

interface ReportsViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  debts: DebtRecord[];
  businesses: BusinessInvestment[];
  dividends: DividendRecord[];
  openingBalance?: number;
  openingBalances?: Record<string, number>;
  workingDaysRule: WorkingDaysRule;
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
}

const CHART_COLORS = ['#0B1F3B', '#C9A24E', '#334155', '#94A3B8', '#16A34A', '#DC2626'];

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  recurring,
  loans,
  debts,
  businesses,
  dividends,
  openingBalance = 0,
  openingBalances,
  workingDaysRule,
  currency,
  notation,
  isPrivacyMode,
}) => {
  const currentMonthKey = getCurrentMonthKeyIST();
  const todayIST = getTodayIST();

  const [reportSection, setReportSection] = useState<'cashflow' | 'income_expense' | 'loans' | 'salary'>('cashflow');
  const [monthsRange, setMonthsRange] = useState<number>(6);
  const [salaryReportMode, setSalaryReportMode] = useState<'income_period' | 'cash_flow'>('income_period');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey);
  const [activeExpCat, setActiveExpCat] = useState<string | null>(null);

  const monthSeries = useMemo(() => {
    const keys: string[] = [];
    for (let i = monthsRange - 1; i >= 0; i--) {
      keys.push(addMonthsToMonthKey(currentMonthKey, -i));
    }
    return keys.map((mk) => {
      const [y, m] = mk.split('-').map(Number);
      const report = calculateHistoricalBalances(
        transactions,
        openingBalance,
        y,
        m,
        openingBalances
      );
      return {
        ...report,
        shortLabel: getMonthLabel(mk, true).split(' ')[0],
      };
    });
  }, [transactions, openingBalance, openingBalances, monthsRange, currentMonthKey]);

  const cashSummary = useMemo(
    () => calculateCashBalances(transactions, openingBalance, undefined, openingBalances),
    [transactions, openingBalance, openingBalances]
  );

  const loanSummary = useMemo(() => calculateLoanMetrics(loans, todayIST), [loans, todayIST]);
  const debtSummary = useMemo(() => calculateDebtMetrics(debts), [debts]);
  const businessSummary = useMemo(
    () => calculateBusinessMetrics(businesses, dividends),
    [businesses, dividends]
  );

  const [selY, selM] = selectedMonthKey.split('-').map(Number);
  const selectedMonthReport = useMemo(
    () =>
      calculateHistoricalBalances(
        transactions,
        openingBalance,
        selY,
        selM,
        openingBalances
      ),
    [transactions, openingBalance, selY, selM, openingBalances]
  );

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

  const { expenseCategories, incomeCategories, totalMonthExpenses, totalMonthIncome } = useMemo(() => {
    const expMap = new Map<string, number>();
    const incMap = new Map<string, number>();
    let totExp = 0;
    let totInc = 0;

    for (const tx of transactions) {
      const inSelectedMonth =
        salaryReportMode === 'income_period' && tx.type === 'income' && tx.category === 'salary' && tx.salaryPeriod
          ? tx.salaryPeriod === selectedMonthKey
          : tx.date.startsWith(selectedMonthKey);
      if (!inSelectedMonth) continue;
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
  }, [transactions, selectedMonthKey, salaryReportMode]);

  const fmt = (val: number, compact = false) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation, compact });

  const visibleSeries = monthSeries.slice(-6);
  const maxFlowValue = Math.max(
    1,
    ...visibleSeries.map((m) => Math.max(m.monthIncome, m.monthExpenses))
  );

  const minBalance = Math.min(0, ...monthSeries.map((m) => m.closingBalance));
  const maxBalance = Math.max(1, ...monthSeries.map((m) => m.closingBalance));
  const balanceSpan = Math.max(1, maxBalance - minBalance);

  const trendGeometry = useMemo(() => {
    const coords = monthSeries.map((m, idx) => {
      const x =
        monthSeries.length === 1
          ? 180
          : 18 + (idx / (monthSeries.length - 1)) * 324;
      const y = 112 - ((m.closingBalance - minBalance) / balanceSpan) * 86;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), m };
    });

    if (coords.length === 0) {
      return { coords: [], linePath: '', areaPath: '' };
    }

    const linePath = coords.reduce((acc, c, idx, arr) => {
      if (idx === 0) return `M ${c.x} ${c.y}`;
      const prev = arr[idx - 1];
      const cx = ((prev.x + c.x) / 2).toFixed(1);
      return `${acc} C ${cx} ${prev.y}, ${cx} ${c.y}, ${c.x} ${c.y}`;
    }, '');

    const areaPath = `${linePath} L ${coords[coords.length - 1].x} 118 L ${coords[0].x} 118 Z`;
    return { coords, linePath, areaPath };
  }, [monthSeries, minBalance, balanceSpan]);

  const savingsRatePct =
    totalMonthIncome > 0
      ? Math.max(0, Math.min(100, Math.round(((totalMonthIncome - totalMonthExpenses) / totalMonthIncome) * 100)))
      : 0;

  const avgMonthlySpend = useMemo(() => {
    if (visibleSeries.length === 0) return 0;
    return Math.round(
      visibleSeries.reduce((s, m) => s + m.monthExpenses, 0) / visibleSeries.length
    );
  }, [visibleSeries]);

  const netSelectedFlow = totalMonthIncome - totalMonthExpenses;
  const focusedExpItem =
    expenseCategories.find((c) => c.category === activeExpCat) || expenseCategories[0] || null;

  const donutSegments = useMemo(() => {
    if (totalMonthExpenses <= 0) return [];
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return expenseCategories.slice(0, 6).map((cat, idx) => {
      const ratio = cat.amount / totalMonthExpenses;
      const dash = ratio * circumference;
      const seg = {
        ...cat,
        pct: Math.round(ratio * 100),
        color: CHART_COLORS[idx % CHART_COLORS.length],
        dasharray: `${dash} ${circumference - dash}`,
        dashoffset: -offset,
      };
      offset += dash;
      return seg;
    });
  }, [expenseCategories, totalMonthExpenses]);

  if (transactions.length === 0 && loans.length === 0 && debts.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-[#F8FAFC]">
          Reports &amp; Reconciliation
        </h2>
        <EmptyState
          icon={<BarChart3 className="w-5 h-5" />}
          title="No financial data to report yet"
          description="Record transactions, loans, or business entries to view reconciled charts."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header + Month Stepper */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-[#F8FAFC]">
          Reports &amp; Reconciliation
        </h2>

        <div className="flex items-center justify-between gap-1 ft-well rounded-2xl p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setSelectedMonthKey(addMonthsToMonthKey(selectedMonthKey, -1));
              setActiveExpCat(null);
            }}
            className="ft-btn w-8 h-8 rounded-xl flex items-center justify-center text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#FFFFFF] dark:hover:bg-[#111B2E]"
            aria-label="Previous report month"
          >
            <ChevronLeft className="w-4 h-4 stroke-[2.2]" />
          </button>

          <select
            value={selectedMonthKey}
            onChange={(e) => {
              setSelectedMonthKey(e.target.value);
              setActiveExpCat(null);
            }}
            aria-label="Select report month"
            className="ft-btn bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/12 dark:border-white/12 text-[#0B1F3B] dark:text-[#F8FAFC] h-8 px-3.5 rounded-xl text-xs font-bold text-center focus:outline-none"
          >
            {Array.from(new Set([selectedMonthKey, ...monthSeries.map((m) => m.monthKey)])).map((mk) => (
              <option key={mk} value={mk}>
                {getMonthLabel(mk, true)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setSelectedMonthKey(addMonthsToMonthKey(selectedMonthKey, 1));
              setActiveExpCat(null);
            }}
            className="ft-btn w-8 h-8 rounded-xl flex items-center justify-center text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#FFFFFF] dark:hover:bg-[#111B2E]"
            aria-label="Next report month"
          >
            <ChevronRight className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>
      </div>

      {/* Segmented Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={reportSection}
          onChange={setReportSection}
          options={[
            { value: 'cashflow', label: 'Overview' },
            { value: 'income_expense', label: 'Categories' },
            { value: 'loans', label: 'Loans & Equity' },
            { value: 'salary', label: 'Salary' },
          ]}
        />

        {(reportSection === 'income_expense' || reportSection === 'salary') && (
          <SegmentedTabs
            size="sm"
            value={salaryReportMode}
            onChange={setSalaryReportMode}
            options={[
              { value: 'income_period', label: 'Earned Month' },
              { value: 'cash_flow', label: 'Receipt Month' },
            ]}
          />
        )}
      </div>

      {/* TAB 1: OVERVIEW (Screen 5 Cash Flow Trend + 3 KPI Strip + Top Categories Donut) */}
      {reportSection === 'cashflow' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Cash Flow Trend Dual Bar + Overlay Curve */}
            <SurfaceCard className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#111827] dark:text-[#F8FAFC]">
                  Cash Flow Trend
                </h3>
                <span className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">
                  Last {monthsRange} Months
                </span>
              </div>

              <div className="grid grid-cols-6 gap-2 items-end h-44 ft-well rounded-2xl p-3">
                {visibleSeries.map((m) => {
                  const incH = Math.round((m.monthIncome / maxFlowValue) * 100);
                  const expH = Math.round((m.monthExpenses / maxFlowValue) * 100);
                  const isSelected = m.monthKey === selectedMonthKey;
                  return (
                    <button
                      key={m.monthKey}
                      type="button"
                      onClick={() => {
                        setSelectedMonthKey(m.monthKey);
                        setActiveExpCat(null);
                      }}
                      className={`ft-btn flex flex-col items-center h-full justify-end gap-1.5 rounded-xl p-1 transition-colors ${
                        isSelected
                          ? 'bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/18 dark:border-[#C9A24E] shadow-xs'
                          : 'hover:bg-[#FFFFFF]/60 dark:hover:bg-[#111B2E]/60'
                      }`}
                    >
                      <div className="flex items-end gap-1 h-28 w-full justify-center">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${Math.max(6, incH)}%` }}
                          transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                          className="w-2.5 sm:w-3.5 rounded-t-md bg-[#0B1F3B] dark:bg-[#60A5FA]"
                          title={`Income: ${fmt(m.monthIncome)}`}
                        />
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${Math.max(6, expH)}%` }}
                          transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                          className="w-2.5 sm:w-3.5 rounded-t-md bg-[#C9A24E]"
                          title={`Expenses: ${fmt(m.monthExpenses)}`}
                        />
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          isSelected
                            ? 'text-[#0B1F3B] dark:text-[#C9A24E]'
                            : 'text-[#6B7280] dark:text-[#94A3B8]'
                        }`}
                      >
                        {m.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="inline-flex items-center gap-2 font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0B1F3B] dark:bg-[#60A5FA]" />
                  Income <span className="font-mono-numbers">{fmt(selectedMonthReport.monthIncome, true)}</span>
                </span>
                <span className="inline-flex items-center gap-2 font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C9A24E]" />
                  Expense <span className="font-mono-numbers">{fmt(selectedMonthReport.monthExpenses, true)}</span>
                </span>
              </div>
            </SurfaceCard>

            {/* Closing Cash Balance Trend Spline */}
            <SurfaceCard className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#111827] dark:text-[#F8FAFC]">
                  Balance Curve
                </h3>
                <SegmentedTabs
                  size="sm"
                  value={String(monthsRange)}
                  onChange={(v) => setMonthsRange(Number(v))}
                  options={[
                    { value: '3', label: '3M' },
                    { value: '6', label: '6M' },
                    { value: '12', label: '12M' },
                  ]}
                />
              </div>

              <div className="w-full h-44 ft-well rounded-2xl p-3">
                <svg viewBox="0 0 360 146" className="w-full h-full overflow-visible" role="img" aria-label="Closing cash balance trend">
                  <defs>
                    <linearGradient id="ft-reports-gold-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C9A24E" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#C9A24E" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[25, 65, 105].map((gy) => (
                    <line
                      key={gy}
                      x1="12"
                      x2="348"
                      y1={gy}
                      y2={gy}
                      stroke="currentColor"
                      className="text-[#0B1F3B]/10 dark:text-white/10"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  ))}
                  {minBalance < 0 && (
                    <line
                      x1="12"
                      x2="348"
                      y1={112 - ((0 - minBalance) / balanceSpan) * 86}
                      y2={112 - ((0 - minBalance) / balanceSpan) * 86}
                      stroke="#DC2626"
                      strokeDasharray="3 3"
                      strokeWidth="1.5"
                    />
                  )}
                  {monthSeries.length > 1 && trendGeometry.areaPath && (
                    <motion.path
                      d={trendGeometry.areaPath}
                      fill="url(#ft-reports-gold-fill)"
                      initial={{ opacity: 0.35 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.6 }}
                    />
                  )}
                  {trendGeometry.linePath && (
                    <motion.path
                      d={trendGeometry.linePath}
                      fill="none"
                      stroke="#C9A24E"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      initial={{ pathLength: 0.15 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  {trendGeometry.coords.map(({ x, y, m }, idx) => {
                    const isSel = m.monthKey === selectedMonthKey;
                    const showLabel =
                      monthSeries.length <= 7 || idx % 2 === 0 || idx === monthSeries.length - 1;
                    return (
                      <g
                        key={m.monthKey}
                        onClick={() => setSelectedMonthKey(m.monthKey)}
                        className="cursor-pointer"
                      >
                        <motion.circle
                          cx={x}
                          cy={y}
                          r={isSel ? 6 : 4.2}
                          fill={m.closingBalance < 0 ? '#DC2626' : isSel ? '#0B1F3B' : '#C9A24E'}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                          initial={{ scale: 0.7 }}
                          animate={{ scale: 1 }}
                          transition={{ delay: 0.1 + idx * 0.04, type: 'spring', stiffness: 320, damping: 24 }}
                        />
                        {showLabel && (
                          <text
                            x={x}
                            y="138"
                            textAnchor="middle"
                            fontSize="11"
                            fill="currentColor"
                            className={isSel ? 'text-[#0B1F3B] dark:text-[#C9A24E] font-bold' : 'text-[#6B7280] dark:text-[#94A3B8] font-medium'}
                          >
                            {m.shortLabel}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </SurfaceCard>
          </div>

          {/* 3 Compact Metric Cards (Net Flow | Avg Monthly | Savings Rate) */}
          <div className="grid grid-cols-3 gap-3">
            <SurfaceCard className="p-3.5 sm:p-4 text-center space-y-1">
              <div className="inline-flex items-center justify-center w-7 h-7 rounded-lg ft-well text-[#0B1F3B] dark:text-[#C9A24E] mx-auto">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </div>
              <div className="text-[11px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">Net Flow</div>
              <div
                className={`text-sm sm:text-base font-extrabold font-mono-numbers ${
                  netSelectedFlow >= 0 ? 'text-[#16A34A] dark:text-[#4ADE80]' : 'text-[#DC2626] dark:text-[#FB7185]'
                }`}
              >
                {fmt(netSelectedFlow, true)}
              </div>
            </SurfaceCard>

            <SurfaceCard className="p-3.5 sm:p-4 text-center space-y-1">
              <div className="inline-flex items-center justify-center w-7 h-7 rounded-lg ft-well text-[#0B1F3B] dark:text-[#C9A24E] mx-auto">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <div className="text-[11px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">Avg Monthly</div>
              <div className="text-sm sm:text-base font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                {fmt(avgMonthlySpend, true)}
              </div>
            </SurfaceCard>

            <SurfaceCard className="p-3.5 sm:p-4 text-center space-y-1">
              <div className="inline-flex items-center justify-center w-7 h-7 rounded-lg ft-well text-[#16A34A] dark:text-[#4ADE80] mx-auto">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
              <div className="text-[11px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">Retained</div>
              <div className="text-sm sm:text-base font-extrabold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80]">
                {savingsRatePct}%
              </div>
            </SurfaceCard>
          </div>

          {/* Top Categories Donut + Reconciliation Strip */}
          <SurfaceCard className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base sm:text-lg font-bold text-[#111827] dark:text-[#F8FAFC]">
                Top Categories ({getMonthLabel(selectedMonthKey, true).split(' ')[0]})
              </h3>
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">
                Available Cash: <strong className="font-mono-numbers text-[#0B1F3B] dark:text-[#C9A24E]">{fmt(cashSummary.availableCash)}</strong>
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <div className="relative w-40 h-40 shrink-0 flex items-center justify-center ft-well rounded-full p-2">
                <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90">
                  <circle
                    cx="66"
                    cy="66"
                    r="50"
                    fill="none"
                    stroke="#0B1F3B"
                    strokeOpacity={0.1}
                    strokeWidth="20"
                  />
                  {donutSegments.map((seg, idx) => (
                    <motion.circle
                      key={seg.category}
                      cx="66"
                      cy="66"
                      r="50"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={activeExpCat === seg.category ? '23' : '20'}
                      strokeDasharray={seg.dasharray}
                      strokeDashoffset={seg.dashoffset}
                      onClick={() => setActiveExpCat(seg.category)}
                      initial={{ opacity: 0.4 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.4, delay: idx * 0.05 }}
                      className="cursor-pointer transition-all hover:opacity-85"
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                  <span className="text-sm sm:text-base font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] leading-tight">
                    {fmt(totalMonthExpenses, true)}
                  </span>
                  <span className="text-[11px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">
                    Expenses
                  </span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-2">
                {donutSegments.length === 0 ? (
                  <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                    No categorized expenses this month.
                  </p>
                ) : (
                  donutSegments.map((seg) => (
                    <button
                      key={seg.category}
                      type="button"
                      onClick={() => setActiveExpCat(seg.category)}
                      className={`w-full flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-xl border transition-colors ${
                        activeExpCat === seg.category
                          ? 'bg-[#0B1F3B] border-[#0B1F3B] text-white dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
                          : 'border-transparent hover:bg-[#F4F6F9] dark:hover:bg-[#16233B] text-[#111827] dark:text-[#F8FAFC]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-semibold truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="truncate">{seg.label}</span>
                      </span>
                      <span className="font-mono-numbers font-bold shrink-0">
                        {seg.pct}%
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10">
              <TactileSlider
                label="Trend Horizon"
                value={monthsRange}
                min={3}
                max={12}
                step={1}
                showSteppers
                onChange={setMonthsRange}
                formatValue={(v) => `${v} Months`}
              />
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* TAB 2: CATEGORIES & CASH RECONCILIATION */}
      {reportSection === 'income_expense' && (
        <div className="space-y-5">
          <SurfaceCard className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                Cash Balance Reconciliation{' '}
                <span className="font-medium text-[#6B7280] dark:text-[#94A3B8]">
                  {cashSummary.anchoredMonthKey ? `· Anchored ${cashSummary.anchoredMonthKey}` : '· All Time'}
                </span>
              </h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="ft-well rounded-xl p-3">
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Opening</div>
                <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-0.5">
                  {fmt(cashSummary.openingBalance)}
                </div>
              </div>
              <div className="ft-well rounded-xl p-3">
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">+ Inflows</div>
                <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80] mt-0.5">
                  {fmt(cashSummary.cashInflows)}
                </div>
              </div>
              <div className="ft-well rounded-xl p-3">
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">- Outflows</div>
                <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#DC2626] dark:text-[#FB7185] mt-0.5">
                  {fmt(cashSummary.cashOutflows)}
                </div>
              </div>
              <div className="ft-well rounded-xl p-3">
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">= Available</div>
                <div
                  className={`text-base sm:text-lg font-extrabold font-mono-numbers mt-0.5 ${
                    cashSummary.availableCash < 0
                      ? 'text-[#DC2626] dark:text-[#FB7185]'
                      : 'text-[#0B1F3B] dark:text-[#C9A24E]'
                  }`}
                >
                  {fmt(cashSummary.availableCash)}
                </div>
              </div>
            </div>
          </SurfaceCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <SurfaceCard className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                  Expense Breakdown
                </h3>
                <span className="text-xs font-mono-numbers font-bold text-[#DC2626] dark:text-[#FB7185]">
                  {fmt(totalMonthExpenses)}
                </span>
              </div>

              {expenseCategories.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] py-4">
                  No operating expenses recorded for this month.
                </p>
              ) : (
                <div className="space-y-4">
                  <CompositionBar
                    heightClass="h-3"
                    segments={expenseCategories.map((c, idx) => ({
                      label: c.label,
                      value: c.amount,
                      color: CHART_COLORS[idx % CHART_COLORS.length],
                    }))}
                  />

                  {focusedExpItem && (
                    <div className="ft-well rounded-xl p-3 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#111827] dark:text-[#F8FAFC]">
                        {focusedExpItem.label}
                      </span>
                      <span className="font-mono-numbers font-bold text-[#0B1F3B] dark:text-[#C9A24E]">
                        {fmt(focusedExpItem.amount)} (
                        {totalMonthExpenses > 0
                          ? Math.round((focusedExpItem.amount / totalMonthExpenses) * 100)
                          : 0}
                        %)
                      </span>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {expenseCategories.map((c, idx) => {
                      const pct =
                        totalMonthExpenses > 0
                          ? Math.round((c.amount / totalMonthExpenses) * 100)
                          : 0;
                      const color = CHART_COLORS[idx % CHART_COLORS.length];
                      return (
                        <button
                          key={c.category}
                          type="button"
                          onClick={() => setActiveExpCat(c.category)}
                          className="w-full text-left space-y-1 hover:opacity-85 transition-opacity"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] inline-flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                              {c.label}
                            </span>
                            <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                              {fmt(c.amount)} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full ft-well overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                  Income Sources
                </h3>
                <span className="text-xs font-mono-numbers font-bold text-[#16A34A] dark:text-[#4ADE80]">
                  {fmt(totalMonthIncome)}
                </span>
              </div>

              {incomeCategories.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] py-4">
                  No earned income recorded for this month.
                </p>
              ) : (
                <div className="space-y-3">
                  {incomeCategories.map((c) => {
                    const pct =
                      totalMonthIncome > 0 ? Math.round((c.amount / totalMonthIncome) * 100) : 0;
                    return (
                      <div key={c.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#111827] dark:text-[#F8FAFC]">
                            {c.label}
                          </span>
                          <span className="font-mono-numbers font-bold text-[#16A34A] dark:text-[#4ADE80]">
                            {fmt(c.amount)} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full ft-well overflow-hidden">
                          <div className="h-full bg-[#16A34A] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>
          </div>
        </div>
      )}

      {/* TAB 3: LOANS & EQUITY */}
      {reportSection === 'loans' && (
        <SurfaceCard className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
              Assets &amp; Liabilities Summary
            </h3>
            <span className="text-xs font-mono-numbers font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
              Net {fmt(
                loanSummary.totalOutstandingPrincipal +
                  businessSummary.netCapitalInvested -
                  debtSummary.totalOutstandingLiability,
                true
              )}
            </span>
          </div>

          <CompositionBar
            heightClass="h-3"
            segments={[
              { label: 'Lending Receivable', value: loanSummary.totalOutstandingPrincipal, color: '#C9A24E' },
              { label: 'Business Capital', value: Math.max(0, businessSummary.netCapitalInvested), color: '#0B1F3B' },
              { label: 'Borrowed Debt', value: debtSummary.totalOutstandingLiability, color: '#DC2626' },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="ft-well rounded-xl p-3.5">
              <span className="font-semibold text-[#6B7280] dark:text-[#94A3B8] block">Loan Receivable</span>
              <span className="text-base font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-1 block">
                {fmt(loanSummary.totalOutstandingPrincipal)}
              </span>
            </div>
            <div className="ft-well rounded-xl p-3.5">
              <span className="font-semibold text-[#6B7280] dark:text-[#94A3B8] block">Interest Earned</span>
              <span className="text-base font-extrabold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80] mt-1 block">
                {fmt(loanSummary.totalInterestReceivedAllTime)}
              </span>
            </div>
            <div className="ft-well rounded-xl p-3.5">
              <span className="font-semibold text-[#6B7280] dark:text-[#94A3B8] block">Business Capital</span>
              <span className="text-base font-extrabold font-mono-numbers text-[#0B1F3B] dark:text-[#C9A24E] mt-1 block">
                {fmt(businessSummary.netCapitalInvested)}
              </span>
            </div>
            <div className="ft-well rounded-xl p-3.5">
              <span className="font-semibold text-[#6B7280] dark:text-[#94A3B8] block">Debt Liability</span>
              <span className="text-base font-extrabold font-mono-numbers text-[#DC2626] dark:text-[#FB7185] mt-1 block">
                {fmt(debtSummary.totalOutstandingLiability)}
              </span>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 4: SALARY */}
      {reportSection === 'salary' && (
        <SurfaceCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
              Salary Reporting · {getMonthLabel(selectedMonthKey, true)}
            </h3>
            <span className="text-xs font-bold text-[#0B1F3B] dark:text-[#C9A24E]">
              {salaryReportMode === 'income_period' ? 'Earned Month' : 'Receipt Month'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="ft-well rounded-xl p-3">
              <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Expected</div>
              <div className="text-base font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-0.5">
                {fmt(salaryComparison.expectedSalary)}
              </div>
            </div>
            <div className="ft-well rounded-xl p-3">
              <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Received</div>
              <div className="text-base font-extrabold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80] mt-0.5">
                {fmt(salaryComparison.receivedSalary)}
              </div>
            </div>
            <div className="ft-well rounded-xl p-3">
              <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Pending</div>
              <div className="text-base font-extrabold font-mono-numbers text-[#D97706] dark:text-[#FBBF24] mt-0.5">
                {fmt(salaryComparison.pendingSalary)}
              </div>
            </div>
          </div>

          <CompositionBar
            heightClass="h-2.5"
            segments={[
              { label: 'Received', value: salaryComparison.receivedSalary, color: '#C9A24E' },
              { label: 'Pending', value: salaryComparison.pendingSalary, color: '#DC2626' },
            ]}
          />
        </SurfaceCard>
      )}
    </div>
  );
};
