import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DividendRecord,
  FinancialNote,
  VaultDocument,
  DeficitAuditEntry,
  AppSettings,
  CurrencyCode,
  LoanRepayment,
  DebtRecord,
  DebtRepayment,
} from './types/finance';
import {
  loadFromStorage,
  saveToStorage,
  initializeFinFlowStorage,
  DEFAULT_SETTINGS,
  KEYS,
} from './utils/storage';
import {
  getAllVaultDocuments,
  saveVaultDocument,
  deleteVaultDocument,
  migrateLegacyLocalStorageVault,
} from './utils/vaultDb';
import { TopBar } from './components/TopBar';
import { BottomNavBar, TabKey } from './components/BottomNavBar';
import { DashboardView } from './components/DashboardView';
import { RecurringBillsView } from './components/RecurringBillsView';
import { LendingDividendsView } from './components/LendingDividendsView';
import { CalendarView } from './components/CalendarView';
import { NotesTrackerView } from './components/NotesTrackerView';
import { DocumentVaultView } from './components/DocumentVaultView';
import { QuickAddModal } from './components/QuickAddModal';
import { SettingsModal } from './components/SettingsModal';
import { PINLockScreen } from './components/PINLockScreen';
import { getMonthlyDueStatus } from './utils/formatters';
import { WifiOff } from 'lucide-react';

