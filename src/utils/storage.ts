import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DividendRecord,
  FinancialNote,
  AppSettings,
} from '../types/finance';

const KEYS = {
  TRANSACTIONS: 'finflow_transactions_v1',
  RECURRING: 'finflow_recurring_v1',
  LOANS: 'finflow_loans_v1',
  DIVIDENDS: 'finflow_dividends_v1',
  NOTES: 'finflow_notes_v1',
  SETTINGS: 'finflow_settings_v1',
  INITIALIZED: 'finflow_initialized_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  pin: '1234',
  isPinEnabled: true,
  currency: 'INR',
  numberNotation: 'indian',
  isPrivacyMode: false,
};

// Seed initial realistic financial portfolio
export function getInitialSeedData() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const prevMonth = String(today.getMonth() === 0 ? 12 : today.getMonth()).padStart(2, '0');
  const prevYear = today.getMonth() === 0 ? year - 1 : year;

  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      type: 'income',
      category: 'salary',
      title: 'October Senior Tech Salary',
      amount: 185000,
      date: `${year}-${month}-01`,
      notes: 'Net credited to HDFC Salary Account',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-2',
      type: 'income',
      category: 'dividend',
      title: 'Urban Roast Cafe Q3 Dividend',
      amount: 35000,
      date: `${year}-${month}-04`,
      notes: '15% equity profit distribution',
      dividendId: 'div-1',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-3',
      type: 'income',
      category: 'loan_interest',
      title: 'Monthly Interest from Vikram',
      amount: 8000,
      date: `${year}-${month}-05`,
      notes: '2% monthly interest on ₹4,00,000 principal',
      loanId: 'loan-1',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-4',
      type: 'expense',
      category: 'rent',
      title: 'Apartment Rent - Tower B',
      amount: 32000,
      date: `${year}-${month}-01`,
      notes: 'Paid via UPI to Landlord',
      recurringId: 'rec-1',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-5',
      type: 'expense',
      category: 'utility',
      title: 'Electricity & BESCOM Power Bill',
      amount: 3850,
      date: `${year}-${month}-08`,
      notes: 'Monthly power consumption',
      recurringId: 'rec-2',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-6',
      type: 'expense',
      category: 'utility',
      title: 'Airtel Xstream Fiber Broadband',
      amount: 1179,
      date: `${year}-${month}-07`,
      notes: '300 Mbps unlimited plan',
      recurringId: 'rec-3',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-7',
      type: 'expense',
      category: 'subscription',
      title: 'Netflix 4K & Spotify Family',
      amount: 899,
      date: `${year}-${month}-12`,
      notes: 'Auto-debited on credit card',
      recurringId: 'rec-5',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-8',
      type: 'expense',
      category: 'groceries',
      title: 'Nature Basket & Supermarket Supplies',
      amount: 6420,
      date: `${year}-${month}-14`,
      notes: 'Weekly fresh groceries and pantry restocking',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tx-9',
      type: 'income',
      category: 'loan_interest',
      title: 'Monthly Interest from Rajesh (Apex)',
      amount: 4500,
      date: `${year}-${month}-12`,
      notes: '1.8% monthly on ₹2,50,000',
      loanId: 'loan-2',
      createdAt: new Date().toISOString(),
    },
  ];

  const recurring: RecurringItem[] = [
    {
      id: 'rec-1',
      title: 'Apartment Rent - Tower B',
      category: 'rent',
      amount: 32000,
      frequency: 'monthly',
      dueDay: 1,
      autoReminderDays: 3,
      lastPaidDate: `${year}-${month}-01`,
      billingEntity: 'Sunil Verma (Landlord)',
      status: 'active',
      notes: 'Must pay by 1st of every month via NEFT/UPI',
    },
    {
      id: 'rec-2',
      title: 'Electricity & BESCOM Power Bill',
      category: 'utility',
      amount: 3850,
      frequency: 'monthly',
      dueDay: 10,
      autoReminderDays: 4,
      lastPaidDate: `${year}-${prevMonth}-10`,
      billingEntity: 'BESCOM Power Corp',
      status: 'active',
      notes: 'Consumer ID: 109823441',
    },
    {
      id: 'rec-3',
      title: 'Airtel Xstream Fiber Broadband',
      category: 'utility',
      amount: 1179,
      frequency: 'monthly',
      dueDay: 8,
      autoReminderDays: 3,
      lastPaidDate: `${year}-${month}-07`,
      billingEntity: 'Airtel Broadband',
      status: 'active',
      notes: 'Landline Acc: 080-4928172',
    },
    {
      id: 'rec-4',
      title: 'Piped PNG Cooking Gas Bill',
      category: 'utility',
      amount: 950,
      frequency: 'monthly',
      dueDay: 18,
      autoReminderDays: 3,
      lastPaidDate: `${year}-${prevMonth}-18`,
      billingEntity: 'City Gas Distribution',
      status: 'active',
      notes: 'Online payment via meter scan',
    },
    {
      id: 'rec-5',
      title: 'Netflix 4K & Spotify Subscription',
      category: 'subscription',
      amount: 899,
      frequency: 'monthly',
      dueDay: 15,
      autoReminderDays: 2,
      lastPaidDate: `${year}-${prevMonth}-15`,
      billingEntity: 'Streaming Services',
      status: 'active',
      notes: 'Auto recurring debit',
    },
    {
      id: 'rec-6',
      title: 'Cult.fit Fitness & Gym Membership',
      category: 'subscription',
      amount: 2500,
      frequency: 'monthly',
      dueDay: 25,
      autoReminderDays: 4,
      lastPaidDate: `${year}-${prevMonth}-25`,
      billingEntity: 'CultFit Club',
      status: 'active',
      notes: 'Personal training & facility access',
    },
  ];

  const loans: LoanRecord[] = [
    {
      id: 'loan-1',
      borrowerName: 'Vikram Malhotra',
      phone: '+91 98450 12890',
      principalAmount: 400000,
      remainingPrincipal: 400000,
      interestRatePercent: 2, // 2% per month = ₹8,000/mo
      ratePeriod: 'monthly',
      monthlyInterestDueDay: 5,
      startDate: `${year - 1}-08-10`,
      notes: 'Promissory note signed. Interest due on 5th of each month.',
      status: 'active',
      repaymentHistory: [
        {
          id: 'rep-1',
          date: `${year}-${prevMonth}-05`,
          amount: 8000,
          type: 'interest',
          notes: 'Regular monthly interest credit',
        },
        {
          id: 'rep-2',
          date: `${year}-${month}-05`,
          amount: 8000,
          type: 'interest',
          notes: 'Current month interest credit',
        },
      ],
    },
    {
      id: 'loan-2',
      borrowerName: 'Rajesh Sharma (Apex Traders)',
      phone: '+91 97112 55431',
      principalAmount: 250000,
      remainingPrincipal: 250000,
      interestRatePercent: 1.8, // 1.8% per month = ₹4,500/mo
      ratePeriod: 'monthly',
      monthlyInterestDueDay: 12,
      startDate: `${year}-02-15`,
      notes: 'Short term inventory financing. Due on 12th.',
      status: 'active',
      repaymentHistory: [
        {
          id: 'rep-3',
          date: `${year}-${prevMonth}-12`,
          amount: 4500,
          type: 'interest',
          notes: 'Interest credited',
        },
      ],
    },
    {
      id: 'loan-3',
      borrowerName: 'Ananya Roy',
      phone: '+91 98860 33100',
      principalAmount: 100000,
      remainingPrincipal: 100000,
      interestRatePercent: 1.5, // 1.5% per month = ₹1,500/mo
      ratePeriod: 'monthly',
      monthlyInterestDueDay: 22,
      startDate: `${year}-05-01`,
      notes: 'Friend educational loan. Interest due on 22nd.',
      status: 'active',
      repaymentHistory: [],
    },
  ];

  const dividends: DividendRecord[] = [
    {
      id: 'div-1',
      businessName: 'The Urban Roast Cafe Franchise',
      investedCapital: 500000,
      payoutDate: `${year}-${month}-04`,
      dividendAmount: 35000,
      yieldPercent: 7.0,
      notes: 'Strong festive footfall dividend payout',
    },
    {
      id: 'div-2',
      businessName: 'FleetGo Logistics Hub',
      investedCapital: 300000,
      payoutDate: `${year}-${prevMonth}-28`,
      dividendAmount: 22500,
      yieldPercent: 7.5,
      notes: 'Quarterly fleet expansion distribution',
    },
  ];

  const notes: FinancialNote[] = [
    {
      id: 'note-1',
      title: 'Follow up with Vikram for Nov 5th interest',
      content: 'Confirm bank NEFT transfer of ₹8,000. Send updated statement.',
      status: 'in_progress',
      priority: 'high',
      dueDate: `${year}-${month}-05`,
      relatedAmount: 8000,
      tags: ['Lending', 'Follow-up'],
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'note-2',
      title: 'Review Urban Roast cafe expansion plan',
      content: 'Partners meeting on 20th to discuss opening 2nd cloud kitchen outlet.',
      status: 'todo',
      priority: 'medium',
      dueDate: `${year}-${month}-20`,
      relatedAmount: 35000,
      tags: ['Business', 'Dividends'],
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'note-3',
      title: 'Verify BESCOM electricity meter reading',
      content: 'Make sure tariff hike is not erroneously charged for billing cycle.',
      status: 'todo',
      priority: 'medium',
      dueDate: `${year}-${month}-10`,
      relatedAmount: 3850,
      tags: ['Utility', 'Bills'],
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'note-4',
      title: 'October salary investment allocation',
      content: 'Allocate 30% to mutual fund SIP and keep 20% liquid emergency fund.',
      status: 'settled',
      priority: 'high',
      relatedAmount: 55000,
      tags: ['Savings', 'Salary'],
      updatedAt: new Date().toISOString(),
    },
  ];

  return {
    transactions,
    recurring,
    loans,
    dividends,
    notes,
    settings: DEFAULT_SETTINGS,
  };
}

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

