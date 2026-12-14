import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DashboardView } from '../src/components/DashboardView';
import { TransactionsView } from '../src/components/TransactionsView';
import { LendingView } from '../src/components/LendingView';
import { BusinessView } from '../src/components/BusinessView';
import { BorrowedMoneyView } from '../src/components/BorrowedMoneyView';
import { RecurringBillsView } from '../src/components/RecurringBillsView';
import { ReportsView } from '../src/components/ReportsView';
import { CalendarView } from '../src/components/CalendarView';
import { NotesTrackerView } from '../src/components/NotesTrackerView';
import { DocumentVaultView } from '../src/components/DocumentVaultView';
import { MoreHubView } from '../src/components/MoreHubView';
import { PINLockScreen } from '../src/components/PINLockScreen';
import { QuickAddModal } from '../src/components/QuickAddModal';
import { SettingsModal } from '../src/components/SettingsModal';
import { IssueCentreView } from '../src/components/IssueCentreView';
import { ReportIssueModal } from '../src/components/ReportIssueModal';
import { GeminiPreviewModal } from '../src/components/GeminiPreviewModal';
import { DEFAULT_SETTINGS, FinFlowDataBundle } from '../src/utils/storage';
import { Transaction, RecurringItem, LoanRecord, DebtRecord, BusinessInvestment, DividendRecord } from '../src/types/finance';
import { DiagnosticIssue } from '../src/types/diagnostics';

// Ensure browser-like globals for SSR component tests
if (typeof (globalThis as any).localStorage === 'undefined') {
  const map = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => map.set(k, v),
    removeItem: (k: string) => map.delete(k),
    clear: () => map.clear(),
    key: () => null,
    length: 0,
  };
}

const sampleTx: Transaction[] = [
  {
    id: 'tx-1',
    type: 'income',
    category: 'salary',
    title: 'Monthly Salary',
    amount: 40000,
    date: '2026-12-01',
    salaryPeriod: '2026-11',
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'tx-2',
    type: 'expense',
    category: 'rent',
    title: 'Apartment Rent',
    amount: 55000,
    date: '2026-12-05',
    createdAt: '2026-12-05T10:00:00.000Z',
  },
];

const sampleRecurring: RecurringItem[] = [
  {
    id: 'rec-1',
    title: 'Monthly Salary',
    type: 'income',
    category: 'salary',
    amount: 85000,
    frequency: 'monthly',
    dueDay: 31,
    isLastWorkingDay: true,
    autoReminderDays: 3,
    status: 'active',
  },
  {
    id: 'rec-2',
    title: 'Internet Fiber',
    type: 'expense',
    category: 'utility',
    amount: 1199,
    frequency: 'monthly',
    dueDay: 15,
    autoReminderDays: 3,
    status: 'active',
  },
];

const sampleLoans: LoanRecord[] = [
  {
    id: 'loan-1',
    borrowerName: 'Arjun',
    principalAmount: 100000,
    remainingPrincipal: 100000,
    interestRatePercent: 2,
    monthlyInterestDueDay: 5,
    recurring: true,
    startDate: '2026-10-01',
    firstInterestDueDate: '2026-11-05',
    status: 'active',
    repaymentHistory: [],
  },
];

const sampleDebts: DebtRecord[] = [
  {
    id: 'debt-1',
    lenderName: 'Personal Credit Line',
    borrowedAmount: 40000,
    remainingPrincipal: 25000,
    interestRatePercent: 1,
    borrowedDate: '2026-09-01',
    status: 'active',
    repaymentHistory: [],
  },
];

const sampleBusinesses: BusinessInvestment[] = [
  {
    id: 'biz-1',
    businessName: 'Retail Store Share',
    capitalInvested: 150000,
    capitalReturned: 0,
    startDate: '2026-06-01',
    status: 'active',
  },
];

const sampleDividends: DividendRecord[] = [
  {
    id: 'div-1',
    businessId: 'biz-1',
    businessName: 'Retail Store Share',
    investedCapital: 150000,
    payoutDate: '2026-12-10',
    dividendAmount: 9000,
    payoutStatus: 'received',
    recordKind: 'dividend',
  },
];

