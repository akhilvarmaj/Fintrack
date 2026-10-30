import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DividendRecord,
  FinancialNote,
  AppSettings,
} from '../types/finance';

const KEYS = {
  TRANSACTIONS: 'finflow_transactions_v2',
  RECURRING: 'finflow_recurring_v2',
  LOANS: 'finflow_loans_v2',
  DIVIDENDS: 'finflow_dividends_v2',
  NOTES: 'finflow_notes_v2',
  SETTINGS: 'finflow_settings_v2',
  INITIALIZED: 'finflow_initialized_v2',
};

export const DEFAULT_SETTINGS: AppSettings = {
  pin: '1234',
  isPinEnabled: false, // Default PIN disabled so user can immediately use or enable when desired
  theme: 'light', // Clean light mode by default to fix the confusing black screen!
  currency: 'INR',
  numberNotation: 'indian',
  isPrivacyMode: false,
};

// Storage Helpers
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

// Clean Slate Initialization (Clean empty arrays, no demo data resurrecting)
export function initializeFinFlowStorage() {
  const initialized = localStorage.getItem(KEYS.INITIALIZED);
  if (!initialized) {
    // Start with a clean, blank slate
    saveToStorage(KEYS.TRANSACTIONS, []);
    saveToStorage(KEYS.RECURRING, []);
    saveToStorage(KEYS.LOANS, []);
    saveToStorage(KEYS.DIVIDENDS, []);
    saveToStorage(KEYS.NOTES, []);
    saveToStorage(KEYS.SETTINGS, DEFAULT_SETTINGS);
    localStorage.setItem(KEYS.INITIALIZED, 'true');

    // Also wipe legacy keys so old demo data cannot leak
    ['finflow_transactions_v1', 'finflow_recurring_v1', 'finflow_loans_v1', 'finflow_dividends_v1', 'finflow_notes_v1'].forEach((k) => {
      localStorage.removeItem(k);
    });
  }
}

// Wipe All Data Permanently
export function wipeAllDataPermanently(): void {
  saveToStorage(KEYS.TRANSACTIONS, []);
  saveToStorage(KEYS.RECURRING, []);
  saveToStorage(KEYS.LOANS, []);
  saveToStorage(KEYS.DIVIDENDS, []);
  saveToStorage(KEYS.NOTES, []);
  localStorage.setItem(KEYS.INITIALIZED, 'true');

  ['finflow_transactions_v1', 'finflow_recurring_v1', 'finflow_loans_v1', 'finflow_dividends_v1', 'finflow_notes_v1'].forEach((k) => {
    localStorage.removeItem(k);
  });
}

// Full Export JSON
export function exportFullBackup(): void {
  const data = {
    version: '2.0',
    exportedAt: new Date().toISOString(),
    appName: 'FinFlow PWA',
    transactions: loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, []),
    recurring: loadFromStorage<RecurringItem[]>(KEYS.RECURRING, []),
    loans: loadFromStorage<LoanRecord[]>(KEYS.LOANS, []),
    dividends: loadFromStorage<DividendRecord[]>(KEYS.DIVIDENDS, []),
    notes: loadFromStorage<FinancialNote[]>(KEYS.NOTES, []),
    settings: loadFromStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS),
  };

  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().split('T')[0];
  a.href = url;
  a.download = `finflow_backup_${dateStr}.json`;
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

// Reset Storage to Fresh Demo (Only when explicitly clicked in settings)
export function resetToSeedDemo(): void {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');

  const demoTransactions: Transaction[] = [
    {
      id: 'tx-1',
      type: 'income',
      category: 'salary',
      title: 'Senior Tech Salary',
      amount: 185000,
      date: `${year}-${month}-01`,
      notes: 'Net credited to HDFC Salary Account',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-2',
      type: 'expense',
      category: 'rent',
      title: 'Apartment Rent',
      amount: 32000,
      date: `${year}-${month}-01`,
      notes: 'Paid to landlord',
      createdAt: new Date().toISOString(),
    },
  ];

  saveToStorage(KEYS.TRANSACTIONS, demoTransactions);
  saveToStorage(KEYS.RECURRING, []);
  saveToStorage(KEYS.LOANS, []);
  saveToStorage(KEYS.DIVIDENDS, []);
  saveToStorage(KEYS.NOTES, []);
  localStorage.setItem(KEYS.INITIALIZED, 'true');
}

export { KEYS };
