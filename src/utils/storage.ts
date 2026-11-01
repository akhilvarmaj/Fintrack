import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DividendRecord,
  FinancialNote,
  VaultDocument,
  DeficitAuditEntry,
  AppSettings,
} from '../types/finance';

const KEYS = {
  TRANSACTIONS: 'finflow_transactions_v3',
  RECURRING: 'finflow_recurring_v3',
  LOANS: 'finflow_loans_v3',
  DIVIDENDS: 'finflow_dividends_v3',
  NOTES: 'finflow_notes_v3',
  VAULT: 'finflow_vault_v3',
  DEFICITS: 'finflow_deficits_v3',
  SETTINGS: 'finflow_settings_v3',
  INITIALIZED: 'finflow_initialized_v3',
};

export const DEFAULT_SETTINGS: AppSettings = {
  pin: '1234',
  masterPassword: 'admin', // User-configurable Master Password to unlock if PIN is forgotten
  isPinEnabled: false,
  theme: 'light',
  currency: 'INR',
  numberNotation: 'indian',
  isPrivacyMode: false,
};

export function loadFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Failed to load ${key} from storage:`, err);
    return defaultValue;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed to save ${key} to storage:`, err);
  }
}

// Clean Slate Initialization
export function initializeFinFlowStorage() {
  const initialized = localStorage.getItem(KEYS.INITIALIZED);
  if (!initialized) {
    saveToStorage(KEYS.TRANSACTIONS, []);
    saveToStorage(KEYS.RECURRING, []);
    saveToStorage(KEYS.LOANS, []);
    saveToStorage(KEYS.DIVIDENDS, []);
    saveToStorage(KEYS.NOTES, []);
    saveToStorage(KEYS.VAULT, []);
    saveToStorage(KEYS.DEFICITS, []);
    saveToStorage(KEYS.SETTINGS, DEFAULT_SETTINGS);
    localStorage.setItem(KEYS.INITIALIZED, 'true');

    // Wipe any legacy keys from older revisions
    ['finflow_transactions_v1', 'finflow_transactions_v2', 'finflow_recurring_v1', 'finflow_recurring_v2', 'finflow_loans_v1', 'finflow_loans_v2'].forEach((k) => {
      localStorage.removeItem(k);
    });
  }
}

// Wipe All Financial Data Permanently
export function wipeAllDataPermanently(): void {
  saveToStorage(KEYS.TRANSACTIONS, []);
  saveToStorage(KEYS.RECURRING, []);
  saveToStorage(KEYS.LOANS, []);
  saveToStorage(KEYS.DIVIDENDS, []);
  saveToStorage(KEYS.NOTES, []);
  saveToStorage(KEYS.DEFICITS, []);
  // Keep vault intact or optionally wipe
  localStorage.setItem(KEYS.INITIALIZED, 'true');
}

// Optional Demo Seed (Used only if user explicitly clicks "Load Sample Demo Data" in Settings)
export function resetToSeedDemo(): void {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');

  const demoRecurring: RecurringItem[] = [
    {
      id: 'rec-demo-salary',
      title: 'Primary Salary Credit',
      type: 'income',
      category: 'salary',
      amount: 150000,
      frequency: 'monthly',
      dueDay: 30,
      isLastWorkingDay: true,
      autoReminderDays: 2,
      billingEntity: 'Employer Direct Deposit',
      status: 'active',
      notes: 'Credits on last working day (Mon-Sat, Sun rolls to Sat)',
    },
    {
      id: 'rec-demo-rent',
      title: 'Apartment Rent',
      type: 'expense',
      category: 'rent',
      amount: 28000,
      frequency: 'monthly',
      dueDay: 5,
      autoReminderDays: 3,
      billingEntity: 'Landlord',
      status: 'active',
    },
  ];

  const demoLoans: LoanRecord[] = [
    {
      id: 'loan-demo-1',
      borrowerName: 'Vikram Malhotra',
      phone: '+91 98450 12345',
      principalAmount: 200000,
      remainingPrincipal: 200000,
      interestRatePercent: 2.0,
      monthlyInterestDueDay: 7,
      recurring: true,
      startDate: `${year}-${month}-01`,
      status: 'active',
      repaymentHistory: [],
      notes: 'Promissory note signed, interest paid monthly via UPI',
    },
  ];

  const demoTransactions: Transaction[] = [
    {
      id: 'tx-demo-1',
      type: 'income',
      category: 'salary',
      title: 'Salary Deposit (Last Working Day)',
      amount: 150000,
      date: `${year}-${month}-01`,
      createdAt: new Date().toISOString(),
    },
  ];

  saveToStorage(KEYS.RECURRING, demoRecurring);
  saveToStorage(KEYS.LOANS, demoLoans);
  saveToStorage(KEYS.TRANSACTIONS, demoTransactions);
  saveToStorage(KEYS.DIVIDENDS, []);
  saveToStorage(KEYS.NOTES, []);
  localStorage.setItem(KEYS.INITIALIZED, 'true');
}