test('uiRender: all redesigned FinTrack views render cleanly and show negative balances truthfully', () => {
  const noop = () => {};

  const dashboardHtml = renderToStaticMarkup(
    React.createElement(DashboardView, {
      transactions: sampleTx,
      recurring: sampleRecurring,
      loans: sampleLoans,
      debts: sampleDebts,
      businesses: sampleBusinesses,
      dividends: sampleDividends,
      deficits: [],
      openingBalance: 0,
      workingDaysRule: 'mon_sat',
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
      onMarkRecurringPaid: noop,
      onEditTransaction: noop,
      onDeleteTransaction: noop,
      onNavigateToTab: noop,
      onOpenQuickAdd: noop,
      onOpenOpeningBalanceSetup: noop,
      onSaveDeficitAudit: noop,
    })
  );
  // Negative cash balance (-15,000) MUST appear visibly (not clamped to 0!)
  assert.match(dashboardHtml, /-₹15,000/);
  assert.match(dashboardHtml, /Available Cash Balance/);

  const txHtml = renderToStaticMarkup(
    React.createElement(TransactionsView, {
      transactions: sampleTx,
      openingBalance: 0,
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
      onOpenQuickAdd: noop,
      onEditTransaction: noop,
      onDeleteTransaction: noop,
    })
  );
  assert.match(txHtml, /Apartment Rent/);

  const lendingHtml = renderToStaticMarkup(
    React.createElement(LendingView, {
      loans: sampleLoans,
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
      onAddLoan: noop,
      onUpdateLoan: noop,
      onDeleteLoan: noop,
      onLogRepayment: noop,
    })
  );
  assert.match(lendingHtml, /Arjun/);

  const bizHtml = renderToStaticMarkup(
    React.createElement(BusinessView, {
      businesses: sampleBusinesses,
      dividends: sampleDividends,
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
      onAddBusiness: noop,
      onDeleteBusiness: noop,
      onAddDividendRecord: noop,
      onMarkDividendReceived: noop,
      onDeleteDividend: noop,
    })
  );
  assert.match(bizHtml, /Retail Store Share/);

  const debtHtml = renderToStaticMarkup(
    React.createElement(BorrowedMoneyView, {
      debts: sampleDebts,
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
      onAddDebt: noop,
      onLogDebtRepayment: noop,
      onDeleteDebt: noop,
    })
  );
  assert.match(debtHtml, /Personal Credit Line/);

  const billsHtml = renderToStaticMarkup(
    React.createElement(RecurringBillsView, {
      recurring: sampleRecurring,
      transactions: sampleTx,
      workingDaysRule: 'mon_sat',
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
      onAddRecurring: noop,
      onUpdateRecurring: noop,
      onDeleteRecurring: noop,
      onMarkPaid: noop,
    })
  );
  assert.match(billsHtml, /Internet Fiber/);

  const reportsHtml = renderToStaticMarkup(
    React.createElement(ReportsView, {
      transactions: sampleTx,
      recurring: sampleRecurring,
      loans: sampleLoans,
      debts: sampleDebts,
      businesses: sampleBusinesses,
      dividends: sampleDividends,
      openingBalance: 0,
      workingDaysRule: 'mon_sat',
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
    })
  );
  assert.match(reportsHtml, /Reports &amp; Reconciliation/);

  const calHtml = renderToStaticMarkup(
    React.createElement(CalendarView, {
      transactions: sampleTx,
      recurring: sampleRecurring,
      loans: sampleLoans,
      openingBalance: 0,
      workingDaysRule: 'mon_sat',
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
      onOpenQuickAddWithDate: noop,
      onEditTransaction: noop,
      onDeleteTransaction: noop,
    })
  );
  assert.match(calHtml, /Daily Ledger/);

  const notesHtml = renderToStaticMarkup(
    React.createElement(NotesTrackerView, {
      notes: [],
      currency: 'INR',
      notation: 'indian',
      isPrivacyMode: false,
      onAddNote: noop,
      onUpdateNote: noop,
      onDeleteNote: noop,
    })
  );
  assert.match(notesHtml, /No financial notes yet/);

  const vaultHtml = renderToStaticMarkup(
    React.createElement(DocumentVaultView, {
      documents: [],
      onAddDocument: noop,
      onDeleteDocument: noop,
    })
  );
  assert.match(vaultHtml, /Document Vault is empty/);

  const moreHtml = renderToStaticMarkup(
    React.createElement(MoreHubView, {
      onNavigate: noop,
      onOpenSettings: noop,
      counts: { urgentBills: 1, activeDebts: 1, notesOpen: 0, vaultDocs: 0 },
    })
  );
  assert.match(moreHtml, /Borrowed Money/);

  const pinHtml = renderToStaticMarkup(
    React.createElement(PINLockScreen, {
      storedPin: '1234',
      masterPassword: 'customSecretPassword',
      onUnlock: noop,
    })
  );
  assert.match(pinHtml, /FinTrack/);

  const quickAddHtml = renderToStaticMarkup(
    React.createElement(QuickAddModal, {
      isOpen: true,
      onClose: noop,
      onSave: noop,
      currency: 'INR',
    })
  );
  assert.match(quickAddHtml, /New Transaction/);

  const bundle: FinFlowDataBundle = {
    transactions: sampleTx,
    recurring: sampleRecurring,
    loans: sampleLoans,
    debts: sampleDebts,
    businesses: sampleBusinesses,
    dividends: sampleDividends,
    notes: [],
    vault: [],
    deficits: [],
    settings: DEFAULT_SETTINGS,
  };
  const settingsHtml = renderToStaticMarkup(
    React.createElement(SettingsModal, {
      isOpen: true,
      onClose: noop,
      settings: DEFAULT_SETTINGS,
      dataBundle: bundle,
      onUpdateSettings: noop,
      onDataRestored: noop,
    })
  );
  assert.match(settingsHtml, /Opening Cash Balance/);

  const sampleIssue: DiagnosticIssue = {
    id: 'ISS-202612-TEST',
    fingerprint: 'reconciliation::financeEngine::sample',
    title: 'Sample Cash Reconciliation Check',
    description: 'Verifies Issue Centre and Gemini preview rendering.',
    status: 'new',
    severity: 'high',
    category: 'reconciliation',
    source: 'automatic',
    detectedAt: '2026-12-12T10:00:00.000Z',
    lastOccurredAt: '2026-12-12T10:00:00.000Z',
    occurrenceCount: 1,
    appVersion: '4.0.0',
    deviceInfo: 'SSR Test',
    relatedIssueIds: [],
    relatedLogIds: [],
    comments: [],
    resolutionHistory: [],
  };

  const issueCentreHtml = renderToStaticMarkup(
    React.createElement(IssueCentreView, {
      issues: [sampleIssue],
      logs: [],
      onOpenReportModal: noop,
      onRunDiagnosticsScan: () => ({ detectedCount: 0, groupedCount: 0 }),
      onStatusChange: noop,
      onEditIssue: noop,
      onAddComment: noop,
      onLinkIssue: noop,
      onUnlinkIssue: noop,
      onDeleteIssue: noop,
      onClearLogsPreserveIssues: noop,
      onRefreshDiagnostics: noop,
    })
  );
  assert.match(issueCentreHtml, /Analyse Issues with Google Gemini/);
  assert.match(issueCentreHtml, /Sample Cash Reconciliation Check/);

  const reportModalHtml = renderToStaticMarkup(
    React.createElement(ReportIssueModal, {
      isOpen: true,
      onClose: noop,
      currentScreen: 'overview',
    })
  );
  assert.match(reportModalHtml, /Submit Issue Report/);

  const geminiModalHtml = renderToStaticMarkup(
    React.createElement(GeminiPreviewModal, {
      isOpen: true,
      onClose: noop,
      selectedIssues: [sampleIssue],
      logs: [],
    })
  );
  assert.match(geminiModalHtml, /Continue to Gemini/);
});
