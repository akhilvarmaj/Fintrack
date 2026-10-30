export type TransactionType = 'income' | 'expense';

export type TransactionCategory =
  | 'salary'
  | 'dividend'
  | 'loan_interest'
  | 'loan_principal'
  | 'freelance'
  | 'rent'
  | 'utility'
  | 'subscription'
  | 'groceries'
  | 'dining'
  | 'health'
  | 'travel'
  | 'investment'
  | 'other';

export interface Transaction {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  notes?: string;
  recurringId?: string;
  loanId?: string;
  dividendId?: string;
  createdAt: string;
}

export type RecurringCategory = 'rent' | 'utility' | 'subscription' | 'loan_emi' | 'insurance' | 'other';
export type Frequency = 'monthly' | 'quarterly' | 'yearly';

export interface RecurringItem {
  id: string;
  title: string;
  category: RecurringCategory;
  amount: number;
  frequency: Frequency;
  dueDay: number; // 1 to 31
  autoReminderDays: number; // e.g. 3 days before
  lastPaidDate?: string; // YYYY-MM-DD
  billingEntity?: string;
  status: 'active' | 'paused';
  notes?: string;
}

export interface LoanRepayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  type: 'interest' | 'principal';
  notes?: string;
}

export interface LoanRecord {
  id: string;
  borrowerName: string;
  phone?: string;
  principalAmount: number;
  remainingPrincipal: number;
  interestRatePercent: number; // e.g. 2 means 2% per month
  ratePeriod: 'monthly' | 'annual';
  monthlyInterestDueDay: number; // 1 to 31
  startDate: string; // YYYY-MM-DD
  expectedEndDate?: string;
  notes?: string;
  status: 'active' | 'cleared';
  repaymentHistory: LoanRepayment[];
}

export interface DividendRecord {
  id: string;
  businessName: string;
  investedCapital: number;
  payoutDate: string; // YYYY-MM-DD
  dividendAmount: number;
  yieldPercent?: number; // e.g. (dividend / investedCapital) * 100
  notes?: string;
}

export type NoteStatus = 'todo' | 'in_progress' | 'settled';
export type NotePriority = 'low' | 'medium' | 'high';

export interface FinancialNote {
  id: string;
  title: string;
  content: string;
  status: NoteStatus;
  priority: NotePriority;
  dueDate?: string; // YYYY-MM-DD
  relatedAmount?: number;
  tags?: string[];
  updatedAt: string;
}

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface AppSettings {
  pin: string;
  isPinEnabled: boolean;
  theme: 'light' | 'dark';
  currency: CurrencyCode;
  numberNotation: 'indian' | 'standard'; // Lakh/Crore vs Thousand/Million
  isPrivacyMode: boolean; // Blurs balances
  lastBackupDate?: string;
}
