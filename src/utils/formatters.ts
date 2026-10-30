import { CurrencyCode, TransactionCategory, RecurringCategory } from '../types/finance';

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

/**
 * Formats a currency amount into Indian Lakh/Crore or standard notation
 */
export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; hideSymbol?: boolean; notation?: 'indian' | 'standard' }
): string {
  const { compact = false, hideSymbol = false, notation = 'indian' } = options || {};
  const symbol = hideSymbol ? '' : `${CURRENCY_SYMBOLS[currency]} `;
  const absAmount = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (compact) {
    if (currency === 'INR' || notation === 'indian') {
      if (absAmount >= 10000000) {
        // Crores
        return `${sign}${symbol}${(absAmount / 10000000).toFixed(2)} Cr`;
      }
      if (absAmount >= 100000) {
        // Lakhs
        return `${sign}${symbol}${(absAmount / 100000).toFixed(2)} L`;
      }
      if (absAmount >= 1000) {
        // Thousands
        return `${sign}${symbol}${(absAmount / 1000).toFixed(1)} k`;
      }
      return `${sign}${symbol}${absAmount.toLocaleString('en-IN')}`;
    } else {
      // Standard Million/Thousand
      if (absAmount >= 1000000) {
        return `${sign}${symbol}${(absAmount / 1000000).toFixed(2)} M`;
      }
      if (absAmount >= 1000) {
        return `${sign}${symbol}${(absAmount / 1000).toFixed(1)} k`;
      }
      return `${sign}${symbol}${absAmount.toLocaleString('en-US')}`;
    }
  }

  // Full detailed format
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
  if (!dateStr) return '';
  const date = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diffTime = date.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays === 1) return 'Tomorrow';

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
}

/**
 * Calculates due status based on target day of the month
 */
export function getMonthlyDueStatus(dueDay: number, lastPaidDate?: string): {
  status: 'paid' | 'due_today' | 'due_soon' | 'overdue' | 'upcoming';
  daysDiff: number;
  dueDateStr: string;
} {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth(); // 0-indexed
  const currentDay = today.getDate();

  // Check if paid in current month & year
  if (lastPaidDate) {
    const [pYear, pMonth] = lastPaidDate.split('-').map(Number);
    if (pYear === currentYear && pMonth === currentMonth + 1) {
      return {
        status: 'paid',
        daysDiff: 0,
        dueDateStr: `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}`,
      };
    }
  }

  const targetDate = new Date(currentYear, currentMonth, dueDay);
  targetDate.setHours(0, 0, 0, 0);
  const todayZero = new Date(currentYear, currentMonth, currentDay);
  todayZero.setHours(0, 0, 0, 0);

  const daysDiff = Math.round((targetDate.getTime() - todayZero.getTime()) / (1000 * 60 * 60 * 24));
  const dueDateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}`;

  if (daysDiff === 0) {
    return { status: 'due_today', daysDiff: 0, dueDateStr };
  } else if (daysDiff < 0) {
    return { status: 'overdue', daysDiff: Math.abs(daysDiff), dueDateStr };
  } else if (daysDiff <= 4) {
    return { status: 'due_soon', daysDiff, dueDateStr };
  } else {
    return { status: 'upcoming', daysDiff, dueDateStr };
  }
}

export const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  salary: 'Salary Income',
  dividend: 'Business Dividend',
  loan_interest: 'Loan Interest Received',
  loan_principal: 'Loan Principal Repayment',
  freelance: 'Freelance & Consulting',
  rent: 'House / Office Rent',
  utility: 'Utility Bill (Power/Water/Gas)',
  subscription: 'Digital Subscription',
  groceries: 'Groceries & Essentials',
  dining: 'Food & Dining Out',
  health: 'Medical & Healthcare',
  travel: 'Commute & Travel',
  investment: 'Capital Investment',
  other: 'General Expense',
};

export const RECURRING_CATEGORY_LABELS: Record<RecurringCategory, string> = {
  rent: 'Rent & Lease',
  utility: 'Utilities & Bills',
  subscription: 'Recurring Subscriptions',
  loan_emi: 'Loan / EMI Commitment',
  insurance: 'Insurance Policy',
  other: 'Other Recurring',
};
