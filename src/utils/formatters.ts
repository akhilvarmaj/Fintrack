import { CurrencyCode, TransactionCategory, RecurringCategory } from '../types/finance';
import {
  getLastWorkingDayOfMonth as getLastWorkingDayIST,
  formatFriendlyDate as formatFriendlyDateIST,
  getTodayIST,
  clampDayToMonth,
  formatDateOnly,
  diffCalendarDays,
  WorkingDaysRule,
} from './dates';

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export function getLastWorkingDayOfMonth(
  year: number,
  month: number,
  workingDaysRule: WorkingDaysRule = 'mon_sat',
  manualOverrideDate?: string
): {
  dateStr: string;
  dayName: string;
  dayNum: number;
  isManualOverride: boolean;
} {
  return getLastWorkingDayIST(year, month, workingDaysRule, manualOverrideDate);
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; hideSymbol?: boolean; notation?: 'indian' | 'standard' }
): string {
  const { compact = false, hideSymbol = false, notation = 'indian' } = options || {};
  const symbol = hideSymbol ? '' : `${CURRENCY_SYMBOLS[currency]}`;
  if (!Number.isFinite(amount)) return `${symbol} —`;
  const absAmount = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (compact) {
    if (currency === 'INR' || notation === 'indian') {
      if (absAmount >= 10000000) {
        return `${sign}${symbol}${(absAmount / 10000000).toFixed(2)} Cr`;
      }
      if (absAmount >= 100000) {
        return `${sign}${symbol}${(absAmount / 100000).toFixed(2)} L`;
      }
      if (absAmount >= 1000) {
        return `${sign}${symbol}${(absAmount / 1000).toFixed(1)}K`;
      }
      return `${sign}${symbol}${absAmount.toLocaleString('en-IN')}`;
    } else {
      if (absAmount >= 1000000) {
        return `${sign}${symbol}${(absAmount / 1000000).toFixed(2)}M`;
      }
      if (absAmount >= 1000) {
        return `${sign}${symbol}${(absAmount / 1000).toFixed(1)}K`;
      }
      return `${sign}${symbol}${absAmount.toLocaleString('en-US')}`;
    }
  }

  if (currency === 'INR' || notation === 'indian') {
    const formatted = absAmount.toLocaleString('en-IN', {
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    });
    return `${sign}${symbol}${formatted}`;
  }

  const formatted = absAmount.toLocaleString('en-US', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });
  return `${sign}${symbol}${formatted}`;
}

export function formatFriendlyDate(dateStr: string): string {
  return formatFriendlyDateIST(dateStr);
}

/**
 * Legacy-compatible helper now backed by Asia/Kolkata timezone and proper month-end clamping.
 */
export function getMonthlyDueStatus(
  dueDay: number,
  lastPaidDate?: string,
  isLastWorkingDay?: boolean,
  workingDaysRule: WorkingDaysRule = 'mon_sat'
): {
  status: 'paid' | 'due_today' | 'due_soon' | 'overdue' | 'upcoming';
  daysDiff: number;
  dueDateStr: string;
} {
  const todayStr = getTodayIST();
  const [currentYear, currentMonth] = todayStr.split('-').map(Number);

  let actualDueDay = clampDayToMonth(currentYear, currentMonth, dueDay || 1);
  if (isLastWorkingDay) {
    const lwd = getLastWorkingDayOfMonth(currentYear, currentMonth - 1, workingDaysRule);
    actualDueDay = lwd.dayNum;
  }

  const dueDateStr = formatDateOnly(currentYear, currentMonth, actualDueDay);

  if (lastPaidDate) {
    const [pYear, pMonth] = lastPaidDate.split('-').map(Number);
    if (pYear === currentYear && pMonth === currentMonth) {
      return {
        status: 'paid',
        daysDiff: 0,
        dueDateStr,
      };
    }
  }

  const rawDiff = diffCalendarDays(dueDateStr, todayStr);
  if (rawDiff === 0) return { status: 'due_today', daysDiff: 0, dueDateStr };
  if (rawDiff < 0) return { status: 'overdue', daysDiff: Math.abs(rawDiff), dueDateStr };
  if (rawDiff <= 4) return { status: 'due_soon', daysDiff: rawDiff, dueDateStr };
  return { status: 'upcoming', daysDiff: rawDiff, dueDateStr };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  salary: 'Salary Income',
  dividend: 'Business Dividend',
  loan_interest: 'Loan Interest Received',
  loan_principal: 'Loan Principal Returned',
  loan_disbursement: 'Loan Disbursed',
  borrowing_received: 'Borrowed Money Received',
  debt_principal: 'Debt Principal Repaid',
  debt_interest: 'Debt Interest Paid',
  business_capital_return: 'Business Capital Returned',
  internal_transfer: 'Internal Transfer',
  freelance: 'Freelance & Consulting',
  rent: 'Rent & Housing',
  utility: 'Utility Bill',
  subscription: 'Subscription',
  groceries: 'Groceries & Essentials',
  dining: 'Food & Dining',
  health: 'Medical & Healthcare',
  travel: 'Commute & Travel',
  investment: 'Business / Capital Invested',
  loan_emi: 'Loan / EMI Payment',
  insurance: 'Insurance Premium',
  other: 'Other',
};

export const RECURRING_CATEGORY_LABELS: Record<RecurringCategory, string> = {
  salary: 'Salary Credit',
  freelance: 'Recurring Inflow',
  dividend: 'Recurring Dividend',
  rent: 'Rent & Lease',
  utility: 'Utilities & Bills',
  subscription: 'Subscriptions',
  loan_emi: 'Loan / EMI Commitment',
  insurance: 'Insurance Policy',
  other: 'Other Recurring',
};
