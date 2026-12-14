import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Transaction,
  TransactionCategory,
  TransactionType,
  RecurringItem,
  LoanRecord,
  DebtRecord,
  DebtRepayment,
  BusinessInvestment,
  DividendRecord,
  FinancialNote,
  VaultDocument,
  DeficitAuditEntry,
  AppSettings,
  CurrencyCode,
  LoanRepayment,
} from './types/finance';
import {
  loadFromStorage,
  saveToStorage,
  initializeFinFlowStorage,
  loadCompleteDataAsync,
  saveVaultDocumentSafe,
  removeVaultDocumentSafe,
  exportFullBackup,
  DEFAULT_SETTINGS,
  KEYS,
  FinFlowDataBundle,
} from './utils/storage';
import { formatCurrency } from './utils/formatters';
import { getTodayIST } from './utils/dates';
import { getRecurringOccurrenceStatus } from './utils/financeEngine';
import { TopBar } from './components/TopBar';
import { SidebarNav } from './components/SidebarNav';
import { BottomNavBar, AppTab } from './components/BottomNavBar';
import { AppFooter } from './components/AppFooter';
import { MoreHubView } from './components/MoreHubView';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { RecurringBillsView } from './components/RecurringBillsView';
import { LendingView } from './components/LendingView';
import { BusinessView } from './components/BusinessView';
import { BorrowedMoneyView } from './components/BorrowedMoneyView';
import { ReportsView } from './components/ReportsView';
import { CalendarView } from './components/CalendarView';
import { NotesTrackerView } from './components/NotesTrackerView';
import { DocumentVaultView } from './components/DocumentVaultView';
import { QuickAddModal } from './components/QuickAddModal';
import { SettingsModal } from './components/SettingsModal';
import { PINLockScreen } from './components/PINLockScreen';
import { IssueCentreView } from './components/IssueCentreView';
import { ReportIssueModal } from './components/ReportIssueModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { WelcomeShowcaseModal } from './components/WelcomeShowcaseModal';
import {
  DiagnosticIssue,
  DiagnosticLogEntry,
} from './types/diagnostics';
import {
  addIssueComment,
  clearDiagnosticLogs,
  deleteIssue,
  editIssueDetails,
  installGlobalDiagnosticListeners,
  isIssueOpen,
  linkRelatedIssues,
  loadDiagnosticLogs,
  loadIssues,
  recordAutomaticIssue,
  runAutomatedDiagnosticsScan,
  subscribeDiagnostics,
  unlinkRelatedIssues,
  updateIssueStatus,
} from './utils/diagnosticsService';
import { CheckCircle2, Plus, WifiOff } from 'lucide-react';

const TAB_TITLES: Record<AppTab, string> = {
  overview: 'Home',
  transactions: 'Transactions',
  lending: 'Loans & Lending',
  business: 'Business & Dividends',
  more: 'More',
  bills: 'Recurring',
  debts: 'Borrowed Money',
  reports: 'Analytics',
  calendar: 'Calendar',
  notes: 'Financial Notes',
  vault: 'Document Vault',
  issues: 'Issue Centre',
};

function mapRecurringCategoryToTxCategory(cat: RecurringItem['category']): TransactionCategory {
  if (cat === 'loan_emi') return 'loan_emi';
  if (cat === 'insurance') return 'insurance';
  return cat as TransactionCategory;
}

