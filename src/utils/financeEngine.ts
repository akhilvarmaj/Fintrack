import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DebtRecord,
  BusinessInvestment,
  DividendRecord,
} from '../types/finance';
import {
  WorkingDaysRule,
  getTodayIST,
  parseDateOnly,
  formatDateOnly,
  clampDayToMonth,
  getDaysInMonth,
  diffCalendarDays,
  addDaysToDateOnly,
  getLastWorkingDayOfMonth,
  getISOWeekKey,
  normalizeToISTDateOnly,
} from './dates';

export interface TransactionClassification {
  cashDelta: number;
  isCashInflow: boolean;
  isCashOutflow: boolean;
  isIncomeReportable: boolean;
  isExpenseReportable: boolean;
  isLoanDisbursement: boolean;
  isLoanPrincipalReturn: boolean;
  isBorrowingReceived: boolean;
  isDebtPrincipalRepayment: boolean;
  isBusinessCapitalOut: boolean;
  isBusinessCapitalReturn: boolean;
  isTransfer: boolean;
  isValid: boolean;
  validationError?: string;
}

export function classifyTransaction(tx: Transaction): TransactionClassification {
  if (!tx || typeof tx.amount !== 'number' || !Number.isFinite(tx.amount) || tx.amount < 0) {
    return {
      cashDelta: 0,
      isCashInflow: false,
      isCashOutflow: false,
      isIncomeReportable: false,
      isExpenseReportable: false,
      isLoanDisbursement: false,
      isLoanPrincipalReturn: false,
      isBorrowingReceived: false,
      isDebtPrincipalRepayment: false,
      isBusinessCapitalOut: false,
      isBusinessCapitalReturn: false,
      isTransfer: false,
      isValid: false,
      validationError: `Invalid amount on transaction "${tx?.title || tx?.id || 'unknown'}"`,
    };
  }

  const amount = tx.amount;

  if (tx.type === 'transfer' || tx.category === 'internal_transfer') {
    return {
      cashDelta: 0,
      isCashInflow: false,
      isCashOutflow: false,
      isIncomeReportable: false,
      isExpenseReportable: false,
      isLoanDisbursement: false,
      isLoanPrincipalReturn: false,
      isBorrowingReceived: false,
      isDebtPrincipalRepayment: false,
      isBusinessCapitalOut: false,
      isBusinessCapitalReturn: false,
      isTransfer: true,
      isValid: true,
    };
  }

  if (tx.category === 'loan_disbursement') {
    return {
      cashDelta: -amount,
      isCashInflow: false,
      isCashOutflow: true,
      isIncomeReportable: false,
      isExpenseReportable: false,
      isLoanDisbursement: true,
      isLoanPrincipalReturn: false,
      isBorrowingReceived: false,
      isDebtPrincipalRepayment: false,
      isBusinessCapitalOut: false,
      isBusinessCapitalReturn: false,
      isTransfer: false,
      isValid: true,
    };
  }

  if (tx.category === 'loan_principal') {
    return {
      cashDelta: amount,
      isCashInflow: true,
      isCashOutflow: false,
      isIncomeReportable: false, // Principal returned is NOT income
      isExpenseReportable: false,
      isLoanDisbursement: false,
      isLoanPrincipalReturn: true,
      isBorrowingReceived: false,
      isDebtPrincipalRepayment: false,
      isBusinessCapitalOut: false,
      isBusinessCapitalReturn: false,
      isTransfer: false,
      isValid: true,
    };
  }

  if (tx.category === 'borrowing_received') {
    return {
      cashDelta: amount,
      isCashInflow: true,
      isCashOutflow: false,
      isIncomeReportable: false, // Borrowed cash creates liability, not earned income
      isExpenseReportable: false,
      isLoanDisbursement: false,
      isLoanPrincipalReturn: false,
      isBorrowingReceived: true,
      isDebtPrincipalRepayment: false,
      isBusinessCapitalOut: false,
      isBusinessCapitalReturn: false,
      isTransfer: false,
      isValid: true,
    };
  }

  if (tx.category === 'debt_principal') {
    return {
      cashDelta: -amount,
      isCashInflow: false,
      isCashOutflow: true,
      isIncomeReportable: false,
      isExpenseReportable: false, // Debt principal repayment reduces liability, not ordinary expense
      isLoanDisbursement: false,
      isLoanPrincipalReturn: false,
      isBorrowingReceived: false,
      isDebtPrincipalRepayment: true,
      isBusinessCapitalOut: false,
      isBusinessCapitalReturn: false,
      isTransfer: false,
      isValid: true,
    };
  }

  if (tx.category === 'investment') {
    return {
      cashDelta: -amount,
      isCashInflow: false,
      isCashOutflow: true,
      isIncomeReportable: false,
      isExpenseReportable: false, // Capital movement, not operating expense
      isLoanDisbursement: false,
      isLoanPrincipalReturn: false,
      isBorrowingReceived: false,
      isDebtPrincipalRepayment: false,
      isBusinessCapitalOut: true,
      isBusinessCapitalReturn: false,
      isTransfer: false,
      isValid: true,
    };
  }

  if (tx.category === 'business_capital_return') {
    return {
      cashDelta: amount,
      isCashInflow: true,
      isCashOutflow: false,
      isIncomeReportable: false, // Capital returned is NOT profit/dividend income
      isExpenseReportable: false,
      isLoanDisbursement: false,
      isLoanPrincipalReturn: false,
      isBorrowingReceived: false,
      isDebtPrincipalRepayment: false,
      isBusinessCapitalOut: false,
      isBusinessCapitalReturn: true,
      isTransfer: false,
      isValid: true,
    };
  }

  if (tx.type === 'income') {
    return {
      cashDelta: amount,
      isCashInflow: true,
      isCashOutflow: false,
      isIncomeReportable: true,
      isExpenseReportable: false,
      isLoanDisbursement: false,
      isLoanPrincipalReturn: false,
      isBorrowingReceived: false,
      isDebtPrincipalRepayment: false,
      isBusinessCapitalOut: false,
      isBusinessCapitalReturn: false,
      isTransfer: false,
      isValid: true,
    };
  }

  // Standard expense (including debt_interest, rent, utility, groceries, etc.)
  return {
    cashDelta: -amount,
    isCashInflow: false,
    isCashOutflow: true,
    isIncomeReportable: false,
    isExpenseReportable: true,
    isLoanDisbursement: false,
    isLoanPrincipalReturn: false,
    isBorrowingReceived: false,
    isDebtPrincipalRepayment: false,
    isBusinessCapitalOut: false,
    isBusinessCapitalReturn: false,
    isTransfer: false,
    isValid: true,
  };
}