export default function App() {
  // Initialize storage & IndexedDB vault migration on mount
  useEffect(() => {
    initializeFinFlowStorage();
    migrateLegacyLocalStorageVault().then((docs) => {
      setVaultDocuments(docs);
    });
  }, []);

  // Settings
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadFromStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS)
  );

  // Sync Theme with DOM documentElement
  useEffect(() => {
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.theme]);

  // Data states
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, [])
  );

  const [recurring, setRecurring] = useState<RecurringItem[]>(() =>
    loadFromStorage<RecurringItem[]>(KEYS.RECURRING, [])
  );

  const [loans, setLoans] = useState<LoanRecord[]>(() =>
    loadFromStorage<LoanRecord[]>(KEYS.LOANS, [])
  );

  const [debts, setDebts] = useState<DebtRecord[]>(() =>
    loadFromStorage<DebtRecord[]>(KEYS.DEBTS, [])
  );

  const [dividends, setDividends] = useState<DividendRecord[]>(() =>
    loadFromStorage<DividendRecord[]>(KEYS.DIVIDENDS, [])
  );

  const [notes, setNotes] = useState<FinancialNote[]>(() =>
    loadFromStorage<FinancialNote[]>(KEYS.NOTES, [])
  );

  // Vault documents stored in unlimited IndexedDB
  const [vaultDocuments, setVaultDocuments] = useState<VaultDocument[]>([]);

  const [deficits, setDeficits] = useState<DeficitAuditEntry[]>(() =>
    loadFromStorage<DeficitAuditEntry[]>(KEYS.DEFICITS, [])
  );

  // Security Lock State
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const s = loadFromStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS);
    return !!s.isPinEnabled;
  });

  // UI View Navigation
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  // Contextual Trigger timestamp for active sub-view creation
  const [externalAddTrigger, setExternalAddTrigger] = useState<number>(0);

  // Modals
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddInitialDate, setQuickAddInitialDate] = useState<string | undefined>(undefined);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Online / Offline monitor
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Reload data from local storage & IndexedDB (after backup restore or wipe)
  const reloadAllData = useCallback(() => {
    setTransactions(loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, []));
    setRecurring(loadFromStorage<RecurringItem[]>(KEYS.RECURRING, []));
    setLoans(loadFromStorage<LoanRecord[]>(KEYS.LOANS, []));
    setDividends(loadFromStorage<DividendRecord[]>(KEYS.DIVIDENDS, []));
    setNotes(loadFromStorage<FinancialNote[]>(KEYS.NOTES, []));
    setDeficits(loadFromStorage<DeficitAuditEntry[]>(KEYS.DEFICITS, []));
    setSettings(loadFromStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS));
    getAllVaultDocuments().then((docs) => setVaultDocuments(docs));
  }, []);

  const updateTransactions = (next: Transaction[]) => {
    setTransactions(next);
    saveToStorage(KEYS.TRANSACTIONS, next);
  };

  const updateRecurring = (next: RecurringItem[]) => {
    setRecurring(next);
    saveToStorage(KEYS.RECURRING, next);
  };

  const updateLoans = (next: LoanRecord[]) => {
    setLoans(next);
    saveToStorage(KEYS.LOANS, next);
  };

  const updateDebts = (next: DebtRecord[]) => {
    setDebts(next);
    saveToStorage(KEYS.DEBTS, next);
  };

  const updateDividends = (next: DividendRecord[]) => {
    setDividends(next);
    saveToStorage(KEYS.DIVIDENDS, next);
  };

  const updateNotes = (next: FinancialNote[]) => {
    setNotes(next);
    saveToStorage(KEYS.NOTES, next);
  };

  const handleUpdateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveToStorage(KEYS.SETTINGS, next);
      return next;
    });
  };

  const handleToggleTheme = () => {
    const nextTheme = settings.theme === 'light' ? 'dark' : 'light';
    handleUpdateSettings({ theme: nextTheme });
  };

  // 1. Transaction Handlers
  const handleSaveTransaction = (
    txData: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      const updated = transactions.map((t) =>
        t.id === existingId ? { ...t, ...txData } : t
      );
      updateTransactions(updated);
    } else {
      const newTx: Transaction = {
        ...txData,
        id: `tx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        createdAt: new Date().toISOString(),
      };
      updateTransactions([newTx, ...transactions]);
    }
  };

  const handleDeleteTransaction = (id: string) => {
    updateTransactions(transactions.filter((t) => t.id !== id));
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTransaction(tx);
    setIsQuickAddOpen(true);
  };

  // 2. Recurring Bill Handlers
  const handleAddRecurring = (item: Omit<RecurringItem, 'id'>) => {
    const newItem: RecurringItem = {
      ...item,
      id: `rec-${Date.now()}`,
    };
    updateRecurring([...recurring, newItem]);
  };

  const handleUpdateRecurringItem = (id: string, updates: Partial<RecurringItem>) => {
    updateRecurring(recurring.map((r) => (r.id === id ? { ...r, ...updates } : r)));
  };

  const handleDeleteRecurring = (id: string) => {
    updateRecurring(recurring.filter((r) => r.id !== id));
  };

  const handleMarkRecurringPaid = (item: RecurringItem) => {
    const today = new Date().toISOString().split('T')[0];

    updateRecurring(
      recurring.map((r) => (r.id === item.id ? { ...r, lastPaidDate: today } : r))
    );

    const newTx: Transaction = {
      id: `tx-rec-${Date.now()}`,
      type: 'expense',
      category: item.category as any,
      title: `${item.title} (Bill Paid)`,
      amount: item.amount,
      date: today,
      notes: `Payment for ${item.title}`,
      recurringId: item.id,
      createdAt: new Date().toISOString(),
    };
    updateTransactions([newTx, ...transactions]);
  };

  // 3. Lending & Loan Handlers
  const handleAddLoan = (loan: Omit<LoanRecord, 'id' | 'repaymentHistory'>) => {
    const newLoan: LoanRecord = {
      ...loan,
      id: `loan-${Date.now()}`,
      repaymentHistory: [],
    };
    updateLoans([...loans, newLoan]);
  };

  const handleUpdateLoan = (id: string, updates: Partial<LoanRecord>) => {
    updateLoans(loans.map((l) => (l.id === id ? { ...l, ...updates } : l)));
  };

  const handleDeleteLoan = (id: string) => {
    updateLoans(loans.filter((l) => l.id !== id));
  };

  const handleLogRepayment = (loanId: string, repayment: Omit<LoanRepayment, 'id'>) => {
    const loan = loans.find((l) => l.id === loanId);
    if (!loan) return;

    const repId = `rep-${Date.now()}`;
    const newRepayment: LoanRepayment = { ...repayment, id: repId };

    const newRemaining =
      repayment.type === 'principal'
        ? Math.max(0, loan.remainingPrincipal - repayment.amount)
        : loan.remainingPrincipal;

    const isCleared = newRemaining === 0;

    updateLoans(
      loans.map((l) =>
        l.id === loanId
          ? {
              ...l,
              remainingPrincipal: newRemaining,
              status: isCleared ? 'cleared' : l.status,
              repaymentHistory: [newRepayment, ...l.repaymentHistory],
            }
          : l
      )
    );

    const txCategory =
      repayment.type === 'interest' ? 'loan_interest' : 'loan_principal';
    const newTx: Transaction = {
      id: `tx-loan-${Date.now()}`,
      type: 'income',
      category: txCategory,
      title: `${repayment.type === 'interest' ? 'Interest' : 'Principal'} from ${loan.borrowerName}`,
      amount: repayment.amount,
      date: repayment.date,
      notes: repayment.notes || `Repayment on loan of ${loan.borrowerName}`,
      loanId: loan.id,
      createdAt: new Date().toISOString(),
    };
    updateTransactions([newTx, ...transactions]);
  };

  // 3b. Debt Handlers (Money Borrowed from others)
  const handleAddDebt = (
    debt: Omit<DebtRecord, 'id' | 'repaymentHistory'>,
    syncToWallet?: boolean
  ) => {
    const newDebt: DebtRecord = {
      ...debt,
      id: `debt-${Date.now()}`,
      repaymentHistory: [],
    };
    updateDebts([...debts, newDebt]);

    if (syncToWallet) {
      const newTx: Transaction = {
        id: `tx-debt-${Date.now()}`,
        type: 'income',
        category: 'other',
        title: `Borrowed from ${debt.lenderName}`,
        amount: debt.principalAmount,
        date: debt.borrowDate,
        notes: debt.notes || `Money borrowed from ${debt.lenderName}`,
        createdAt: new Date().toISOString(),
      };
      updateTransactions([newTx, ...transactions]);
    }
  };

  const handleUpdateDebt = (id: string, updates: Partial<DebtRecord>) => {
    updateDebts(debts.map((d) => (d.id === id ? { ...d, ...updates } : d)));
  };

  const handleDeleteDebt = (id: string) => {
    updateDebts(debts.filter((d) => d.id !== id));
  };

  const handleLogDebtRepayment = (
    debtId: string,
    repayment: Omit<DebtRepayment, 'id'>,
    syncToWallet?: boolean
  ) => {
    const debt = debts.find((d) => d.id === debtId);
    if (!debt) return;

    const repId = `rep-debt-${Date.now()}`;
    const newRepayment: DebtRepayment = { ...repayment, id: repId };
    const newRemaining = Math.max(0, debt.remainingBalance - repayment.amount);
    const isSettled = newRemaining === 0;

    updateDebts(
      debts.map((d) =>
        d.id === debtId
          ? {
              ...d,
              remainingBalance: newRemaining,
              status: isSettled ? 'settled' : d.status,
              repaymentHistory: [newRepayment, ...d.repaymentHistory],
            }
          : d
      )
    );

    if (syncToWallet) {
      const newTx: Transaction = {
        id: `tx-repay-${Date.now()}`,
        type: 'expense',
        category: 'other',
        title: `Returned to ${debt.lenderName}`,
        amount: repayment.amount,
        date: repayment.date,
        notes: repayment.notes || `Repayment for borrowed debt to ${debt.lenderName}`,
        createdAt: new Date().toISOString(),
      };
      updateTransactions([newTx, ...transactions]);
    }
  };

  // 4. Dividend Handlers
  const handleAddDividend = (div: Omit<DividendRecord, 'id'>) => {
    const newDivId = `div-${Date.now()}`;
    const newDiv: DividendRecord = {
      ...div,
      id: newDivId,
    };
    updateDividends([newDiv, ...dividends]);

    const newTx: Transaction = {
      id: `tx-div-${Date.now()}`,
      type: 'income',
      category: 'dividend',
      title: `${div.businessName} Dividend`,
      amount: div.dividendAmount,
      date: div.payoutDate,
      notes: div.notes || `Dividend payout from ${div.businessName}`,
      dividendId: newDivId,
      createdAt: new Date().toISOString(),
    };
    updateTransactions([newTx, ...transactions]);
  };

  const handleDeleteDividend = (id: string) => {
    updateDividends(dividends.filter((d) => d.id !== id));
  };

  // 5. Notes Handlers
  const handleAddNote = (note: Omit<FinancialNote, 'id' | 'updatedAt'>) => {
    const newNote: FinancialNote = {
      ...note,
      id: `note-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    updateNotes([newNote, ...notes]);
  };

  const handleUpdateNote = (id: string, updates: Partial<FinancialNote>) => {
    updateNotes(
      notes.map((n) =>
        n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n
      )
    );
  };

  const handleDeleteNote = (id: string) => {
    updateNotes(notes.filter((n) => n.id !== id));
  };

  // 6. Emergency Document Vault Handlers (IndexedDB Driven)
  const handleAddDocument = async (doc: Omit<VaultDocument, 'id' | 'createdAt'>) => {
    const newDoc: VaultDocument = {
      ...doc,
      id: `doc-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    await saveVaultDocument(newDoc);
    setVaultDocuments((prev) => [newDoc, ...prev]);
  };

  const handleDeleteDocument = async (id: string) => {
    await deleteVaultDocument(id);
    setVaultDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  // 7. Deficit Audit Handlers
  const handleSaveDeficitAudit = (entry: Omit<DeficitAuditEntry, 'id' | 'createdAt'>) => {
    const newAudit: DeficitAuditEntry = {
      ...entry,
      id: `def-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const filtered = deficits.filter((d) => d.month !== entry.month);
    const updated = [newAudit, ...filtered];
    setDeficits(updated);
    saveToStorage(KEYS.DEFICITS, updated);
  };

  const urgentDueCount = useMemo(() => {
    return recurring.filter((item) => {
      if (item.status !== 'active') return false;
      const due = getMonthlyDueStatus(item.dueDay, item.lastPaidDate);
      return due.status === 'overdue' || due.status === 'due_today';
    }).length;
  }, [recurring]);

  // Contextual Smart Plus Action Handler
  const handleSmartPlusClick = () => {
    if (activeTab === 'dashboard' || activeTab === 'calendar') {
      setEditingTransaction(null);
      setQuickAddInitialDate(undefined);
      setIsQuickAddOpen(true);
    } else {
      setExternalAddTrigger(Date.now());
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-700 dark:selection:text-emerald-300 transition-colors">
      {/* 4-Digit Quick PIN Security Guard */}
      {isLocked && settings.isPinEnabled && (
        <PINLockScreen
          storedPin={settings.pin}
          masterPassword={settings.masterPassword || 'admin'}
          onUnlock={() => setIsLocked(false)}
        />
      )}

      {/* Top Bar */}
      <TopBar
        currentCurrency={settings.currency}
        onCurrencyChange={(curr: CurrencyCode) => handleUpdateSettings({ currency: curr })}
        isPrivacyMode={settings.isPrivacyMode}
        onTogglePrivacy={() => handleUpdateSettings({ isPrivacyMode: !settings.isPrivacyMode })}
        currentTheme={settings.theme}
        onToggleTheme={handleToggleTheme}
        onLockApp={() => setIsLocked(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Offline Toast Banner */}
      {!isOnline && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-md">
          <WifiOff className="w-4 h-4" />
          <span>Offline Mode active — All your data is saved locally on this device.</span>
        </div>
      )}

      {/* Main Viewport Container */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 pt-4 sm:pt-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            transactions={transactions}
            recurring={recurring}
            loans={loans}
            debts={debts}
            deficits={deficits}
            currency={settings.currency}
            isPrivacyMode={settings.isPrivacyMode}
            onMarkRecurringPaid={handleMarkRecurringPaid}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onNavigateToTab={(tab) => setActiveTab(tab)}
            onOpenQuickAdd={() => {
              setEditingTransaction(null);
              setQuickAddInitialDate(undefined);
              setIsQuickAddOpen(true);
            }}
            onSaveDeficitAudit={handleSaveDeficitAudit}
          />
        )}

        {activeTab === 'bills' && (
          <RecurringBillsView
            recurring={recurring}
            currency={settings.currency}
            isPrivacyMode={settings.isPrivacyMode}
            onAddRecurring={handleAddRecurring}
            onUpdateRecurring={handleUpdateRecurringItem}
            onDeleteRecurring={handleDeleteRecurring}
            onMarkPaid={handleMarkRecurringPaid}
            externalAddTrigger={externalAddTrigger}
          />
        )}

        {activeTab === 'loans' && (
          <LendingDividendsView
            loans={loans}
            debts={debts}
            dividends={dividends}
            currency={settings.currency}
            isPrivacyMode={settings.isPrivacyMode}
            onAddLoan={handleAddLoan}
            onUpdateLoan={handleUpdateLoan}
            onDeleteLoan={handleDeleteLoan}
            onLogRepayment={handleLogRepayment}
            onAddDebt={handleAddDebt}
            onUpdateDebt={handleUpdateDebt}
            onDeleteDebt={handleDeleteDebt}
            onLogDebtRepayment={handleLogDebtRepayment}
            onAddDividend={handleAddDividend}
            onDeleteDividend={handleDeleteDividend}
            externalAddTrigger={externalAddTrigger}
          />
        )}

        {activeTab === 'vault' && (
          <DocumentVaultView
            documents={vaultDocuments}
            onAddDocument={handleAddDocument}
            onDeleteDocument={handleDeleteDocument}
            externalAddTrigger={externalAddTrigger}
          />
        )}

        {activeTab === 'notes' && (
          <NotesTrackerView
            notes={notes}
            currency={settings.currency}
            isPrivacyMode={settings.isPrivacyMode}
            onAddNote={handleAddNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            externalAddTrigger={externalAddTrigger}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            transactions={transactions}
            recurring={recurring}
            loans={loans}
            debts={debts}
            currency={settings.currency}
            isPrivacyMode={settings.isPrivacyMode}
            onOpenQuickAddWithDate={(date) => {
              setEditingTransaction(null);
              setQuickAddInitialDate(date);
              setIsQuickAddOpen(true);
            }}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onMarkRecurringPaid={handleMarkRecurringPaid}
          />
        )}
      </main>

      {/* Quick Add Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => {
          setIsQuickAddOpen(false);
          setEditingTransaction(null);
          setQuickAddInitialDate(undefined);
        }}
        onSave={handleSaveTransaction}
        editingTransaction={
          editingTransaction
            ? editingTransaction
            : quickAddInitialDate
            ? ({
                id: '',
                type: 'expense',
                category: 'rent',
                title: '',
                amount: 0,
                date: quickAddInitialDate,
                createdAt: '',
              } as Transaction)
            : null
        }
        currency={settings.currency}
      />

      {/* Settings & Vault Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onDataRestored={reloadAllData}
      />

      {/* Fixed Bottom Navigation Bar with Contextual Smart Action */}
      <BottomNavBar
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        onOpenQuickAdd={handleSmartPlusClick}
        urgentDueCount={urgentDueCount}
      />
    </div>
  );
}