export default function App() {
  useMemo(() => {
    initializeFinFlowStorage();
  }, []);

  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadFromStorage<Partial<AppSettings>>(KEYS.SETTINGS, {}),
  }));

  useEffect(() => {
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.theme]);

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
  const [businesses, setBusinesses] = useState<BusinessInvestment[]>(() =>
    loadFromStorage<BusinessInvestment[]>(KEYS.BUSINESSES, [])
  );
  const [dividends, setDividends] = useState<DividendRecord[]>(() =>
    loadFromStorage<DividendRecord[]>(KEYS.DIVIDENDS, [])
  );
  const [notes, setNotes] = useState<FinancialNote[]>(() =>
    loadFromStorage<FinancialNote[]>(KEYS.NOTES, [])
  );
  const [vaultDocuments, setVaultDocuments] = useState<VaultDocument[]>(() =>
    loadFromStorage<VaultDocument[]>(KEYS.VAULT, [])
  );
  const [deficits, setDeficits] = useState<DeficitAuditEntry[]>(() =>
    loadFromStorage<DeficitAuditEntry[]>(KEYS.DEFICITS, [])
  );

  useEffect(() => {
    let mounted = true;
    loadCompleteDataAsync().then((bundle) => {
      if (mounted && bundle.vault.length > 0) {
        setVaultDocuments(bundle.vault);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const s = loadFromStorage<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS);
    return !!s.isPinEnabled;
  });

  const [issues, setIssues] = useState<DiagnosticIssue[]>(() => loadIssues());
  const [diagnosticLogs, setDiagnosticLogs] = useState<DiagnosticLogEntry[]>(() =>
    loadDiagnosticLogs()
  );

  const refreshDiagnostics = useCallback(() => {
    setIssues(loadIssues());
    setDiagnosticLogs(loadDiagnosticLogs());
  }, []);

  useEffect(() => {
    installGlobalDiagnosticListeners();
    return subscribeDiagnostics(() => {
      refreshDiagnostics();
    });
  }, [refreshDiagnostics]);

  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddInitialDate, setQuickAddInitialDate] = useState<string | undefined>(undefined);
  const [quickAddInitialType, setQuickAddInitialType] = useState<TransactionType>('expense');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isReportIssueOpen, setIsReportIssueOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isWelcomeTourOpen, setIsWelcomeTourOpen] = useState(false);

  const [popFeedback, setPopFeedback] = useState<{
    id: number;
    title: string;
    amountLabel: string;
    tone: 'income' | 'expense' | 'transfer';
  } | null>(null);
  const popTimerRef = useRef<number | null>(null);

  const triggerPopBanner = useCallback(
    (title: string, amountLabel: string, tone: 'income' | 'expense' | 'transfer') => {
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
      setPopFeedback({ id: Date.now(), title, amountLabel, tone });
      popTimerRef.current = window.setTimeout(() => {
        setPopFeedback(null);
      }, 2600);
    },
    []
  );

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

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

  const reloadAllData = useCallback(async () => {
    const bundle = await loadCompleteDataAsync();
    setTransactions(bundle.transactions);
    setRecurring(bundle.recurring);
    setLoans(bundle.loans);
    setDebts(bundle.debts);
    setBusinesses(bundle.businesses);
    setDividends(bundle.dividends);
    setNotes(bundle.notes);
    setVaultDocuments(bundle.vault);
    setDeficits(bundle.deficits);
    setSettings(bundle.settings);
    refreshDiagnostics();
  }, [refreshDiagnostics]);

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

  const updateBusinesses = (next: BusinessInvestment[]) => {
    setBusinesses(next);
    saveToStorage(KEYS.BUSINESSES, next);
  };

  const updateDividends = (next: DividendRecord[]) => {
    setDividends(next);
    saveToStorage(KEYS.DIVIDENDS, next);
  };

  const updateNotes = (next: FinancialNote[]) => {
    setNotes(next);
    saveToStorage(KEYS.NOTES, next);
  };

  const updateDeficits = (next: DeficitAuditEntry[]) => {
    setDeficits(next);
    saveToStorage(KEYS.DEFICITS, next);
  };

  const handleUpdateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveToStorage(KEYS.SETTINGS, next);
      return next;
    });
  };

  const handleToggleTheme = () => {
    handleUpdateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' });
  };

  const workingDaysRule = settings.workingDaysRule || 'mon_sat';
  const notation = settings.numberNotation || 'indian';

  const handleSaveTransaction = (
    txData: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    try {
      if (!Number.isFinite(txData.amount) || txData.amount < 0) {
        recordAutomaticIssue({
          title: 'Rejected invalid transaction amount operation',
          description: 'Attempted to save a transaction with non-finite or negative amount.',
          category: 'transaction_error',
          severity: 'high',
          module: 'App.handleSaveTransaction',
          operation: existingId ? 'updateTransaction' : 'createTransaction',
          affectedScreen: activeTab,
          expectedResult: 'Finite non-negative numeric amount',
          observedResult: `amount=${String(txData.amount)}`,
        });
        return;
      }

      if (existingId) {
        updateTransactions(
          transactions.map((t) => (t.id === existingId ? { ...t, ...txData } : t))
        );
      } else {
        const newTx: Transaction = {
          ...txData,
          id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
        };
        updateTransactions([newTx, ...transactions]);
      }

      const formatted = formatCurrency(txData.amount, settings.currency, { notation });
      const sign = txData.type === 'income' ? '+' : txData.type === 'expense' ? '-' : '';
      triggerPopBanner(
        existingId ? `Updated: ${txData.title}` : `Logged: ${txData.title}`,
        `${sign}${formatted}`,
        txData.type
      );
    } catch (err: any) {
      recordAutomaticIssue({
        title: 'Failed financial transaction save operation',
        description: err?.message || 'Transaction persistence threw an unexpected error.',
        category: 'transaction_error',
        severity: 'critical',
        module: 'App.handleSaveTransaction',
        operation: existingId ? 'updateTransaction' : 'createTransaction',
        stackTrace: err?.stack,
        affectedScreen: activeTab,
      });
    }
  };

  const handleDeleteTransaction = (id: string) => {
    updateTransactions(transactions.filter((t) => t.id !== id));
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTransaction(tx);
    setQuickAddInitialType(tx.type);
    setIsQuickAddOpen(true);
  };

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

  const handleMarkRecurringPaid = (
    item: RecurringItem,
    actualAmount?: number,
    paidDate?: string,
    salaryPeriod?: string
  ) => {
    const effectiveDate = paidDate || getTodayIST();
    const refForPeriod =
      item.category === 'salary' && salaryPeriod ? `${salaryPeriod}-15` : effectiveDate;
    const occ = getRecurringOccurrenceStatus(item, transactions, refForPeriod, workingDaysRule);

    if (occ.status === 'paid') {
      return;
    }

    const amountToRecord =
      actualAmount !== undefined && Number.isFinite(actualAmount) && actualAmount > 0
        ? Math.round(actualAmount * 100) / 100
        : item.amount;

    const newTx: Transaction = {
      id: `tx-rec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: item.type,
      category: mapRecurringCategoryToTxCategory(item.category),
      title:
        item.category === 'salary'
          ? `${item.title} (${salaryPeriod || occ.periodKey})`
          : item.title,
      amount: amountToRecord,
      expectedAmount: item.amount,
      date: effectiveDate,
      expectedDate: occ.dueDateStr,
      recurringId: item.id,
      recurringPeriodKey: occ.periodKey,
      salaryPeriod: item.category === 'salary' ? salaryPeriod || occ.periodKey : undefined,
      notes: `${item.type === 'income' ? 'Received' : 'Paid'} for ${occ.periodKey}`,
      createdAt: new Date().toISOString(),
    };

    updateTransactions([newTx, ...transactions]);
    updateRecurring(
      recurring.map((r) => (r.id === item.id ? { ...r, lastPaidDate: effectiveDate } : r))
    );
    triggerPopBanner(
      `${item.type === 'income' ? 'Credited' : 'Paid'}: ${item.title}`,
      `${item.type === 'income' ? '+' : '-'}${formatCurrency(amountToRecord, settings.currency, { notation })}`,
      item.type
    );
  };

  const handleAddLoan = (
    loan: Omit<LoanRecord, 'id' | 'repaymentHistory'>,
    recordCashOutflow: boolean
  ) => {
    const loanId = `loan-${Date.now()}`;
    let disbursementTxId: string | undefined;

    if (recordCashOutflow && loan.principalAmount > 0) {
      disbursementTxId = `tx-loandisp-${Date.now()}`;
      const disbTx: Transaction = {
        id: disbursementTxId,
        type: 'expense',
        category: 'loan_disbursement',
        title: `Loan given to ${loan.borrowerName}`,
        amount: loan.principalAmount,
        date: loan.startDate || getTodayIST(),
        loanId,
        notes: loan.notes || `Principal lent to ${loan.borrowerName}`,
        createdAt: new Date().toISOString(),
      };
      updateTransactions([disbTx, ...transactions]);
    }

    const newLoan: LoanRecord = {
      ...loan,
      id: loanId,
      disbursementTransactionId: disbursementTxId,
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

    const interestPaid =
      repayment.type === 'interest'
        ? repayment.amount
        : repayment.type === 'combined'
        ? repayment.interestComponent || 0
        : 0;
    const principalPaid =
      repayment.type === 'principal'
        ? repayment.amount
        : repayment.type === 'combined'
        ? repayment.principalComponent || 0
        : 0;

    const repId = `rep-${Date.now()}`;
    const newRepayment: LoanRepayment = {
      ...repayment,
      id: repId,
      interestComponent: interestPaid,
      principalComponent: principalPaid,
    };

    const newRemaining = Math.max(0, Math.round((loan.remainingPrincipal - principalPaid) * 100) / 100);
    const isCleared = newRemaining === 0;

    updateLoans(
      loans.map((l) =>
        l.id === loanId
          ? {
              ...l,
              remainingPrincipal: newRemaining,
              status: isCleared ? 'cleared' : l.status,
              repaymentHistory: [newRepayment, ...(l.repaymentHistory || [])],
            }
          : l
      )
    );

    const createdTxs: Transaction[] = [];
    const nowIso = new Date().toISOString();

    if (interestPaid > 0) {
      createdTxs.push({
        id: `tx-loanint-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'income',
        category: 'loan_interest',
        title: `Interest from ${loan.borrowerName}`,
        amount: interestPaid,
        date: repayment.date,
        loanId: loan.id,
        notes: repayment.notes || `Interest for ${repayment.periodKey || repayment.date.slice(0, 7)}`,
        createdAt: nowIso,
      });
    }

    if (principalPaid > 0) {
      createdTxs.push({
        id: `tx-loanprin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'income',
        category: 'loan_principal',
        title: `Principal returned by ${loan.borrowerName}`,
        amount: principalPaid,
        date: repayment.date,
        loanId: loan.id,
        notes: repayment.notes || `Principal repayment`,
        createdAt: nowIso,
      });
    }

    if (createdTxs.length > 0) {
      updateTransactions([...createdTxs, ...transactions]);
    }
  };

  const handleAddDebt = (
    debt: Omit<DebtRecord, 'id' | 'repaymentHistory'>,
    recordCashInflow: boolean
  ) => {
    const debtId = `debt-${Date.now()}`;
    let borrowingTxId: string | undefined;

    if (recordCashInflow && debt.borrowedAmount > 0) {
      borrowingTxId = `tx-borrow-${Date.now()}`;
      const tx: Transaction = {
        id: borrowingTxId,
        type: 'income',
        category: 'borrowing_received',
        title: `Borrowed from ${debt.lenderName}`,
        amount: debt.borrowedAmount,
        date: debt.borrowedDate || getTodayIST(),
        debtId,
        notes: debt.notes || `Borrowed funds received`,
        createdAt: new Date().toISOString(),
      };
      updateTransactions([tx, ...transactions]);
    }

    const newDebt: DebtRecord = {
      ...debt,
      id: debtId,
      borrowingTransactionId: borrowingTxId,
      repaymentHistory: [],
    };
    updateDebts([...debts, newDebt]);
  };

  const handleLogDebtRepayment = (debtId: string, repayment: Omit<DebtRepayment, 'id'>) => {
    const debt = debts.find((d) => d.id === debtId);
    if (!debt) return;

    const prinPaid =
      repayment.type === 'principal'
        ? repayment.amount
        : repayment.type === 'combined'
        ? repayment.principalComponent || 0
        : 0;
    const intPaid =
      repayment.type === 'interest'
        ? repayment.amount
        : repayment.type === 'combined'
        ? repayment.interestComponent || 0
        : 0;

    const newRemaining = Math.max(0, Math.round((debt.remainingPrincipal - prinPaid) * 100) / 100);
    const newRep: DebtRepayment = {
      ...repayment,
      id: `drep-${Date.now()}`,
      principalComponent: prinPaid,
      interestComponent: intPaid,
    };

    updateDebts(
      debts.map((d) =>
        d.id === debtId
          ? {
              ...d,
              remainingPrincipal: newRemaining,
              status: newRemaining === 0 ? 'cleared' : d.status,
              repaymentHistory: [newRep, ...(d.repaymentHistory || [])],
            }
          : d
      )
    );

    const createdTxs: Transaction[] = [];
    const nowIso = new Date().toISOString();

    if (prinPaid > 0) {
      createdTxs.push({
        id: `tx-debtprin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'expense',
        category: 'debt_principal',
        title: `Debt principal paid to ${debt.lenderName}`,
        amount: prinPaid,
        date: repayment.date,
        debtId: debt.id,
        notes: repayment.notes || 'Borrowed principal repayment',
        createdAt: nowIso,
      });
    }

    if (intPaid > 0) {
      createdTxs.push({
        id: `tx-debtint-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'expense',
        category: 'debt_interest',
        title: `Debt interest paid to ${debt.lenderName}`,
        amount: intPaid,
        date: repayment.date,
        debtId: debt.id,
        notes: repayment.notes || 'Borrowed interest payment',
        createdAt: nowIso,
      });
    }

    if (createdTxs.length > 0) {
      updateTransactions([...createdTxs, ...transactions]);
    }
  };

  const handleDeleteDebt = (id: string) => {
    updateDebts(debts.filter((d) => d.id !== id));
  };

  const handleAddBusiness = (
    biz: Omit<BusinessInvestment, 'id'>,
    recordCashOutflow: boolean
  ) => {
    const bizId = `biz-${Date.now()}`;
    const newBiz: BusinessInvestment = { ...biz, id: bizId };
    updateBusinesses([...businesses, newBiz]);

    if (recordCashOutflow && biz.capitalInvested > 0) {
      const tx: Transaction = {
        id: `tx-bizcap-${Date.now()}`,
        type: 'expense',
        category: 'investment',
        title: `Capital invested in ${biz.businessName}`,
        amount: biz.capitalInvested,
        date: biz.startDate || getTodayIST(),
        businessId: bizId,
        notes: biz.notes || 'Business capital investment',
        createdAt: new Date().toISOString(),
      };
      updateTransactions([tx, ...transactions]);
    }
  };

  const handleDeleteBusiness = (id: string) => {
    updateBusinesses(businesses.filter((b) => b.id !== id));
  };

  const handleAddDividendRecord = (
    div: Omit<DividendRecord, 'id'>,
    recordCashMovement: boolean
  ) => {
    const newDivId = `div-${Date.now()}`;
    const kind = div.recordKind || 'dividend';
    const isReceived = (div.payoutStatus || 'received') === 'received';

    let txId: string | undefined;
    if (isReceived && recordCashMovement && div.dividendAmount > 0) {
      txId = `tx-div-${Date.now()}`;
      let tx: Transaction;
      if (kind === 'capital_return') {
        tx = {
          id: txId,
          type: 'income',
          category: 'business_capital_return',
          title: `${div.businessName} Capital Returned`,
          amount: div.dividendAmount,
          date: div.payoutDate,
          dividendId: newDivId,
          businessId: div.businessId,
          notes: div.notes || 'Business capital returned',
          createdAt: new Date().toISOString(),
        };
      } else if (kind === 'capital_invested') {
        tx = {
          id: txId,
          type: 'expense',
          category: 'investment',
          title: `${div.businessName} Additional Capital`,
          amount: div.dividendAmount,
          date: div.payoutDate,
          dividendId: newDivId,
          businessId: div.businessId,
          notes: div.notes || 'Additional capital invested',
          createdAt: new Date().toISOString(),
        };
      } else {
        tx = {
          id: txId,
          type: 'income',
          category: 'dividend',
          title: `${div.businessName} Dividend`,
          amount: div.dividendAmount,
          date: div.payoutDate,
          dividendId: newDivId,
          businessId: div.businessId,
          notes: div.notes || `Dividend received from ${div.businessName}`,
          createdAt: new Date().toISOString(),
        };
      }
      updateTransactions([tx, ...transactions]);
    }

    const newDiv: DividendRecord = {
      ...div,
      id: newDivId,
      transactionId: txId,
    };
    updateDividends([newDiv, ...dividends]);
  };

  const handleMarkDividendReceived = (div: DividendRecord) => {
    const receiveDate = getTodayIST();
    const txId = `tx-div-${Date.now()}`;
    const tx: Transaction = {
      id: txId,
      type: 'income',
      category: div.recordKind === 'capital_return' ? 'business_capital_return' : 'dividend',
      title: `${div.businessName} ${
        div.recordKind === 'capital_return' ? 'Capital Returned' : 'Dividend'
      }`,
      amount: div.dividendAmount,
      date: receiveDate,
      dividendId: div.id,
      businessId: div.businessId,
      notes: div.notes || 'Marked as received',
      createdAt: new Date().toISOString(),
    };

    updateTransactions([tx, ...transactions]);
    updateDividends(
      dividends.map((d) =>
        d.id === div.id
          ? { ...d, payoutStatus: 'received', payoutDate: receiveDate, transactionId: txId }
          : d
      )
    );
  };

  const handleDeleteDividend = (id: string) => {
    updateDividends(dividends.filter((d) => d.id !== id));
  };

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

  const handleAddDocument = async (doc: Omit<VaultDocument, 'id' | 'createdAt'>) => {
    const newDoc: VaultDocument = {
      ...doc,
      id: `doc-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const nextDocs = await saveVaultDocumentSafe(newDoc, vaultDocuments);
    setVaultDocuments(nextDocs);
  };

  const handleDeleteDocument = async (id: string) => {
    const nextDocs = await removeVaultDocumentSafe(id, vaultDocuments);
    setVaultDocuments(nextDocs);
  };

  const handleSaveDeficitAudit = (entry: Omit<DeficitAuditEntry, 'id' | 'createdAt'>) => {
    const newAudit: DeficitAuditEntry = {
      ...entry,
      id: `def-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    updateDeficits([newAudit, ...deficits.filter((d) => d.month !== entry.month)]);
  };

  const todayIST = getTodayIST();
  const urgentDueCount = useMemo(() => {
    return recurring.filter((item) => {
      if (item.status !== 'active') return false;
      const occ = getRecurringOccurrenceStatus(item, transactions, todayIST, workingDaysRule);
      return occ.status === 'overdue' || occ.status === 'due_today';
    }).length;
  }, [recurring, transactions, todayIST, workingDaysRule]);

  const openIssuesCount = useMemo(
    () => issues.filter(isIssueOpen).length,
    [issues]
  );

  const dataBundle: FinFlowDataBundle = useMemo(
    () => ({
      transactions,
      recurring,
      loans,
      debts,
      businesses,
      dividends,
      notes,
      vault: vaultDocuments,
      deficits,
      settings,
      issues,
      diagnosticLogs,
    }),
    [
      transactions,
      recurring,
      loans,
      debts,
      businesses,
      dividends,
      notes,
      vaultDocuments,
      deficits,
      settings,
      issues,
      diagnosticLogs,
    ]
  );

  const openQuickAddBlank = (defaultType: TransactionType = 'expense', initialDate?: string) => {
    setEditingTransaction(null);
    setQuickAddInitialType(defaultType);
    setQuickAddInitialDate(initialDate);
    setIsQuickAddOpen(true);
  };

  const handleFooterExportBackup = async () => {
    const payload = await exportFullBackup();
    handleUpdateSettings({ lastBackupDate: payload.exportedAt });
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0A111F] text-[#111827] dark:text-[#F8FAFC] flex font-sans transition-colors">
      {isLocked && settings.isPinEnabled && (
        <PINLockScreen
          storedPin={settings.pin}
          masterPassword={settings.masterPassword || 'admin'}
          onUnlock={() => setIsLocked(false)}
        />
      )}

      {/* Desktop Left Sidebar */}
      <SidebarNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenQuickAdd={() => openQuickAddBlank('expense')}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenReportIssue={() => setIsReportIssueOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenWelcomeTour={() => setIsWelcomeTourOpen(true)}
        urgentDueCount={urgentDueCount}
        openIssuesCount={openIssuesCount}
      />

      {/* Right Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          pageTitle={TAB_TITLES[activeTab]}
          isHome={activeTab === 'overview'}
          onBackHome={() => setActiveTab('overview')}
          onOpenMore={() => setActiveTab('more')}
          onOpenIssues={() => setActiveTab('issues')}
          openIssuesCount={openIssuesCount}
          currentCurrency={settings.currency}
          onCurrencyChange={(curr: CurrencyCode) => handleUpdateSettings({ currency: curr })}
          isPrivacyMode={settings.isPrivacyMode}
          onTogglePrivacy={() => handleUpdateSettings({ isPrivacyMode: !settings.isPrivacyMode })}
          currentTheme={settings.theme}
          onToggleTheme={handleToggleTheme}
          onLockApp={() => setIsLocked(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenQuickAdd={() => openQuickAddBlank('expense')}
          onOpenReportIssue={() => setIsReportIssueOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        />

        {!isOnline && (
          <div className="bg-[#C9A24E] text-[#0B1F3B] px-4 py-2 text-xs font-bold flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4" />
            <span>Offline Mode — All data is stored locally on your device.</span>
          </div>
        )}

        {/* Celebratory Spring Pop Confirmation Banner */}
        <AnimatePresence>
          {popFeedback && (
            <motion.div
              key={popFeedback.id}
              initial={{ opacity: 0, y: -20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 460, damping: 26 }}
              className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
            >
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#0B1F3B] text-white border border-[#C9A24E]/60 shadow-[0_12px_28px_rgba(11,31,59,0.34)] whitespace-nowrap">
                <CheckCircle2 className="w-4 h-4 text-[#C9A24E] shrink-0" />
                <span className="text-xs font-semibold">{popFeedback.title}</span>
                <span
                  className={`text-xs font-mono-numbers font-bold ${
                    popFeedback.tone === 'income'
                      ? 'text-[#4ADE80]'
                      : popFeedback.tone === 'expense'
                      ? 'text-[#FCA5A5]'
                      : 'text-[#C9A24E]'
                  }`}
                >
                  {popFeedback.amountLabel}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-28 lg:pb-10">
          <ErrorBoundary
            scopeName={`FinTrack.${activeTab}`}
            onOpenIssueCentre={() => setActiveTab('issues')}
          >
          <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
          {activeTab === 'overview' && (
            <DashboardView
              transactions={transactions}
              recurring={recurring}
              loans={loans}
              debts={debts}
              businesses={businesses}
              dividends={dividends}
              deficits={deficits}
              openingBalance={settings.openingBalance}
              openingBalances={settings.openingBalances}
              workingDaysRule={workingDaysRule}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
              onMarkRecurringPaid={handleMarkRecurringPaid}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onNavigateToTab={setActiveTab}
              onOpenQuickAdd={(defaultType) => openQuickAddBlank(defaultType || 'expense')}
              onOpenOpeningBalanceSetup={() => setIsSettingsOpen(true)}
              onSaveDeficitAudit={handleSaveDeficitAudit}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              openingBalance={settings.openingBalance}
              openingBalances={settings.openingBalances}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
              onOpenQuickAdd={() => openQuickAddBlank('expense')}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeTab === 'lending' && (
            <LendingView
              loans={loans}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
              onAddLoan={handleAddLoan}
              onUpdateLoan={handleUpdateLoan}
              onDeleteLoan={handleDeleteLoan}
              onLogRepayment={handleLogRepayment}
              onNavigateBorrowed={() => setActiveTab('debts')}
              totalBorrowedOutstanding={debts.reduce((s, d) => s + (d.remainingPrincipal || 0), 0)}
            />
          )}

          {activeTab === 'business' && (
            <BusinessView
              businesses={businesses}
              dividends={dividends}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
              onAddBusiness={handleAddBusiness}
              onDeleteBusiness={handleDeleteBusiness}
              onAddDividendRecord={handleAddDividendRecord}
              onMarkDividendReceived={handleMarkDividendReceived}
              onDeleteDividend={handleDeleteDividend}
            />
          )}

          {activeTab === 'more' && (
            <MoreHubView
              onNavigate={setActiveTab}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onOpenReportIssue={() => setIsReportIssueOpen(true)}
              onOpenWelcomeTour={() => setIsWelcomeTourOpen(true)}
              counts={{
                urgentBills: urgentDueCount,
                activeDebts: debts.filter((d) => d.status === 'active' && d.remainingPrincipal > 0)
                  .length,
                notesOpen: notes.filter((n) => n.status !== 'settled').length,
                vaultDocs: vaultDocuments.length,
                openIssues: openIssuesCount,
              }}
            />
          )}

          {activeTab === 'bills' && (
            <RecurringBillsView
              recurring={recurring}
              transactions={transactions}
              workingDaysRule={workingDaysRule}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
              onAddRecurring={handleAddRecurring}
              onUpdateRecurring={handleUpdateRecurringItem}
              onDeleteRecurring={handleDeleteRecurring}
              onMarkPaid={handleMarkRecurringPaid}
            />
          )}

          {activeTab === 'debts' && (
            <BorrowedMoneyView
              debts={debts}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
              onAddDebt={handleAddDebt}
              onLogDebtRepayment={handleLogDebtRepayment}
              onDeleteDebt={handleDeleteDebt}
              onNavigateLending={() => setActiveTab('lending')}
              totalLentOutstanding={loans.reduce((s, l) => s + (l.remainingPrincipal || 0), 0)}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              transactions={transactions}
              recurring={recurring}
              loans={loans}
              debts={debts}
              businesses={businesses}
              dividends={dividends}
              openingBalance={settings.openingBalance}
              openingBalances={settings.openingBalances}
              workingDaysRule={workingDaysRule}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              transactions={transactions}
              recurring={recurring}
              loans={loans}
              openingBalance={settings.openingBalance}
              openingBalances={settings.openingBalances}
              workingDaysRule={workingDaysRule}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
              onOpenQuickAddWithDate={(d) => openQuickAddBlank('expense', d)}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeTab === 'notes' && (
            <NotesTrackerView
              notes={notes}
              currency={settings.currency}
              notation={notation}
              isPrivacyMode={settings.isPrivacyMode}
              onAddNote={handleAddNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
            />
          )}

          {activeTab === 'vault' && (
            <DocumentVaultView
              documents={vaultDocuments}
              onAddDocument={handleAddDocument}
              onDeleteDocument={handleDeleteDocument}
            />
          )}

          {activeTab === 'issues' && (
            <IssueCentreView
              issues={issues}
              logs={diagnosticLogs}
              onOpenReportModal={() => setIsReportIssueOpen(true)}
              onRunDiagnosticsScan={() => runAutomatedDiagnosticsScan(dataBundle)}
              onStatusChange={(id, status, note) => updateIssueStatus(id, status, note)}
              onEditIssue={(id, patch) => editIssueDetails(id, patch)}
              onAddComment={(id, text) => addIssueComment(id, text)}
              onLinkIssue={(id, targetId) => linkRelatedIssues(id, targetId)}
              onUnlinkIssue={(id, targetId) => unlinkRelatedIssues(id, targetId)}
              onDeleteIssue={(id) => deleteIssue(id)}
              onClearLogsPreserveIssues={() => clearDiagnosticLogs({ preserveIssues: true })}
              onRefreshDiagnostics={refreshDiagnostics}
            />
          )}
          </motion.div>
          </AnimatePresence>
          </ErrorBoundary>
        </main>

        <AppFooter
          onNavigate={setActiveTab}
          onExportBackup={handleFooterExportBackup}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenReportIssue={() => setIsReportIssueOpen(true)}
          isPrivacyMode={settings.isPrivacyMode}
          onTogglePrivacy={() => handleUpdateSettings({ isPrivacyMode: !settings.isPrivacyMode })}
          transactionCount={transactions.length}
          vaultCount={vaultDocuments.length}
        />
      </div>

      {/* Mobile Floating Champagne Gold Quick Add FAB */}
      <motion.button
        type="button"
        onClick={() => openQuickAddBlank('expense')}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.92 }}
        aria-label="New Transaction"
        title="New Transaction"
        className="lg:hidden fixed bottom-[82px] right-4 z-35 w-13 h-13 rounded-full ft-btn-gold flex items-center justify-center"
      >
        <Plus className="w-6 h-6 stroke-[2.5]" />
      </motion.button>

      {/* Mobile Bottom Nav */}
      <BottomNavBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenQuickAdd={() => openQuickAddBlank('expense')}
        urgentDueCount={urgentDueCount}
      />

      {/* 3-4 Click Quick Add / Edit Transaction Pop */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => {
          setIsQuickAddOpen(false);
          setEditingTransaction(null);
          setQuickAddInitialDate(undefined);
        }}
        onSave={handleSaveTransaction}
        initialType={quickAddInitialType}
        editingTransaction={
          editingTransaction
            ? editingTransaction
            : quickAddInitialDate
            ? ({
                id: '',
                type: quickAddInitialType,
                category: quickAddInitialType === 'income' ? 'salary' : 'groceries',
                title: '',
                amount: 0,
                date: quickAddInitialDate,
                createdAt: '',
              } as Transaction)
            : null
        }
        currency={settings.currency}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        dataBundle={dataBundle}
        onUpdateSettings={handleUpdateSettings}
        onDataRestored={reloadAllData}
      />

      <ReportIssueModal
        isOpen={isReportIssueOpen}
        onClose={() => setIsReportIssueOpen(false)}
        currentScreen={activeTab}
        onIssueSubmitted={refreshDiagnostics}
        onOpenIssueCentre={() => setActiveTab('issues')}
      />

      <WelcomeShowcaseModal
        isOpen={isWelcomeTourOpen}
        onClose={() => setIsWelcomeTourOpen(false)}
      />

      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigate={setActiveTab}
        onOpenQuickAdd={() => openQuickAddBlank('expense')}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenReportIssue={() => setIsReportIssueOpen(true)}
        onExportBackup={handleFooterExportBackup}
        onTogglePrivacy={() => handleUpdateSettings({ isPrivacyMode: !settings.isPrivacyMode })}
        onToggleTheme={handleToggleTheme}
        onRunDiagnosticsScan={() => runAutomatedDiagnosticsScan(dataBundle)}
        currentTheme={settings.theme}
        isPrivacyMode={settings.isPrivacyMode}
      />
    </div>
    </MotionConfig>
  );
}