export interface CashBalanceSummary {
  openingBalance: number;
  anchoredMonthKey?: string;
  cashInflows: number;
  cashOutflows: number;
  availableCash: number; // NEVER clamped with Math.max(0, ...)
  earnedIncome: number;
  operatingExpenses: number;
  netOperatingCashFlow: number;
  netCashChange: number;
  loanDisbursedOutflow: number;
  loanPrincipalInflow: number;
  borrowingInflow: number;
  debtPrincipalOutflow: number;
  businessCapitalOutflow: number;
  businessCapitalReturnInflow: number;
  invalidTransactions: string[];
}

export function calculateCashBalances(
  transactions: Transaction[],
  openingBalance: number = 0,
  upToDateStr?: string,
  monthlyOpeningOverrides?: Record<string, number>
): CashBalanceSummary {
  const safeOpening = Number.isFinite(openingBalance) ? openingBalance : 0;
  let cashInflows = 0;
  let cashOutflows = 0;
  let earnedIncome = 0;
  let operatingExpenses = 0;
  let loanDisbursedOutflow = 0;
  let loanPrincipalInflow = 0;
  let borrowingInflow = 0;
  let debtPrincipalOutflow = 0;
  let businessCapitalOutflow = 0;
  let businessCapitalReturnInflow = 0;
  const invalidTransactions: string[] = [];

  for (const tx of transactions) {
    const txDate = normalizeToISTDateOnly(tx.date);
    if (!txDate) {
      invalidTransactions.push(`Invalid date on transaction "${tx.title || tx.id}"`);
      continue;
    }
    if (upToDateStr && txDate > upToDateStr) {
      continue;
    }

    const c = classifyTransaction(tx);
    if (!c.isValid) {
      if (c.validationError) invalidTransactions.push(c.validationError);
      continue;
    }

    if (c.isCashInflow) cashInflows += tx.amount;
    if (c.isCashOutflow) cashOutflows += tx.amount;
    if (c.isIncomeReportable) earnedIncome += tx.amount;
    if (c.isExpenseReportable) operatingExpenses += tx.amount;
    if (c.isLoanDisbursement) loanDisbursedOutflow += tx.amount;
    if (c.isLoanPrincipalReturn) loanPrincipalInflow += tx.amount;
    if (c.isBorrowingReceived) borrowingInflow += tx.amount;
    if (c.isDebtPrincipalRepayment) debtPrincipalOutflow += tx.amount;
    if (c.isBusinessCapitalOut) businessCapitalOutflow += tx.amount;
    if (c.isBusinessCapitalReturn) businessCapitalReturnInflow += tx.amount;
  }

  // If global openingBalance is 0/unset and v3.1 per-month openingBalances exist,
  // anchor from the latest applicable monthly opening balance up to cutoffDate.
  let anchoredMonthKey: string | undefined;
  let effectiveOpeningForCash = safeOpening;
  let availableCash = safeOpening + cashInflows - cashOutflows;

  if (
    safeOpening === 0 &&
    monthlyOpeningOverrides &&
    typeof monthlyOpeningOverrides === 'object'
  ) {
    const cutoffMonth = (upToDateStr || getTodayIST()).slice(0, 7);
    const validMonths = Object.keys(monthlyOpeningOverrides)
      .filter(
        (mk) =>
          /^\d{4}-\d{2}$/.test(mk) &&
          mk <= cutoffMonth &&
          Number.isFinite(monthlyOpeningOverrides[mk])
      )
      .sort();
    if (validMonths.length > 0) {
      const latestMonth = validMonths[validMonths.length - 1];
      const anchorStart = `${latestMonth}-01`;
      let sinceAnchorDelta = 0;
      for (const tx of transactions) {
        const txDate = normalizeToISTDateOnly(tx.date);
        if (!txDate || txDate < anchorStart) continue;
        if (upToDateStr && txDate > upToDateStr) continue;
        const c = classifyTransaction(tx);
        if (!c.isValid) continue;
        sinceAnchorDelta += c.cashDelta;
      }
      anchoredMonthKey = latestMonth;
      effectiveOpeningForCash = monthlyOpeningOverrides[latestMonth];
      availableCash = effectiveOpeningForCash + sinceAnchorDelta;
    }
  }

  return {
    openingBalance: effectiveOpeningForCash,
    anchoredMonthKey,
    cashInflows,
    cashOutflows,
    availableCash,
    earnedIncome,
    operatingExpenses,
    netOperatingCashFlow: earnedIncome - operatingExpenses,
    netCashChange: cashInflows - cashOutflows,
    loanDisbursedOutflow,
    loanPrincipalInflow,
    borrowingInflow,
    debtPrincipalOutflow,
    businessCapitalOutflow,
    businessCapitalReturnInflow,
    invalidTransactions,
  };
}

