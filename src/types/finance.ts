import { WorkingDaysRule } from '../utils/dates';

export type TransactionType = 'income' | 'expense' | 'transfer';

export type TransactionCategory =
  | 'salary'
  | 'dividend'
  | 'loan_interest'
  | 'loan_principal'
  | 'loan_disbursement'
  | 'borrowing_received'
  | 'debt_principal'
  | 'debt_interest'
  | 'business_capital_return'
  | 'internal_transfer'
  | 'freelance'
  | 'rent'
  | 'utility'
  | 'subscription'
  | 'groceries'
  | 'dining'
  | 'health'
  | 'travel'
  | 'investment'
  | 'loan_emi'
  | 'insurance'
  | 'other';

export interface Transaction {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD (actual cash/receipt/payment date in IST)
  notes?: string;
  recurringId?: string;
  recurringPeriodKey?: string; // e.g. '2026-12', '2026-W50', '2026'
  expectedAmount?: number;
  salaryPeriod?: string; // YYYY-MM (earned salary month when distinct from receipt date)
  expectedDate?: string; // YYYY-MM-DD (expected credit/due date)
  loanId?: string;
  debtId?: string;
  dividendId?: string;
  businessId?: string;
  fromAccount?: string;
  toAccount?: string;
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

export type Frequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';

export interface RecurringItem {
  id: string;
  title: string;
  type: RecurringType; // 'expense' or 'income'
  category: RecurringCategory;
  amount: number;
  frequency: Frequency;
  customIntervalDays?: number; // used when frequency === 'custom'
  dueDay: number; // 1 to 31 (clamped to month length; for weekly 1=Mon..7=Sun)
  isLastWorkingDay?: boolean; // For salary: credits on last working day
  workingDaysRule?: WorkingDaysRule; // 'mon_sat' | 'mon_fri'
  manualDueOverrideByPeriod?: Record<string, string>; // periodKey -> YYYY-MM-DD
  skippedPeriods?: string[]; // periodKeys explicitly marked skipped
  anchorDate?: string; // YYYY-MM-DD anchor for quarterly/yearly/custom
  autoReminderDays: number;
  lastPaidDate?: string; // YYYY-MM-DD (legacy fallback)
  billingEntity?: string;
  status: 'active' | 'paused';
  notes?: string;
}

export interface LoanRepayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  type: 'interest' | 'principal' | 'combined';
  interestComponent?: number;
  principalComponent?: number;
  periodKey?: string; // YYYY-MM
  notes?: string;
  transactionId?: string;
}

export interface LoanRecord {
  id: string;
  borrowerName: string;
  phone?: string;
  principalAmount: number;
  remainingPrincipal: number;
  interestRatePercent: number; // monthly interest %
  interestCalculationMethod?: 'simple_monthly' | 'fixed_monthly';
  monthlyInterestDueDay: number; // 1 to 31
  currentMonthInterestOverride?: number; // Variable interest for current cycle
  interestOverridesByMonth?: Record<string, number>; // YYYY-MM -> overridden expected interest
  recurring: boolean; // Recurs every month until stopped
  startDate: string; // YYYY-MM-DD actual disbursement date
  firstInterestDueDate?: string; // YYYY-MM-DD explicit first due date
  disbursementTransactionId?: string;
  notes?: string;
  status: 'active' | 'paused' | 'cleared';
  repaymentHistory: LoanRepayment[];
}

export interface DebtRepayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  type: 'interest' | 'principal' | 'combined';
  interestComponent?: number;
  principalComponent?: number;
  paymentMode?: string;
  notes?: string;
  transactionId?: string;
}

export interface DebtRecord {
  id: string;
  lenderName: string;
  phone?: string;
  borrowedAmount: number;
  remainingPrincipal: number;
  interestRatePercent: number; // monthly %
  monthlyDueDay?: number;
  borrowedDate: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD (optional target/maturity date from v3.1)
  firstDueDate?: string; // YYYY-MM-DD
  borrowingTransactionId?: string;
  status: 'active' | 'paused' | 'cleared';
  notes?: string;
  repaymentHistory: DebtRepayment[];
}

export interface BusinessInvestment {
  id: string;
  businessName: string;
  capitalInvested: number;
  capitalReturned: number;
  expectedMonthlyReturn?: number;
  startDate: string; // YYYY-MM-DD
  status: 'active' | 'exited';
  notes?: string;
}

export interface DividendRecord {
  id: string;
  businessId?: string;
  businessName: string;
  investedCapital: number;
  payoutDate: string; // YYYY-MM-DD
  dividendAmount: number;
  payoutStatus?: 'received' | 'expected';
  recordKind?: 'dividend' | 'capital_return' | 'capital_invested';
  yieldPercent?: number;
  notes?: string;
  transactionId?: string;
}

export type NoteStatus = 'todo' | 'in_progress' | 'settled';
export type NotePriority = 'low' | 'medium' | 'high';

export interface NoteComment {
  id: string;
  text: string;
  createdAt: string;
}

export interface FinancialNote {
  id: string;
  title: string;
  content: string;
  status: NoteStatus;
  priority: NotePriority;
  dueDate?: string; // YYYY-MM-DD
  relatedAmount?: number;
  category?: string;
  isTodo?: boolean;
  tags?: string[];
  comments: NoteComment[];
  updatedAt: string;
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
  fileType: string;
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
  masterPassword: string;
  isPinEnabled: boolean;
  theme: 'light' | 'dark';
  currency: CurrencyCode;
  numberNotation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  openingBalance?: number;
  openingBalanceDate?: string; // YYYY-MM-DD
  openingBalances?: Record<string, number>; // Optional per-month opening overrides (v3.1 compat)
  workingDaysRule?: WorkingDaysRule;
  timezone?: string;
  dataSchemaVersion?: number;
  lastBackupDate?: string;
}