export function initializeFinFlowStorage() {
  const initialized = localStorage.getItem(KEYS.INITIALIZED);
  if (!initialized) {
    const seed = getInitialSeedData();
    saveToStorage(KEYS.TRANSACTIONS, seed.transactions);
    saveToStorage(KEYS.RECURRING, seed.recurring);
    saveToStorage(KEYS.LOANS, seed.loans);
    saveToStorage(KEYS.DIVIDENDS, seed.dividends);
    saveToStorage(KEYS.NOTES, seed.notes);
    saveToStorage(KEYS.SETTINGS, seed.settings);
    localStorage.setItem(KEYS.INITIALIZED, 'true');
  }
}

// Full Export JSON
export function exportFullBackup(): void {
  const data = {
    version: '1.0',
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
    if (!parsed || (!parsed.transactions && !parsed.loans && !parsed.recurring)) {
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

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Corrupt JSON file.' };
  }
}

// Export CSV for Spreadsheets
export function exportTransactionsCSV(): void {
  const transactions = loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, []);
  if (!transactions.length) return;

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

// Reset Storage to Fresh Demo
export function resetToSeedDemo(): void {
  const seed = getInitialSeedData();
  saveToStorage(KEYS.TRANSACTIONS, seed.transactions);
  saveToStorage(KEYS.RECURRING, seed.recurring);
  saveToStorage(KEYS.LOANS, seed.loans);
  saveToStorage(KEYS.DIVIDENDS, seed.dividends);
  saveToStorage(KEYS.NOTES, seed.notes);
  saveToStorage(KEYS.SETTINGS, seed.settings);
}

export { KEYS };