export interface DailyBalancePoint {
  date: string;
  inflows: number;
  outflows: number;
  earnedIncome: number;
  operatingExpenses: number;
  netCashChange: number;
  closingBalance: number;
}

export interface MonthlyHistoricalReport {
  monthKey: string;
  openingBalance: number;
  closingBalance: number;
  monthInflows: number;
  monthOutflows: number;
  monthIncome: number;
  monthExpenses: number;
  monthNetOperatingFlow: number;
  monthNetCashChange: number;
  cumulativeIncome: number;
  cumulativeExpenses: number;
  dailyBalances: DailyBalancePoint[];
}

export function calculateHistoricalBalances(
  transactions: Transaction[],
  openingBalance: number = 0,
  year: number,
  month1to12: number,
  monthlyOpeningOverrides?: Record<string, number>
): MonthlyHistoricalReport {
  const monthKey = `${year}-${String(month1to12).padStart(2, '0')}`;
  const firstDayStr = formatDateOnly(year, month1to12, 1);
  const daysInMonth = getDaysInMonth(year, month1to12);
  const lastDayStr = formatDateOnly(year, month1to12, daysInMonth);

  const safeOpening = Number.isFinite(openingBalance) ? openingBalance : 0;

  let priorDelta = 0;
  let cumulativeIncome = 0;
  let cumulativeExpenses = 0;
  let monthInflows = 0;
  let monthOutflows = 0;
  let monthIncome = 0;
  let monthExpenses = 0;

  const dailyMap = new Map<
    string,
    { inflows: number; outflows: number; earnedIncome: number; operatingExpenses: number }
  >();

  for (const tx of transactions) {
    const txDate = normalizeToISTDateOnly(tx.date);
    if (!txDate) continue;
    const c = classifyTransaction(tx);
    if (!c.isValid) continue;

    if (txDate <= lastDayStr) {
      if (c.isIncomeReportable) cumulativeIncome += tx.amount;
      if (c.isExpenseReportable) cumulativeExpenses += tx.amount;
    }

    if (txDate < firstDayStr) {
      priorDelta += c.cashDelta;
    } else if (txDate <= lastDayStr) {
      if (c.isCashInflow) monthInflows += tx.amount;
      if (c.isCashOutflow) monthOutflows += tx.amount;
      if (c.isIncomeReportable) monthIncome += tx.amount;
      if (c.isExpenseReportable) monthExpenses += tx.amount;

      const bucket = dailyMap.get(txDate) || {
        inflows: 0,
        outflows: 0,
        earnedIncome: 0,
        operatingExpenses: 0,
      };
      if (c.isCashInflow) bucket.inflows += tx.amount;
      if (c.isCashOutflow) bucket.outflows += tx.amount;
      if (c.isIncomeReportable) bucket.earnedIncome += tx.amount;
      if (c.isExpenseReportable) bucket.operatingExpenses += tx.amount;
      dailyMap.set(txDate, bucket);
    }
  }

  const hasMonthOverride =
    safeOpening === 0 &&
    monthlyOpeningOverrides &&
    Number.isFinite(monthlyOpeningOverrides[monthKey]);
  const monthOpeningBalance = hasMonthOverride
    ? monthlyOpeningOverrides![monthKey]
    : safeOpening + priorDelta;
  let runningBalance = monthOpeningBalance;
  const dailyBalances: DailyBalancePoint[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = formatDateOnly(year, month1to12, day);
    const bucket = dailyMap.get(dateStr) || {
      inflows: 0,
      outflows: 0,
      earnedIncome: 0,
      operatingExpenses: 0,
    };
    const netCashChange = bucket.inflows - bucket.outflows;
    runningBalance += netCashChange;
    dailyBalances.push({
      date: dateStr,
      inflows: bucket.inflows,
      outflows: bucket.outflows,
      earnedIncome: bucket.earnedIncome,
      operatingExpenses: bucket.operatingExpenses,
      netCashChange,
      closingBalance: runningBalance,
    });
  }

  return {
    monthKey,
    openingBalance: monthOpeningBalance,
    closingBalance: runningBalance,
    monthInflows,
    monthOutflows,
    monthIncome,
    monthExpenses,
    monthNetOperatingFlow: monthIncome - monthExpenses,
    monthNetCashChange: monthInflows - monthOutflows,
    cumulativeIncome,
    cumulativeExpenses,
    dailyBalances,
  };
}

export type RecurringOccurrenceStatus =
  | 'paid'
  | 'partially_paid'
  | 'due_today'
  | 'due_soon'
  | 'upcoming'
  | 'overdue'
  | 'skipped';

export interface RecurringOccurrenceDetails {
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  dueDateStr: string;
  status: RecurringOccurrenceStatus;
  daysDiff: number; // positive = days until due; negative or abs = days overdue
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  variance: number; // paidAmount - expectedAmount
  paymentCount: number;
  payments: Transaction[];
  isLastWorkingDayApplied: boolean;
}