// Full Export JSON
export function exportFullBackup(): void {
  const data = {
    version: '3.0',
    exportedAt: new Date().toISOString(),
    appName: 'FinFlow PWA',
    transactions: loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, []),
    recurring: loadFromStorage<RecurringItem[]>(KEYS.RECURRING, []),
    loans: loadFromStorage<LoanRecord[]>(KEYS.LOANS, []),
    dividends: loadFromStorage<DividendRecord[]>(KEYS.DIVIDENDS, []),
    notes: loadFromStorage<FinancialNote[]>(KEYS.NOTES, []),
    vault: loadFromStorage<VaultDocument[]>(KEYS.VAULT, []),
    deficits: loadFromStorage<DeficitAuditEntry[]>(KEYS.DEFICITS, []),
    settings: loadFromStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS),
  };

  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().split('T')[0];
  a.href = url;
  a.download = `finflow_full_backup_${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Import JSON Backup
export function importFullBackup(jsonContent: string): { success: boolean; error?: string } {
  try {
    const parsed = JSON.parse(jsonContent);
    if (!parsed) {
      return { success: false, error: 'Invalid backup file format.' };
    }

    if (Array.isArray(parsed.transactions)) {
      saveToStorage(KEYS.TRANSACTIONS, parsed.transactions);
    }
    if (Array.isArray(parsed.recurring)) {
      saveToStorage(KEYS.RECURRING, parsed.recurring);
    }
    if (Array.isArray(parsed.loans)) {
      saveToStorage(KEYS.LOANS, parsed.loans);
    }
    if (Array.isArray(parsed.dividends)) {
      saveToStorage(KEYS.DIVIDENDS, parsed.dividends);
    }
    if (Array.isArray(parsed.notes)) {
      saveToStorage(KEYS.NOTES, parsed.notes);
    }
    if (Array.isArray(parsed.vault)) {
      saveToStorage(KEYS.VAULT, parsed.vault);
    }
    if (Array.isArray(parsed.deficits)) {
      saveToStorage(KEYS.DEFICITS, parsed.deficits);
    }
    if (parsed.settings && typeof parsed.settings === 'object') {
      saveToStorage(KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...parsed.settings });
    }

    localStorage.setItem(KEYS.INITIALIZED, 'true');
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Corrupt JSON file.' };
  }
}

// Export CSV for Spreadsheets
export function exportTransactionsCSV(): void {
  const transactions = loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, []);
  if (!transactions.length) {
    alert('No transactions recorded yet to export.');
    return;
  }

  const headers = ['ID', 'Date', 'Type', 'Category', 'Title', 'Amount', 'Notes'];
  const rows = transactions.map((t) => [
    t.id,
    t.date,
    t.type,
    t.category,
    `"${(t.title || '').replace(/"/g, '""')}"`,
    t.amount,
    `"${(t.notes || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().split('T')[0];
  a.href = url;
  a.download = `finflow_transactions_${dateStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export { KEYS };
