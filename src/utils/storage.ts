import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DividendRecord,
  FinancialNote,
  VaultDocument,
  DeficitAuditEntry,
  AppSettings,
  DebtRecord,
} from '../types/finance';
import {
  getAllVaultDocuments,
  saveMultipleVaultDocuments,
  clearAllVaultDocuments,
} from './vaultDb';

const KEYS = {
  TRANSACTIONS: 'finflow_transactions_v3',
  RECURRING: 'finflow_recurring_v3',
  LOANS: 'finflow_loans_v3',
  DEBTS: 'finflow_debts_v3',
  DIVIDENDS: 'finflow_dividends_v3',
  NOTES: 'finflow_notes_v3',
  VAULT: 'finflow_vault_v3',
  DEFICITS: 'finflow_deficits_v3',
  SETTINGS: 'finflow_settings_v3',
  INITIALIZED: 'finflow_initialized_v3',
  OPENING_BALANCES: 'finflow_opening_balances_v3',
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

// Monthly Opening Balance overrides (e.g. { "2024-11": 5000 })
export function getMonthlyOpeningBalances(): Record<string, number> {
  return loadFromStorage<Record<string, number>>(KEYS.OPENING_BALANCES, {});
}

export function setMonthlyOpeningBalance(monthKey: string, amount: number): void {
  const current = getMonthlyOpeningBalances();
  current[monthKey] = amount;
  saveToStorage(KEYS.OPENING_BALANCES, current);
}

// Clean Slate Initialization
export function initializeFinFlowStorage() {
  const initialized = localStorage.getItem(KEYS.INITIALIZED);
  if (!initialized) {
    saveToStorage(KEYS.TRANSACTIONS, []);
    saveToStorage(KEYS.RECURRING, []);
    saveToStorage(KEYS.LOANS, []);
    saveToStorage(KEYS.DEBTS, []);
    saveToStorage(KEYS.DIVIDENDS, []);
    saveToStorage(KEYS.NOTES, []);
    saveToStorage(KEYS.VAULT, []);
    saveToStorage(KEYS.DEFICITS, []);
    saveToStorage(KEYS.SETTINGS, DEFAULT_SETTINGS);
    saveToStorage(KEYS.OPENING_BALANCES, {});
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
  saveToStorage(KEYS.DEBTS, []);
  saveToStorage(KEYS.DIVIDENDS, []);
  saveToStorage(KEYS.NOTES, []);
  saveToStorage(KEYS.DEFICITS, []);
  saveToStorage(KEYS.OPENING_BALANCES, {});
  clearAllVaultDocuments().catch(console.error);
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
  saveToStorage(KEYS.OPENING_BALANCES, {});
  localStorage.setItem(KEYS.INITIALIZED, 'true');
}

// Full Export JSON with IndexedDB Vault Files
export async function exportFullBackup(): Promise<void> {
  const vaultDocs = await getAllVaultDocuments();
  const data = {
    version: '3.1',
    exportedAt: new Date().toISOString(),
    appName: 'FinFlow PWA',
    transactions: loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, []),
    recurring: loadFromStorage<RecurringItem[]>(KEYS.RECURRING, []),
    loans: loadFromStorage<LoanRecord[]>(KEYS.LOANS, []),
    debts: loadFromStorage<DebtRecord[]>(KEYS.DEBTS, []),
    dividends: loadFromStorage<DividendRecord[]>(KEYS.DIVIDENDS, []),
    notes: loadFromStorage<FinancialNote[]>(KEYS.NOTES, []),
    vault: vaultDocs,
    deficits: loadFromStorage<DeficitAuditEntry[]>(KEYS.DEFICITS, []),
    settings: loadFromStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS),
    openingBalances: getMonthlyOpeningBalances(),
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

// Robust Multi-Version JSON Importer (Handles legacy exports, nested wrappers, and IndexedDB files)
export async function importFullBackup(jsonContent: string): Promise<{
  success: boolean;
  error?: string;
  summary?: string;
}> {
  try {
    let raw = JSON.parse(jsonContent);
    if (!raw || typeof raw !== 'object') {
      return { success: false, error: 'Invalid backup file format: file is empty or not JSON.' };
    }

    // Support nested data wrapper e.g. { data: { transactions: ... } } or legacy v1/v2 envelopes
    const parsed = raw.data && typeof raw.data === 'object' ? raw.data : raw;

    let txCount = 0;
    let recCount = 0;
    let loanCount = 0;
    let debtCount = 0;
    let divCount = 0;
    let noteCount = 0;
    let vaultCount = 0;

    // 1. Transactions (support 'transactions' or 'txs')
    const txList = Array.isArray(parsed.transactions)
      ? parsed.transactions
      : Array.isArray(parsed.txs)
      ? parsed.txs
      : null;
    if (txList) {
      saveToStorage(KEYS.TRANSACTIONS, txList);
      txCount = txList.length;
    }

    // 2. Recurring Commitments (support 'recurring', 'reminders', 'bills')
    const recList = Array.isArray(parsed.recurring)
      ? parsed.recurring
      : Array.isArray(parsed.reminders)
      ? parsed.reminders
      : Array.isArray(parsed.bills)
      ? parsed.bills
      : null;
    if (recList) {
      saveToStorage(KEYS.RECURRING, recList);
      recCount = recList.length;
    }

    // 3. Lending / Loans (support 'loans' or 'peerLoans')
    const loanList = Array.isArray(parsed.loans)
      ? parsed.loans
      : Array.isArray(parsed.peerLoans)
      ? parsed.peerLoans
      : null;
    if (loanList) {
      saveToStorage(KEYS.LOANS, loanList);
      loanCount = loanList.length;
    }

    // 3b. Debts / Borrowings (support 'debts', 'borrowed', 'borrowings')
    const debtList = Array.isArray(parsed.debts)
      ? parsed.debts
      : Array.isArray(parsed.borrowed)
      ? parsed.borrowed
      : Array.isArray(parsed.borrowings)
      ? parsed.borrowings
      : null;
    if (debtList) {
      saveToStorage(KEYS.DEBTS, debtList);
      debtCount = debtList.length;
    }

    // 4. Dividends
    if (Array.isArray(parsed.dividends)) {
      saveToStorage(KEYS.DIVIDENDS, parsed.dividends);
      divCount = parsed.dividends.length;
    }

    // 5. Notes & Tasks (support 'notes', 'financialNotes', 'todos', 'tasks')
    const noteList = Array.isArray(parsed.notes)
      ? parsed.notes
      : Array.isArray(parsed.financialNotes)
      ? parsed.financialNotes
      : Array.isArray(parsed.todos)
      ? parsed.todos
      : Array.isArray(parsed.tasks)
      ? parsed.tasks
      : null;
    if (noteList) {
      saveToStorage(KEYS.NOTES, noteList);
      noteCount = noteList.length;
    }

    // 6. Vault Documents (support 'vault', 'documents', 'vaultDocuments')
    // CRITICAL: Save to IndexedDB to avoid localStorage QuotaExceededError!
    const vaultList: VaultDocument[] = Array.isArray(parsed.vault)
      ? parsed.vault
      : Array.isArray(parsed.documents)
      ? parsed.documents
      : Array.isArray(parsed.vaultDocuments)
      ? parsed.vaultDocuments
      : [];
    if (vaultList.length > 0) {
      await saveMultipleVaultDocuments(vaultList);
      vaultCount = vaultList.length;
      // Also clear localStorage vault if legacy existed
      localStorage.removeItem(KEYS.VAULT);
    }

    // 7. Deficits
    if (Array.isArray(parsed.deficits)) {
      saveToStorage(KEYS.DEFICITS, parsed.deficits);
    }

    // 8. Opening Balances
    if (parsed.openingBalances && typeof parsed.openingBalances === 'object') {
      saveToStorage(KEYS.OPENING_BALANCES, parsed.openingBalances);
    } else if (parsed.monthlyOpeningBalances && typeof parsed.monthlyOpeningBalances === 'object') {
      saveToStorage(KEYS.OPENING_BALANCES, parsed.monthlyOpeningBalances);
    }

    // 9. Settings
    if (parsed.settings && typeof parsed.settings === 'object') {
      saveToStorage(KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...parsed.settings });
    }

    localStorage.setItem(KEYS.INITIALIZED, 'true');

    return {
      success: true,
      summary: `Restored ${txCount} transactions, ${recCount} recurring dues, ${loanCount} loans lent, ${debtCount} debts borrowed, ${divCount} dividends, ${noteCount} notes/tasks, and ${vaultCount} vault files.`,
    };
  } catch (err: any) {
    console.error('Import error:', err);
    return { success: false, error: err.message || 'Corrupt or unreadable JSON file.' };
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
