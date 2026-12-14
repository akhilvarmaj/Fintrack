import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  CalendarClock,
  Pencil,
  Trash2,
  SlidersHorizontal,
  Calendar,
  Landmark,
  ShoppingBag,
  Users,
  Wallet,
  BarChart3,
  TrendingUp,
  Home,
  Utensils,
  Zap,
  Car,
  HandCoins,
} from 'lucide-react';
import {
  Transaction,
  TransactionType,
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
import { Button, ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';
import { SegmentedTabs, TactileSlider } from './ui/InteractiveControls';

interface DashboardViewProps {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  debts: DebtRecord[];
  businesses: BusinessInvestment[];
  dividends: DividendRecord[];
  deficits: DeficitAuditEntry[];
  openingBalance?: number;
  openingBalances?: Record<string, number>;
  workingDaysRule: WorkingDaysRule;
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onMarkRecurringPaid: (
    item: RecurringItem,
    actualAmount?: number,
    paidDate?: string,
    salaryPeriod?: string
  ) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onNavigateToTab: (tab: AppTab) => void;
  onOpenQuickAdd: (defaultType?: TransactionType) => void;
  onOpenOpeningBalanceSetup: () => void;
  onSaveDeficitAudit: (entry: Omit<DeficitAuditEntry, 'id' | 'createdAt'>) => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function renderCategoryIcon(category: string) {
  switch (category) {
    case 'rent':
      return <Home className="w-4 h-4" />;
    case 'groceries':
    case 'dining':
      return <Utensils className="w-4 h-4" />;
    case 'utility':
    case 'subscription':
      return <Zap className="w-4 h-4" />;
    case 'travel':
      return <Car className="w-4 h-4" />;
    default:
      return <ShoppingBag className="w-4 h-4" />;
  }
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
  openingBalances,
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
  const [activityTab, setActivityTab] = useState<'recent' | 'due'>('recent');
  const [isDeficitModalOpen, setIsDeficitModalOpen] = useState(false);
  const [fundingSource, setFundingSource] = useState<DeficitAuditEntry['fundingSource']>('savings');
  const [deficitExplanation, setDeficitExplanation] = useState('');
  const [dismissedDeficitMonth, setDismissedDeficitMonth] = useState<string | null>(null);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<Transaction | null>(null);

  const [payingBill, setPayingBill] = useState<RecurringItem | null>(null);
  const [billActualAmount, setBillActualAmount] = useState('');
  const [billPayDate, setBillPayDate] = useState(todayIST);

  const [customBudgetCap, setCustomBudgetCap] = useState<number | null>(null);
  const [showBudgetTuner, setShowBudgetTuner] = useState(false);
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);
  const chartSvgRef = useRef<SVGSVGElement | null>(null);

  const [selectedYear, selectedMonth] = selectedMonthKey.split('-').map(Number);
  const prevMonthKey = addMonthsToMonthKey(selectedMonthKey, -1);
  const [prevYear, prevMonth] = prevMonthKey.split('-').map(Number);
  const nextMonthKey = addMonthsToMonthKey(selectedMonthKey, 1);
  const isCurrentMonth = selectedMonthKey === currentMonthKey;
  const safeOpening = openingBalance ?? 0;

  const liveCashSummary = useMemo(
    () => calculateCashBalances(transactions, safeOpening, undefined, openingBalances),
    [transactions, safeOpening, openingBalances]
  );

  const monthReport = useMemo(
    () =>
      calculateHistoricalBalances(
        transactions,
        safeOpening,
        selectedYear,
        selectedMonth,
        openingBalances
      ),
    [transactions, safeOpening, selectedYear, selectedMonth, openingBalances]
  );

  const prevMonthReport = useMemo(
    () =>
      calculateHistoricalBalances(
        transactions,
        safeOpening,
        prevYear,
        prevMonth,
        openingBalances
      ),
    [transactions, safeOpening, prevYear, prevMonth, openingBalances]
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

  const topExpenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const tx of transactions) {
      if (!tx.date.startsWith(selectedMonthKey)) continue;
      const cls = classifyTransaction(tx);
      if (cls.isValid && cls.isExpenseReportable && tx.amount > 0) {
        map.set(tx.category, (map.get(tx.category) || 0) + tx.amount);
        total += tx.amount;
      }
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        label: CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] || category,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);
  }, [transactions, selectedMonthKey]);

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
      .slice(0, 5);
  }, [transactions]);

  const isDeficit = monthReport.monthExpenses > monthReport.monthIncome;
  const deficitAmount = Math.max(0, monthReport.monthExpenses - monthReport.monthIncome);
  const currentMonthAudit = deficits.find((d) => d.month === selectedMonthKey);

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

  useEffect(() => {
    setHoveredChartIdx(null);
  }, [selectedMonthKey]);

  const fmt = (val: number, compact = false) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation, compact });

  const displayCash = isCurrentMonth ? liveCashSummary.availableCash : monthReport.closingBalance;
  const isCashNegative = displayCash < 0;

  const momDeltaPct = useMemo(() => {
    const prevBase = Math.abs(prevMonthReport.closingBalance);
    if (prevBase < 1) return null;
    const diff = displayCash - prevMonthReport.closingBalance;
    return Math.round((diff / prevBase) * 1000) / 10;
  }, [displayCash, prevMonthReport.closingBalance]);

  const defaultBudgetCap = useMemo(() => {
    const base = Math.max(
      monthReport.monthIncome || 0,
      monthReport.monthExpenses * 1.15,
      50000
    );
    return Math.ceil(base / 10000) * 10000;
  }, [monthReport.monthIncome, monthReport.monthExpenses]);

  const effectiveBudgetCap = customBudgetCap ?? defaultBudgetCap;
  const maxSliderCap = Math.max(defaultBudgetCap * 2, 500000);
  const spendRatioPct =
    effectiveBudgetCap > 0
      ? Math.min(100, Math.round((monthReport.monthExpenses / effectiveBudgetCap) * 100))
      : 0;
  const budgetHeadroom = effectiveBudgetCap - monthReport.monthExpenses;

  const shownOpening = isCurrentMonth
    ? liveCashSummary.openingBalance
    : monthReport.openingBalance;

  const netDeployedCapital =
    loanSummary.totalOutstandingPrincipal +
    businessSummary.netCapitalInvested -
    debtSummary.totalOutstandingLiability;

  const chartData = useMemo(() => {
    const pts = monthReport.dailyBalances;
    if (!pts || pts.length === 0) {
      return {
        line: 'M 0 64 Q 140 58 280 40',
        area: 'M 0 64 Q 140 58 280 40 L 280 100 L 0 100 Z',
        points: [] as Array<{ x: number; y: number; date: string; value: number }>,
      };
    }
    const vals = pts.map((p) => p.closingBalance);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = Math.max(1, max - min);
    const coords = pts.map((p, idx) => {
      const x = pts.length === 1 ? 140 : 6 + (idx / (pts.length - 1)) * 268;
      const y = 84 - ((p.closingBalance - min) / span) * 66;
      return {
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
        date: p.date,
        value: p.closingBalance,
      };
    });
    const line = coords.reduce((acc, c, idx, arr) => {
      if (idx === 0) return `M ${c.x} ${c.y}`;
      const prev = arr[idx - 1];
      const cx = ((prev.x + c.x) / 2).toFixed(1);
      return `${acc} C ${cx} ${prev.y}, ${cx} ${c.y}, ${c.x} ${c.y}`;
    }, '');
    const area = `${line} L ${coords[coords.length - 1].x} 96 L ${coords[0].x} 96 Z`;
    return { line, area, points: coords };
  }, [monthReport.dailyBalances]);

  const activePoint =
    hoveredChartIdx !== null && chartData.points[hoveredChartIdx]
      ? chartData.points[hoveredChartIdx]
      : null;

  const handleChartPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!chartSvgRef.current || chartData.points.length === 0) return;
    const rect = chartSvgRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const idx = Math.round(relX * (chartData.points.length - 1));
    setHoveredChartIdx(idx);
  };

  const primarySalarySchedule = salaryReport.schedules[0];
  const activeLoansCount = loanSummary.loanDetails.filter((d) => d.loan.status === 'active').length;
  const activeDebtsCount = debts.filter((d) => d.status !== 'cleared' && d.remainingPrincipal > 0).length;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Clean Greeting & Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#111827] dark:text-[#F8FAFC] leading-tight">
            {getTimeGreeting()} 👋
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] font-medium mt-0.5">
            Your financial snapshot · {formatFriendlyDate(todayIST, todayIST)}
          </p>
        </div>

        {/* Sculpted Month Switcher Pill */}
        <div className="inline-flex items-center gap-1 ft-well rounded-2xl p-1">
          <button
            type="button"
            onClick={() => setSelectedMonthKey(prevMonthKey)}
            className="ft-btn w-8 h-8 rounded-xl text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#0B1F3B] dark:hover:text-[#F8FAFC] hover:bg-[#FFFFFF] dark:hover:bg-[#111B2E] flex items-center justify-center"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4 stroke-[2.2]" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedMonthKey(currentMonthKey)}
            className="ft-btn px-3 h-8 rounded-xl bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/12 dark:border-white/12 text-[#0B1F3B] dark:text-[#F8FAFC] text-xs font-bold whitespace-nowrap shadow-xs"
          >
            {getMonthLabel(selectedMonthKey, true)}
          </button>
          <button
            type="button"
            onClick={() => setSelectedMonthKey(nextMonthKey)}
            className="ft-btn w-8 h-8 rounded-xl text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#0B1F3B] dark:hover:text-[#F8FAFC] hover:bg-[#FFFFFF] dark:hover:bg-[#111B2E] flex items-center justify-center"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>
      </div>

      {/* 2. Midnight Navy Net Worth / Available Cash Balance Hero Card */}
      <motion.div
        initial={{ opacity: 0.94, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="ft-cashflow-hero rounded-[22px] p-5 sm:p-6 text-white relative overflow-hidden"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-7 space-y-2 min-w-0">
            <div className="text-xs font-semibold text-[#CBD5E1]">
              {isCurrentMonth ? 'Available Cash Balance' : 'Month Closing Balance'}
            </div>
            <div
              className={`text-3xl sm:text-4xl font-extrabold font-mono-numbers tracking-tight leading-tight ${
                isCashNegative ? 'text-[#FCA5A5]' : 'text-white'
              }`}
            >
              {fmt(displayCash)}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono-numbers font-semibold ${
                  monthReport.monthNetOperatingFlow >= 0
                    ? 'bg-white/12 text-[#4ADE80] border border-white/15'
                    : 'bg-[#FB7185]/20 text-[#FCA5A5] border border-[#FB7185]/35'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>
                  {momDeltaPct !== null
                    ? `${momDeltaPct >= 0 ? '+' : ''}${momDeltaPct}% vs last month`
                    : `Net ${fmt(monthReport.monthNetOperatingFlow)}`}
                </span>
              </span>
              <span className="text-xs text-[#94A3B8] font-mono-numbers">
                Opening {fmt(shownOpening)}
              </span>
              {openingBalance === undefined && !liveCashSummary.anchoredMonthKey && (
                <button
                  type="button"
                  onClick={onOpenOpeningBalanceSetup}
                  className="text-xs text-[#C9A24E] underline underline-offset-2 font-semibold"
                >
                  Set opening balance
                </button>
              )}
            </div>
          </div>

          {/* Scrubbable Champagne Gold Trend Sparkline */}
          <div className="md:col-span-5 flex flex-col items-end">
            <div className="text-[11px] font-mono-numbers font-semibold text-[#C9A24E] mb-1 h-4">
              {activePoint
                ? `${formatFriendlyDate(activePoint.date, todayIST)} · ${fmt(activePoint.value)}`
                : 'Daily trajectory'}
            </div>
            <div className="w-full h-20 sm:h-24 relative">
              <svg
                ref={chartSvgRef}
                viewBox="0 0 280 96"
                preserveAspectRatio="none"
                onPointerMove={handleChartPointerMove}
                onPointerLeave={() => setHoveredChartIdx(null)}
                className="w-full h-full cursor-crosshair touch-none overflow-visible"
                role="img"
                aria-label={`Daily cash balance curve for ${getMonthLabel(selectedMonthKey)}`}
              >
                <defs>
                  <linearGradient id="ft-hero-gold-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C9A24E" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#C9A24E" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="ft-hero-gold-stroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#94A3B8" />
                    <stop offset="50%" stopColor="#C9A24E" />
                    <stop offset="100%" stopColor="#F5DDA4" />
                  </linearGradient>
                </defs>
                <path d={chartData.area} fill="url(#ft-hero-gold-fill)" />
                <motion.path
                  d={chartData.line}
                  fill="none"
                  stroke="url(#ft-hero-gold-stroke)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0.2 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                />
                {activePoint && (
                  <>
                    <line
                      x1={activePoint.x}
                      y1="4"
                      x2={activePoint.x}
                      y2="92"
                      stroke="#C9A24E"
                      strokeOpacity="0.45"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={activePoint.x}
                      cy={activePoint.y}
                      r="5.5"
                      fill="#C9A24E"
                      stroke="#0B1F3B"
                      strokeWidth="2.2"
                    />
                  </>
                )}
              </svg>
            </div>
          </div>
        </div>
      </motion.div>

      {/* 3. 4 Quick Action Keys (Income, Expense Gold Highlight, Loans, Reports) */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
        {[
          {
            label: 'Income',
            icon: <ArrowDownRight className="w-4.5 h-4.5 text-[#0B1F3B] dark:text-[#F8FAFC]" />,
            cardClass: 'ft-card',
            iconClass: 'ft-well',
            onClick: () => onOpenQuickAdd('income'),
          },
          {
            label: 'Expense',
            icon: <ArrowUpRight className="w-4.5 h-4.5 text-[#0B1F3B]" />,
            cardClass:
              'bg-gradient-to-b from-[#FAF3E2] to-[#F3E6C4] dark:from-[#2C2414] dark:to-[#1F1A0F] border border-[#C9A24E]/60 shadow-[0_4px_14px_rgba(201,162,78,0.18)]',
            iconClass: 'bg-[#C9A24E]/25 border border-[#C9A24E]/45',
            onClick: () => onOpenQuickAdd('expense'),
          },
          {
            label: 'Loans',
            icon: <HandCoins className="w-4.5 h-4.5 text-[#0B1F3B] dark:text-[#F8FAFC]" />,
            cardClass: 'ft-card',
            iconClass: 'ft-well',
            onClick: () => onNavigateToTab('lending'),
          },
          {
            label: 'Reports',
            icon: <BarChart3 className="w-4.5 h-4.5 text-[#0B1F3B] dark:text-[#F8FAFC]" />,
            cardClass: 'ft-card',
            iconClass: 'ft-well',
            onClick: () => onNavigateToTab('reports'),
          },
        ].map((qa) => (
          <motion.button
            key={qa.label}
            type="button"
            onClick={qa.onClick}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
            className={`ft-btn ft-brutal-press ${qa.cardClass} rounded-2xl py-3 px-2 flex flex-col items-center justify-center gap-2`}
          >
            <span className={`w-9 h-9 rounded-xl ${qa.iconClass} flex items-center justify-center`}>
              {qa.icon}
            </span>
            <span className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC] whitespace-nowrap">
              {qa.label}
            </span>
          </motion.button>
        ))}
      </div>

      {/* 4. "This Month" & "Top Expenses" Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SurfaceCard className="p-4 sm:p-5 space-y-2.5">
          <button
            type="button"
            onClick={() => onNavigateToTab('reports')}
            className="w-full flex items-center justify-between text-left group"
          >
            <h3 className="font-display text-base sm:text-lg font-bold text-[#111827] dark:text-[#F8FAFC]">
              This Month ({getMonthLabel(selectedMonthKey, true).split(' ')[0]})
            </h3>
            <ChevronRight className="w-4 h-4 text-[#6B7280] group-hover:translate-x-0.5 transition-transform" />
          </button>

          <div className="divide-y divide-[#0B1F3B]/8 dark:divide-white/8">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#DCFCE7] dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-[#4ADE80] flex items-center justify-center">
                  <ArrowUp className="w-4 h-4 stroke-[2.2]" />
                </span>
                <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  Income
                </span>
              </div>
              <span className="text-sm sm:text-base font-bold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80]">
                {fmt(monthReport.monthIncome)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#FB7185] flex items-center justify-center">
                  <ArrowDown className="w-4 h-4 stroke-[2.2]" />
                </span>
                <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  Expenses
                </span>
              </div>
              <span className="text-sm sm:text-base font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                {fmt(monthReport.monthExpenses)}
              </span>
            </div>

            <div className="pt-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl ft-well text-[#0B1F3B] dark:text-[#C9A24E] flex items-center justify-center">
                  <ArrowLeftRight className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  Cash Flow
                </span>
              </div>
              <span
                className={`text-sm sm:text-base font-bold font-mono-numbers ${
                  monthReport.monthNetOperatingFlow >= 0
                    ? 'text-[#16A34A] dark:text-[#4ADE80]'
                    : 'text-[#DC2626] dark:text-[#FB7185]'
                }`}
              >
                {monthReport.monthNetOperatingFlow >= 0 ? '+' : ''}
                {fmt(monthReport.monthNetOperatingFlow)}
              </span>
            </div>
          </div>
        </SurfaceCard>

        {/* Top Expenses Card with Gold Bars */}
        <SurfaceCard className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#111827] dark:text-[#F8FAFC]">
              Top Expenses
            </h3>
            <button
              type="button"
              onClick={() => setShowBudgetTuner((v) => !v)}
              aria-label="Adjust spend cap"
              className={`ft-btn px-3 h-8 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ${
                showBudgetTuner
                  ? 'bg-[#0B1F3B] text-white border-[#0B1F3B] dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
                  : 'bg-[#F4F6F9] dark:bg-[#16233B] text-[#111827] dark:text-[#F8FAFC] border-[#0B1F3B]/12 dark:border-white/12'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Cap {isPrivacyMode ? '••••' : `${spendRatioPct}%`}</span>
            </button>
          </div>

          {topExpenseCategories.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#6B7280] dark:text-[#94A3B8]">
              No expenses recorded for {getMonthLabel(selectedMonthKey)}.
            </div>
          ) : (
            <div className="space-y-3">
              {topExpenseCategories.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg ft-well text-[#0B1F3B] dark:text-[#C9A24E] flex items-center justify-center shrink-0">
                        {renderCategoryIcon(cat.category)}
                      </span>
                      <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                        {cat.label}
                      </span>
                    </span>
                    <span className="font-mono-numbers font-bold text-[#4B5563] dark:text-[#CBD5E1] shrink-0">
                      {cat.pct}% · {fmt(cat.amount, true)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full ft-well overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(5, cat.pct)}%` }}
                      transition={{ type: 'spring', stiffness: 240, damping: 26 }}
                      className="h-full rounded-full bg-[#C9A24E]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {showBudgetTuner && (
            <div className="pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10">
              <TactileSlider
                label="Monthly Spend Cap"
                value={effectiveBudgetCap}
                min={10000}
                max={maxSliderCap}
                step={5000}
                onChange={(v) => setCustomBudgetCap(v)}
                formatValue={(v) => fmt(v, true)}
                helperText={
                  budgetHeadroom < 0
                    ? `Over budget by ${fmt(Math.abs(budgetHeadroom), true)}`
                    : `${fmt(budgetHeadroom, true)} remaining`
                }
                presets={[
                  ...(monthReport.monthIncome > 10000
                    ? [{ label: 'Income', value: Math.round(monthReport.monthIncome / 5000) * 5000 }]
                    : []),
                  { label: '₹1L', value: 100000 },
                  { label: '₹2L', value: 200000 },
                ]}
              />
            </div>
          )}
        </SurfaceCard>
      </div>

      {/* 5. Compact Commitments & Capital Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigateToTab('bills')}
          className="ft-btn ft-card ft-brutal-press rounded-2xl p-4 text-left flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Salary</div>
            <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] truncate mt-0.5">
              {fmt(salaryReport.receivedSalary || salaryReport.expectedSalary, true)}
            </div>
            <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate mt-0.5">
              {primarySalarySchedule
                ? primarySalarySchedule.actualDates.length > 0
                  ? `Credited ${formatFriendlyDate(primarySalarySchedule.actualDates[0])}`
                  : `Due ${formatFriendlyDate(primarySalarySchedule.expectedDate)}`
                : 'No schedule set'}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0B1F3B] text-white flex items-center justify-center shrink-0">
            <Calendar className="w-4.5 h-4.5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab('lending')}
          className="ft-btn ft-card ft-brutal-press rounded-2xl p-4 text-left flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Lending</div>
            <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] truncate mt-0.5">
              {fmt(loanSummary.totalOutstandingPrincipal, true)}
            </div>
            <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate mt-0.5">
              {activeLoansCount} active · {fmt(loanSummary.totalInterestReceivedAllTime, true)} int
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#C9A24E] text-[#0B1F3B] flex items-center justify-center shrink-0">
            <Users className="w-4.5 h-4.5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigateToTab(
              activeDebtsCount === 0 && businesses.length > 0 ? 'business' : 'debts'
            )
          }
          className="ft-btn ft-card ft-brutal-press rounded-2xl p-4 text-left flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">
              Debt &amp; Equity
            </div>
            <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] truncate mt-0.5">
              {fmt(netDeployedCapital, true)}
            </div>
            <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate mt-0.5">
              {activeDebtsCount} debt · {businesses.length} business
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl ft-well text-[#0B1F3B] dark:text-[#C9A24E] flex items-center justify-center shrink-0">
            <Landmark className="w-4.5 h-4.5" />
          </div>
        </button>
      </div>

      {/* Deficit Alert Banner */}
      {isDeficit && (
        <div className="rounded-2xl p-4 bg-[#FEF3C7] dark:bg-[#C9A24E]/15 border border-[#C9A24E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4.5 h-4.5 text-[#B45309] dark:text-[#D4AF5A] mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                Monthly deficit of {fmt(deficitAmount)}
              </div>
              <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-0.5">
                {currentMonthAudit
                  ? `Funded via ${currentMonthAudit.fundingSource.replace('_', ' ')}: ${currentMonthAudit.explanation}`
                  : 'Expenses exceed income for this month.'}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setIsDeficitModalOpen(true)}>
            {currentMonthAudit ? 'Edit Note' : 'Record Funding'}
          </Button>
        </div>
      )}

      {/* 6. Tabbed Activity Card */}
      <SurfaceCard className="overflow-hidden">
        <div className="px-4 py-3 border-b border-[#0B1F3B]/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#F4F6F9]/60 dark:bg-[#0D1626]">
          <SegmentedTabs
            size="sm"
            value={activityTab}
            onChange={setActivityTab}
            options={[
              { value: 'recent', label: 'Recent', badge: transactions.length },
              { value: 'due', label: 'Due Soon', badge: obligations.length },
            ]}
          />
          <button
            type="button"
            onClick={() => onNavigateToTab(activityTab === 'recent' ? 'transactions' : 'bills')}
            className="text-xs font-bold text-[#0B1F3B] dark:text-[#C9A24E] hover:underline"
          >
            {activityTab === 'recent' ? 'All transactions' : 'All schedules'}
          </button>
        </div>

        {activityTab === 'recent' ? (
          recentTransactions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Wallet className="w-5 h-5" />}
                title="No transactions recorded"
                description="Add your first income, expense, or transfer in 3 taps."
                actionLabel="Add Transaction"
                onAction={() => onOpenQuickAdd('expense')}
              />
            </div>
          ) : (
            <div className="divide-y divide-[#0B1F3B]/8 dark:divide-white/8">
              {recentTransactions.map((tx) => {
                const cls = classifyTransaction(tx);
                const amountColor = cls.isTransfer
                  ? 'text-[#0B1F3B] dark:text-[#C9A24E]'
                  : cls.cashDelta >= 0
                  ? 'text-[#16A34A] dark:text-[#4ADE80]'
                  : 'text-[#DC2626] dark:text-[#FB7185]';

                return (
                  <div
                    key={tx.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F4F6F9]/75 dark:hover:bg-[#16233B] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          cls.isTransfer
                            ? 'bg-[#E8EDF4] text-[#0B1F3B] dark:bg-[#16233B] dark:text-[#C9A24E]'
                            : cls.cashDelta >= 0
                            ? 'bg-[#DCFCE7] text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]'
                            : 'ft-well text-[#4B5563] dark:text-[#CBD5E1]'
                        }`}
                      >
                        {cls.isTransfer ? (
                          <ArrowLeftRight className="w-4 h-4" />
                        ) : cls.cashDelta >= 0 ? (
                          <ArrowDownRight className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                          {tx.title}
                        </div>
                        <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1.5 mt-0.5 truncate">
                          <span className="font-mono-numbers">{formatFriendlyDate(tx.date, todayIST)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{CATEGORY_LABELS[tx.category] || tx.category}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`text-sm font-mono-numbers font-bold mr-1 ${amountColor}`}>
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
                        className="ft-btn min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] text-[#6B7280] hover:text-[#0B1F3B] dark:hover:text-[#C9A24E] rounded-xl hover:bg-[#EDF1F7] dark:hover:bg-[#16233B] flex items-center justify-center"
                        aria-label={`Edit ${tx.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTx(tx)}
                        className="ft-btn hidden sm:flex min-w-[34px] min-h-[34px] text-[#6B7280] hover:text-[#DC2626] dark:hover:text-[#FB7185] rounded-xl hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/15 items-center justify-center"
                        aria-label={`Delete ${tx.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : obligations.length === 0 ? (
          <div className="py-10 text-center space-y-2 px-4">
            <CalendarClock className="w-5 h-5 text-[#6B7280] mx-auto" />
            <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
              No overdue or upcoming obligations due soon.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#0B1F3B]/8 dark:divide-white/8">
            {obligations.slice(0, 5).map((item) => {
              const isOverdue = item.status === 'overdue';
              const isToday = item.status === 'due_today';
              return (
                <div
                  key={item.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                        {fmt(item.remainingAmount)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isOverdue
                            ? 'text-[#DC2626] dark:text-[#FB7185] font-semibold'
                            : isToday
                            ? 'text-[#D97706] dark:text-[#FBBF24] font-semibold'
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
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPayingBill(item.recurringItem!);
                        setBillActualAmount(String(item.remainingAmount));
                        setBillPayDate(todayIST);
                      }}
                    >
                      {item.kind === 'salary' ? 'Credit' : 'Pay'}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigateToTab('lending')}
                    >
                      Collect
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>

      {/* Quick Bill Pay Modal */}
      <ModalSheet
        isOpen={!!payingBill}
        onClose={() => setPayingBill(null)}
        title={payingBill?.type === 'income' ? 'Confirm Salary / Inflow' : 'Record Bill Payment'}
        subtitle={
          payingBill
            ? `Expected: ${formatCurrency(payingBill.amount, currency, { notation })}`
            : undefined
        }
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
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Actual Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={billActualAmount}
                onChange={(e) => setBillActualAmount(e.target.value)}
                className="ft-input w-full h-11 px-3 rounded-xl text-base font-mono-numbers font-bold"
                required
              />
            </div>

            {payingBill.amount > 0 && (
              <TactileSlider
                label="Quick Adjust"
                value={parseFloat(billActualAmount || '0') || 0}
                min={0}
                max={Math.round(payingBill.amount * 1.5)}
                step={Math.max(10, Math.round(payingBill.amount / 20))}
                onChange={(v) => setBillActualAmount(String(v))}
                formatValue={(v) => fmt(v)}
                presets={[
                  { label: '50%', value: Math.round(payingBill.amount * 0.5) },
                  { label: '100%', value: payingBill.amount },
                ]}
              />
            )}

            <div>
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Actual Payment / Receipt Date
              </label>
              <input
                type="date"
                value={billPayDate}
                onChange={(e) => setBillPayDate(e.target.value)}
                className="ft-input w-full h-11 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>

            <Button type="submit" variant="primary" size="md" className="w-full">
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm Payment</span>
            </Button>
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
          <div className="grid grid-cols-2 gap-2.5">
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
                className={`ft-btn p-2.5 rounded-xl border text-xs font-semibold text-left ${
                  fundingSource === src.id
                    ? 'border-[#0B1F3B] bg-[#0B1F3B] text-white dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
                    : 'border-[#0B1F3B]/15 dark:border-white/12 bg-[#FFFFFF] dark:bg-[#111B2E] text-[#4B5563] dark:text-[#CBD5E1]'
                }`}
              >
                {src.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Explanation
            </label>
            <textarea
              value={deficitExplanation}
              onChange={(e) => setDeficitExplanation(e.target.value)}
              rows={3}
              placeholder="Briefly note how the shortfall was covered..."
              className="ft-input w-full p-3 rounded-xl text-sm resize-none"
              required
            />
          </div>

          <div className="flex gap-2.5">
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                setDismissedDeficitMonth(selectedMonthKey);
                setIsDeficitModalOpen(false);
              }}
              className="flex-1"
            >
              Later
            </Button>
            <Button type="submit" variant="primary" size="md" className="flex-1">
              Save Note
            </Button>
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
