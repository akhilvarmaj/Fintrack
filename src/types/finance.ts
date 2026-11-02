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

export type RecurringType = 'expense' | 'income';
export type RecurringCategory =
  | 'salary'
  | 'freelance'
  | 'dividend'
  | 'rent'
  | 'utility'
  | 'subscription'
  | 'loan_emi'
  | 'insurance'
  | 'other';

export type Frequency = 'monthly' | 'quarterly' | 'yearly';

export interface RecurringItem {
  id: string;
  title: string;
  type: RecurringType; // 'expense' or 'income'
  category: RecurringCategory;
  amount: number;
  frequency: Frequency;
  dueDay: number; // 1 to 31 (ignored if isLastWorkingDay is true)
  isLastWorkingDay?: boolean; // For salary: credits on last working day (Mon-Sat)
  autoReminderDays: number;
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
  interestRatePercent: number; // base monthly interest %
  monthlyInterestDueDay: number; // 1 to 31
  currentMonthInterestOverride?: number; // Variable interest for current cycle
  recurring: boolean; // Recurs every month until stopped
  startDate: string; // YYYY-MM-DD
  notes?: string;
  status: 'active' | 'paused' | 'cleared';
  repaymentHistory: LoanRepayment[];
}

export interface DividendRecord {
  id: string;
  businessName: string;
  investedCapital: number;
  payoutDate: string; // YYYY-MM-DD
  dividendAmount: number;
  yieldPercent?: number;
  notes?: string;
}

export interface DebtRepayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  paymentMode?: 'cash' | 'bank_transfer' | 'upi' | 'other';
  notes?: string;
}

export interface DebtRecord {
  id: string;
  lenderName: string; // Who you borrowed money from
  phone?: string;
  principalAmount: number; // Total amount borrowed
  remainingBalance: number; // Balance left to return
  borrowDate: string; // YYYY-MM-DD
  dueDate: string; // Agreed return date YYYY-MM-DD
  interestRatePercent?: number; // Optional interest (default 0 for personal loans)
  status: 'active' | 'settled' | 'overdue';
  notes?: string;
  repaymentHistory: DebtRepayment[];
}

export type NoteStatus = 'todo' | 'in_progress' | 'settled';
export type NotePriority = 'low' | 'medium' | 'high';

export interface NoteComment {
  id: string;
  text: string;
  createdAt: string;
}

export interface TodoChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export type NoteType = 'note' | 'todo' | 'task';

export interface FinancialNote {
  id: string;
  title: string;
  content: string;
  status: NoteStatus;
  priority: NotePriority;
  dueDate?: string; // YYYY-MM-DD
  relatedAmount?: number;
  tags?: string[];
  comments: NoteComment[];
  updatedAt: string;
  // Versatile Daily Task & To-Do extensions
  isTodo?: boolean;
  checklist?: TodoChecklistItem[];
  category?: 'financial' | 'general' | 'shopping' | 'work' | 'personal';
}

export type VaultCategory =
  | 'identity'
  | 'vehicle'
  | 'insurance'
  | 'property'
  | 'financial'
  | 'other';

export interface VaultDocument {
  id: string;
  title: string;
  category: VaultCategory;
  tags: string[];
  fileName: string;
  fileType: string; // e.g. 'image/jpeg', 'application/pdf', 'application/vnd.openxmlformats...'
  fileSize: number; // in bytes
  fileData: string; // Base64 data URL
  expiryDate?: string;
  notes?: string;
  createdAt: string;
}

export interface DeficitAuditEntry {
  id: string;
  month: string; // YYYY-MM
  deficitAmount: number;
  totalIncome: number;
  totalExpense: number;
  fundingSource: 'savings' | 'credit_card' | 'borrowing' | 'family' | 'other';
  explanation: string;
  createdAt: string;
}

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface AppSettings {
  pin: string;
  masterPassword: string; // Emergency master password to unlock if PIN forgotten
  isPinEnabled: boolean;
  theme: 'light' | 'dark';
  currency: CurrencyCode;
  numberNotation: 'indian' | 'standard'; // Lakh/Crore vs Thousand/Million
  isPrivacyMode: boolean; // Blurs balances
  lastBackupDate?: string;
}