function getPeriodWindowForRecurring(
  item: RecurringItem,
  referenceDateStr: string,
  defaultWorkingDaysRule: WorkingDaysRule
): {
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  dueDateStr: string;
  isLastWorkingDayApplied: boolean;
} {
  const parsed = parseDateOnly(referenceDateStr) || parseDateOnly(getTodayIST())!;
  const { year, month } = parsed;

  if (item.frequency === 'weekly') {
    const utcRef = new Date(Date.UTC(year, month - 1, parsed.day));
    const dowMon0 = (utcRef.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
    const weekStart = addDaysToDateOnly(referenceDateStr, -dowMon0);
    const weekEnd = addDaysToDateOnly(weekStart, 6);
    const targetOffset = Math.max(0, Math.min(6, (item.dueDay || 1) - 1));
    const defaultDue = addDaysToDateOnly(weekStart, targetOffset);
    const periodKey = getISOWeekKey(referenceDateStr);
    const manualDue = item.manualDueOverrideByPeriod?.[periodKey];
    return {
      periodKey,
      periodStart: weekStart,
      periodEnd: weekEnd,
      dueDateStr: manualDue && parseDateOnly(manualDue) ? manualDue : defaultDue,
      isLastWorkingDayApplied: false,
    };
  }

  if (item.frequency === 'yearly') {
    const anchor = item.anchorDate ? parseDateOnly(item.anchorDate) : null;
    const targetMonth = anchor ? anchor.month : month;
    const periodKey = `${year}`;
    const periodStart = `${year}-01-01`;
    const periodEnd = `${year}-12-31`;
    const clampedDay = clampDayToMonth(year, targetMonth, item.dueDay || anchor?.day || 1);
    const defaultDue = formatDateOnly(year, targetMonth, clampedDay);
    const manualDue = item.manualDueOverrideByPeriod?.[periodKey];
    return {
      periodKey,
      periodStart,
      periodEnd,
      dueDateStr: manualDue && parseDateOnly(manualDue) ? manualDue : defaultDue,
      isLastWorkingDayApplied: false,
    };
  }

  if (item.frequency === 'quarterly') {
    const quarterIndex = Math.floor((month - 1) / 3); // 0..3
    const qStartMonth = quarterIndex * 3 + 1;
    const qEndMonth = qStartMonth + 2;
    const periodKey = `${year}-Q${quarterIndex + 1}`;
    const periodStart = formatDateOnly(year, qStartMonth, 1);
    const periodEnd = formatDateOnly(year, qEndMonth, getDaysInMonth(year, qEndMonth));
    const anchor = item.anchorDate ? parseDateOnly(item.anchorDate) : null;
    const offsetInQuarter = anchor ? (anchor.month - 1) % 3 : 2;
    const dueMonth = qStartMonth + offsetInQuarter;
    const defaultDue = formatDateOnly(year, dueMonth, clampDayToMonth(year, dueMonth, item.dueDay || 1));
    const manualDue = item.manualDueOverrideByPeriod?.[periodKey];
    return {
      periodKey,
      periodStart,
      periodEnd,
      dueDateStr: manualDue && parseDateOnly(manualDue) ? manualDue : defaultDue,
      isLastWorkingDayApplied: false,
    };
  }

  if (item.frequency === 'custom' && item.customIntervalDays && item.customIntervalDays > 0) {
    const anchor = item.anchorDate && parseDateOnly(item.anchorDate) ? item.anchorDate : referenceDateStr;
    const interval = Math.max(1, Math.floor(item.customIntervalDays));
    const daysSinceAnchor = diffCalendarDays(referenceDateStr, anchor);
    const cycleIdx = daysSinceAnchor >= 0 ? Math.floor(daysSinceAnchor / interval) : 0;
    const periodStart = addDaysToDateOnly(anchor, cycleIdx * interval);
    const periodEnd = addDaysToDateOnly(periodStart, interval - 1);
    const periodKey = `C-${periodStart}`;
    const manualDue = item.manualDueOverrideByPeriod?.[periodKey];
    return {
      periodKey,
      periodStart,
      periodEnd,
      dueDateStr: manualDue && parseDateOnly(manualDue) ? manualDue : periodStart,
      isLastWorkingDayApplied: false,
    };
  }

  // Default: monthly
  const periodKey = `${year}-${String(month).padStart(2, '0')}`;
  const periodStart = formatDateOnly(year, month, 1);
  const periodEnd = formatDateOnly(year, month, getDaysInMonth(year, month));
  const manualDue = item.manualDueOverrideByPeriod?.[periodKey];

  if (item.isLastWorkingDay) {
    const lwd = getLastWorkingDayOfMonth(
      year,
      month - 1,
      item.workingDaysRule || defaultWorkingDaysRule,
      manualDue
    );
    return {
      periodKey,
      periodStart,
      periodEnd,
      dueDateStr: lwd.dateStr,
      isLastWorkingDayApplied: true,
    };
  }

  const clampedDay = clampDayToMonth(year, month, item.dueDay || 1);
  const defaultDue = formatDateOnly(year, month, clampedDay);
  return {
    periodKey,
    periodStart,
    periodEnd,
    dueDateStr: manualDue && parseDateOnly(manualDue) ? manualDue : defaultDue,
    isLastWorkingDayApplied: false,
  };
}

export function getRecurringOccurrenceStatus(
  item: RecurringItem,
  transactions: Transaction[],
  referenceDateStr: string = getTodayIST(),
  defaultWorkingDaysRule: WorkingDaysRule = 'mon_sat'
): RecurringOccurrenceDetails {
  const { periodKey, periodStart, periodEnd, dueDateStr, isLastWorkingDayApplied } =
    getPeriodWindowForRecurring(item, referenceDateStr, defaultWorkingDaysRule);

  const expectedAmount = Number.isFinite(item.amount) ? item.amount : 0;

  if (item.skippedPeriods?.includes(periodKey)) {
    return {
      periodKey,
      periodStart,
      periodEnd,
      dueDateStr,
      status: 'skipped',
      daysDiff: 0,
      expectedAmount,
      paidAmount: 0,
      remainingAmount: 0,
      variance: 0,
      paymentCount: 0,
      payments: [],
      isLastWorkingDayApplied,
    };
  }

  // Match transactions explicitly linked to this recurring item AND this period
  // (or whose date / salaryPeriod falls inside the current period if recurringPeriodKey wasn't stored)
  const matchedPayments = transactions.filter((tx) => {
    if (tx.recurringId !== item.id) return false;
    if (tx.recurringPeriodKey) {
      return tx.recurringPeriodKey === periodKey;
    }
    if (item.category === 'salary' && tx.salaryPeriod) {
      return tx.salaryPeriod === periodKey;
    }
    const txDate = normalizeToISTDateOnly(tx.date);
    return txDate >= periodStart && txDate <= periodEnd;
  });

  let paidAmount = matchedPayments.reduce(
    (sum, tx) => sum + (Number.isFinite(tx.amount) ? tx.amount : 0),
    0
  );

  // Backward compatibility: legacy recurring records marked paid via lastPaidDate without linked tx
  if (matchedPayments.length === 0 && item.lastPaidDate) {
    const legacyPaidDate = normalizeToISTDateOnly(item.lastPaidDate);
    if (legacyPaidDate && legacyPaidDate >= periodStart && legacyPaidDate <= periodEnd) {
      paidAmount = expectedAmount;
    }
  }

  const remainingAmount = Math.max(0, expectedAmount - paidAmount);
  const variance = paidAmount - expectedAmount;

  if (paidAmount >= expectedAmount && (paidAmount > 0 || matchedPayments.length > 0)) {
    return {
      periodKey,
      periodStart,
      periodEnd,
      dueDateStr,
      status: 'paid',
      daysDiff: 0,
      expectedAmount,
      paidAmount,
      remainingAmount: 0,
      variance,
      paymentCount: matchedPayments.length || 1,
      payments: matchedPayments,
      isLastWorkingDayApplied,
    };
  }

  if (paidAmount > 0 && paidAmount < expectedAmount) {
    const rawDiff = diffCalendarDays(dueDateStr, referenceDateStr);
    return {
      periodKey,
      periodStart,
      periodEnd,
      dueDateStr,
      status: rawDiff < 0 ? 'overdue' : 'partially_paid',
      daysDiff: rawDiff < 0 ? Math.abs(rawDiff) : rawDiff,
      expectedAmount,
      paidAmount,
      remainingAmount,
      variance,
      paymentCount: matchedPayments.length,
      payments: matchedPayments,
      isLastWorkingDayApplied,
    };
  }

  const rawDiff = diffCalendarDays(dueDateStr, referenceDateStr);
  const reminderWindow = Math.max(1, item.autoReminderDays || 4);

  let status: RecurringOccurrenceStatus = 'upcoming';
  if (rawDiff === 0) status = 'due_today';
  else if (rawDiff < 0) status = 'overdue';
  else if (rawDiff <= reminderWindow) status = 'due_soon';

  return {
    periodKey,
    periodStart,
    periodEnd,
    dueDateStr,
    status,
    daysDiff: rawDiff < 0 ? Math.abs(rawDiff) : rawDiff,
    expectedAmount,
    paidAmount: 0,
    remainingAmount: expectedAmount,
    variance: -expectedAmount,
    paymentCount: 0,
    payments: [],
    isLastWorkingDayApplied,
  };
}

export interface SalaryReport {
  mode: 'cash_flow' | 'income_period';
  monthKey: string;
  expectedSalary: number;
  receivedSalary: number;
  pendingSalary: number;
  schedules: Array<{
    item: RecurringItem;
    expectedDate: string;
    periodKey: string;
    expectedAmount: number;
    receivedAmount: number;
    actualDates: string[];
    status: RecurringOccurrenceStatus;
  }>;
  salaryTransactions: Transaction[];
}

export function calculateSalaryReport(
  transactions: Transaction[],
  recurring: RecurringItem[],
  year: number,
  month1to12: number,
  mode: 'cash_flow' | 'income_period' = 'cash_flow',
  defaultWorkingDaysRule: WorkingDaysRule = 'mon_sat'
): SalaryReport {
  const monthKey = `${year}-${String(month1to12).padStart(2, '0')}`;
  const midMonthRef = formatDateOnly(year, month1to12, 15);

  const salaryTransactions = transactions.filter((tx) => {
    if (tx.type !== 'income' || tx.category !== 'salary') return false;
    const txDate = normalizeToISTDateOnly(tx.date);
    if (!txDate) return false;
    if (mode === 'income_period') {
      const period = tx.salaryPeriod || txDate.slice(0, 7);
      return period === monthKey;
    }
    return txDate.startsWith(monthKey);
  });

  const salarySchedules = recurring.filter(
    (r) => r.type === 'income' && r.category === 'salary' && r.status === 'active'
  );

  const schedules = salarySchedules.map((item) => {
    const occurrence = getRecurringOccurrenceStatus(
      item,
      transactions,
      midMonthRef,
      defaultWorkingDaysRule
    );

    const matchedInMode = salaryTransactions.filter((tx) => {
      if (tx.recurringId === item.id) {
        if (mode === 'income_period') {
          return (tx.salaryPeriod || tx.date.slice(0, 7)) === monthKey;
        }
        return tx.date.startsWith(monthKey);
      }
      return false;
    });

    const receivedAmount =
      matchedInMode.length > 0
        ? matchedInMode.reduce((s, t) => s + t.amount, 0)
        : occurrence.paidAmount;

    return {
      item,
      expectedDate: occurrence.dueDateStr,
      periodKey: monthKey,
      expectedAmount: item.amount,
      receivedAmount,
      actualDates: matchedInMode.map((t) => t.date),
      status:
        receivedAmount >= item.amount
          ? ('paid' as const)
          : receivedAmount > 0
          ? ('partially_paid' as const)
          : occurrence.status,
    };
  });

  const expectedSalary = schedules.reduce((s, x) => s + x.expectedAmount, 0);
  const receivedSalary = salaryTransactions.reduce((s, t) => s + t.amount, 0);

  return {
    mode,
    monthKey,
    expectedSalary,
    receivedSalary,
    pendingSalary: Math.max(0, expectedSalary - receivedSalary),
    schedules,
    salaryTransactions,
  };
}

export interface LoanCalculatedSummary {
  loan: LoanRecord;
  monthlyInterestExpected: number;
  currentCycleDueDate: string;
  currentCycleMonthKey: string;
  interestPaidCurrentCycle: number;
  interestOutstandingCurrentCycle: number;
  totalInterestReceivedAllTime: number;
  totalPrincipalRepaidAllTime: number;
  dueStatus: 'paid' | 'partially_paid' | 'due_today' | 'due_soon' | 'upcoming' | 'overdue' | 'not_yet_due' | 'paused' | 'cleared';
  daysDiff: number;
  needsFirstDueDateConfirmation: boolean;
}

export interface LendingPortfolioSummary {
  totalOriginalPrincipal: number;
  totalOutstandingPrincipal: number;
  totalInterestReceivedAllTime: number;
  totalCurrentCycleInterestDue: number;
  totalCurrentCycleInterestReceived: number;
  totalCurrentCycleInterestOutstanding: number;
  overdueInterestAmount: number;
  overdueLoanCount: number;
  loanDetails: LoanCalculatedSummary[];
}

export function getLoanExpectedInterestForMonth(loan: LoanRecord, monthKey: string): number {
  if (loan.interestOverridesByMonth && loan.interestOverridesByMonth[monthKey] !== undefined) {
    return Math.max(0, loan.interestOverridesByMonth[monthKey]);
  }
  if (loan.currentMonthInterestOverride !== undefined && monthKey === getTodayIST().slice(0, 7)) {
    return Math.max(0, loan.currentMonthInterestOverride);
  }
  if (loan.interestCalculationMethod === 'fixed_monthly') {
    return Math.max(0, loan.interestRatePercent);
  }
  const principal = Math.max(0, loan.remainingPrincipal);
  const rate = Math.max(0, loan.interestRatePercent);
  return Math.round(((principal * rate) / 100) * 100) / 100;
}

export function calculateLoanMetrics(
  loans: LoanRecord[],
  referenceDateStr: string = getTodayIST()
): LendingPortfolioSummary {
  const refParsed = parseDateOnly(referenceDateStr) || parseDateOnly(getTodayIST())!;
  const monthKey = `${refParsed.year}-${String(refParsed.month).padStart(2, '0')}`;

  let totalOriginalPrincipal = 0;
  let totalOutstandingPrincipal = 0;
  let totalInterestReceivedAllTime = 0;
  let totalCurrentCycleInterestDue = 0;
  let totalCurrentCycleInterestReceived = 0;
  let totalCurrentCycleInterestOutstanding = 0;
  let overdueInterestAmount = 0;
  let overdueLoanCount = 0;

  const loanDetails: LoanCalculatedSummary[] = loans.map((loan) => {
    const safePrincipal = Number.isFinite(loan.principalAmount) ? Math.max(0, loan.principalAmount) : 0;
    const safeRemaining = Number.isFinite(loan.remainingPrincipal) ? Math.max(0, loan.remainingPrincipal) : 0;
    totalOriginalPrincipal += safePrincipal;
    totalOutstandingPrincipal += safeRemaining;

    let interestAllTime = 0;
    let principalRepaidAllTime = 0;
    let interestPaidCurrentCycle = 0;

    for (const rep of loan.repaymentHistory || []) {
      const repDate = normalizeToISTDateOnly(rep.date);
      const repPeriod = rep.periodKey || (repDate ? repDate.slice(0, 7) : '');
      const intAmt =
        rep.type === 'interest'
          ? rep.amount
          : rep.type === 'combined'
          ? rep.interestComponent || 0
          : 0;
      const prinAmt =
        rep.type === 'principal'
          ? rep.amount
          : rep.type === 'combined'
          ? rep.principalComponent || 0
          : 0;

      interestAllTime += Number.isFinite(intAmt) ? intAmt : 0;
      principalRepaidAllTime += Number.isFinite(prinAmt) ? prinAmt : 0;

      if (repPeriod === monthKey) {
        interestPaidCurrentCycle += Number.isFinite(intAmt) ? intAmt : 0;
      }
    }

    totalInterestReceivedAllTime += interestAllTime;

    const clampedDueDay = clampDayToMonth(
      refParsed.year,
      refParsed.month,
      loan.monthlyInterestDueDay || 1
    );
    const currentCycleDueDate = formatDateOnly(refParsed.year, refParsed.month, clampedDueDay);

    if (loan.status === 'cleared' || safeRemaining === 0) {
      return {
        loan,
        monthlyInterestExpected: 0,
        currentCycleDueDate,
        currentCycleMonthKey: monthKey,
        interestPaidCurrentCycle,
        interestOutstandingCurrentCycle: 0,
        totalInterestReceivedAllTime: interestAllTime,
        totalPrincipalRepaidAllTime: principalRepaidAllTime,
        dueStatus: 'cleared',
        daysDiff: 0,
        needsFirstDueDateConfirmation: false,
      };
    }

    if (loan.status === 'paused' || loan.recurring === false) {
      return {
        loan,
        monthlyInterestExpected: 0,
        currentCycleDueDate,
        currentCycleMonthKey: monthKey,
        interestPaidCurrentCycle,
        interestOutstandingCurrentCycle: 0,
        totalInterestReceivedAllTime: interestAllTime,
        totalPrincipalRepaidAllTime: principalRepaidAllTime,
        dueStatus: 'paused',
        daysDiff: 0,
        needsFirstDueDateConfirmation: false,
      };
    }

    const monthlyInterestExpected = getLoanExpectedInterestForMonth(loan, monthKey);
    const startDateNorm = normalizeToISTDateOnly(loan.startDate);
    const firstDueNorm = loan.firstInterestDueDate
      ? normalizeToISTDateOnly(loan.firstInterestDueDate)
      : '';

    const needsFirstDueDateConfirmation = !firstDueNorm;

    // Determine whether this loan is actually due in the reference month
    let effectiveDueDateThisCycle = currentCycleDueDate;
    let isBeforeFirstDue = false;

    if (firstDueNorm) {
      if (firstDueNorm.slice(0, 7) > monthKey) {
        isBeforeFirstDue = true;
        effectiveDueDateThisCycle = firstDueNorm;
      } else if (firstDueNorm.slice(0, 7) === monthKey) {
        effectiveDueDateThisCycle = firstDueNorm;
      }
    } else if (startDateNorm) {
      // Without explicit firstInterestDueDate, do not mark a newly disbursed loan overdue in its start month
      if (startDateNorm.slice(0, 7) > monthKey) {
        isBeforeFirstDue = true;
      } else if (startDateNorm.slice(0, 7) === monthKey && startDateNorm >= currentCycleDueDate) {
        isBeforeFirstDue = true;
      }
    }

    if (isBeforeFirstDue) {
      const diff = Math.max(0, diffCalendarDays(effectiveDueDateThisCycle, referenceDateStr));
      return {
        loan,
        monthlyInterestExpected,
        currentCycleDueDate: effectiveDueDateThisCycle,
        currentCycleMonthKey: monthKey,
        interestPaidCurrentCycle,
        interestOutstandingCurrentCycle: 0,
        totalInterestReceivedAllTime: interestAllTime,
        totalPrincipalRepaidAllTime: principalRepaidAllTime,
        dueStatus: 'not_yet_due',
        daysDiff: diff,
        needsFirstDueDateConfirmation,
      };
    }

    const outstanding = Math.max(0, monthlyInterestExpected - interestPaidCurrentCycle);
    totalCurrentCycleInterestDue += monthlyInterestExpected;
    totalCurrentCycleInterestReceived += interestPaidCurrentCycle;
    totalCurrentCycleInterestOutstanding += outstanding;

    if (outstanding === 0 && (monthlyInterestExpected > 0 || interestPaidCurrentCycle > 0)) {
      return {
        loan,
        monthlyInterestExpected,
        currentCycleDueDate: effectiveDueDateThisCycle,
        currentCycleMonthKey: monthKey,
        interestPaidCurrentCycle,
        interestOutstandingCurrentCycle: 0,
        totalInterestReceivedAllTime: interestAllTime,
        totalPrincipalRepaidAllTime: principalRepaidAllTime,
        dueStatus: 'paid',
        daysDiff: 0,
        needsFirstDueDateConfirmation,
      };
    }

    const rawDiff = diffCalendarDays(effectiveDueDateThisCycle, referenceDateStr);
    let dueStatus: LoanCalculatedSummary['dueStatus'] = 'upcoming';

    if (rawDiff < 0) {
      dueStatus = 'overdue';
      overdueInterestAmount += outstanding;
      overdueLoanCount += 1;
    } else if (rawDiff === 0) {
      dueStatus = 'due_today';
    } else if (interestPaidCurrentCycle > 0) {
      dueStatus = 'partially_paid';
    } else if (rawDiff <= 4) {
      dueStatus = 'due_soon';
    }

    return {
      loan,
      monthlyInterestExpected,
      currentCycleDueDate: effectiveDueDateThisCycle,
      currentCycleMonthKey: monthKey,
      interestPaidCurrentCycle,
      interestOutstandingCurrentCycle: outstanding,
      totalInterestReceivedAllTime: interestAllTime,
      totalPrincipalRepaidAllTime: principalRepaidAllTime,
      dueStatus,
      daysDiff: rawDiff < 0 ? Math.abs(rawDiff) : rawDiff,
      needsFirstDueDateConfirmation,
    };
  });

  return {
    totalOriginalPrincipal,
    totalOutstandingPrincipal,
    totalInterestReceivedAllTime,
    totalCurrentCycleInterestDue,
    totalCurrentCycleInterestReceived,
    totalCurrentCycleInterestOutstanding,
    overdueInterestAmount,
    overdueLoanCount,
    loanDetails,
  };
}

export interface DebtPortfolioSummary {
  totalBorrowed: number;
  totalOutstandingLiability: number;
  totalPrincipalRepaid: number;
  totalInterestPaid: number;
  activeDebtCount: number;
  clearedDebtCount: number;
}

export function calculateDebtMetrics(debts: DebtRecord[]): DebtPortfolioSummary {
  let totalBorrowed = 0;
  let totalOutstandingLiability = 0;
  let totalPrincipalRepaid = 0;
  let totalInterestPaid = 0;
  let activeDebtCount = 0;
  let clearedDebtCount = 0;

  for (const debt of debts) {
    totalBorrowed += Number.isFinite(debt.borrowedAmount) ? Math.max(0, debt.borrowedAmount) : 0;
    totalOutstandingLiability += Number.isFinite(debt.remainingPrincipal)
      ? Math.max(0, debt.remainingPrincipal)
      : 0;

    if (debt.status === 'cleared' || debt.remainingPrincipal === 0) {
      clearedDebtCount += 1;
    } else if (debt.status === 'active') {
      activeDebtCount += 1;
    }

    for (const rep of debt.repaymentHistory || []) {
      const repType = rep.type || 'principal';
      if (repType === 'principal') totalPrincipalRepaid += rep.amount || 0;
      else if (repType === 'interest') totalInterestPaid += rep.amount || 0;
      else if (repType === 'combined') {
        totalPrincipalRepaid += rep.principalComponent || 0;
        totalInterestPaid += rep.interestComponent || 0;
      }
    }
  }

  return {
    totalBorrowed,
    totalOutstandingLiability,
    totalPrincipalRepaid,
    totalInterestPaid,
    activeDebtCount,
    clearedDebtCount,
  };
}

export interface BusinessPerformanceSummary {
  totalCapitalInvested: number;
  totalCapitalReturned: number;
  netCapitalInvested: number;
  totalDividendsReceived: number;
  totalExpectedDividends: number;
  overallYieldPercent: number;
  byBusiness: Array<{
    name: string;
    businessId?: string;
    capitalInvested: number;
    capitalReturned: number;
    netCapital: number;
    dividendsReceived: number;
    expectedDividends: number;
    roiPercent: number;
    payoutCount: number;
  }>;
}

export function calculateBusinessMetrics(
  businesses: BusinessInvestment[],
  dividends: DividendRecord[]
): BusinessPerformanceSummary {
  const map = new Map<
    string,
    {
      name: string;
      businessId?: string;
      capitalInvested: number;
      capitalReturned: number;
      dividendsReceived: number;
      expectedDividends: number;
      payoutCount: number;
    }
  >();

  for (const b of businesses) {
    const key = b.businessName.trim().toLowerCase();
    map.set(key, {
      name: b.businessName,
      businessId: b.id,
      capitalInvested: Number.isFinite(b.capitalInvested) ? Math.max(0, b.capitalInvested) : 0,
      capitalReturned: Number.isFinite(b.capitalReturned) ? Math.max(0, b.capitalReturned) : 0,
      dividendsReceived: 0,
      expectedDividends: 0,
      payoutCount: 0,
    });
  }

  for (const d of dividends) {
    const key = d.businessName.trim().toLowerCase();
    const existing = map.get(key) || {
      name: d.businessName,
      businessId: d.businessId,
      capitalInvested: 0,
      capitalReturned: 0,
      dividendsReceived: 0,
      expectedDividends: 0,
      payoutCount: 0,
    };

    // Preserve legacy DividendRecord.investedCapital if no explicit BusinessInvestment row exists
    if (!existing.businessId && d.investedCapital > existing.capitalInvested) {
      existing.capitalInvested = d.investedCapital;
    }

    const kind = d.recordKind || 'dividend';
    const status = d.payoutStatus || 'received';

    if (kind === 'capital_return') {
      if (status === 'received') {
        existing.capitalReturned += d.dividendAmount || 0;
      }
    } else if (kind === 'capital_invested') {
      existing.capitalInvested += d.dividendAmount || 0;
    } else {
      if (status === 'expected') {
        existing.expectedDividends += d.dividendAmount || 0;
      } else {
        existing.dividendsReceived += d.dividendAmount || 0;
        existing.payoutCount += 1;
      }
    }

    map.set(key, existing);
  }

  const byBusiness = Array.from(map.values()).map((b) => {
    const netCapital = Math.max(0, b.capitalInvested - b.capitalReturned);
    const roiPercent =
      b.capitalInvested > 0
        ? Math.round((b.dividendsReceived / b.capitalInvested) * 10000) / 100
        : 0;
    return {
      ...b,
      netCapital,
      roiPercent,
    };
  });

  const totalCapitalInvested = byBusiness.reduce((s, b) => s + b.capitalInvested, 0);
  const totalCapitalReturned = byBusiness.reduce((s, b) => s + b.capitalReturned, 0);
  const netCapitalInvested = Math.max(0, totalCapitalInvested - totalCapitalReturned);
  const totalDividendsReceived = byBusiness.reduce((s, b) => s + b.dividendsReceived, 0);
  const totalExpectedDividends = byBusiness.reduce((s, b) => s + b.expectedDividends, 0);
  const overallYieldPercent =
    totalCapitalInvested > 0
      ? Math.round((totalDividendsReceived / totalCapitalInvested) * 10000) / 100
      : 0;

  return {
    totalCapitalInvested,
    totalCapitalReturned,
    netCapitalInvested,
    totalDividendsReceived,
    totalExpectedDividends,
    overallYieldPercent,
    byBusiness,
  };
}
