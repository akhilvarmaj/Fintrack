import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addIssueComment,
  buildIssueExportBundle,
  clearDiagnosticLogs,
  computeIssueMetrics,
  createManualIssue,
  filterIssues,
  importIssuesFromJson,
  installGlobalDiagnosticListeners,
  linkRelatedIssues,
  loadDiagnosticLogs,
  loadIssues,
  logDiagnostic,
  recordAutomaticIssue,
  runAutomatedDiagnosticsScan,
  saveDiagnosticLogs,
  saveIssues,
  updateIssueStatus,
} from '../src/utils/diagnosticsService';
import { maskSensitiveText } from '../src/utils/diagnosticsMasking';
import {
  DEFAULT_GEMINI_REPORT_OPTIONS,
  OFFICIAL_GEMINI_APP_URL,
  buildGeminiDiagnosticPrompt,
  copyDiagnosticReportToClipboard,
  launchOfficialGeminiDestination,
} from '../src/utils/geminiDiagnostics';
import {
  DEFAULT_SETTINGS,
  applyBackupImportAsync,
  loadAllDataFromLocalStorage,
  validateBackupContent,
} from '../src/utils/storage';

// Mock browser globals safely for Node test runner
const mockStore = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => mockStore.set(k, String(v)),
  removeItem: (k: string) => mockStore.delete(k),
  clear: () => mockStore.clear(),
  key: () => null,
  length: 0,
};

function resetDiagnosticsState() {
  mockStore.clear();
  saveIssues([]);
  saveDiagnosticLogs([]);
}

test('diagnostics: masks secrets, PINs, tokens, emails, phones, bank digits & binary blobs', () => {
  const raw =
    'pin=1234 masterPassword="mySecret" apiKey=AIzaSyDummySecretToken1234567890 email=user@example.com phone=+91 9876543210 acct=123456789012 upi=akhil@okaxis img=data:image/png;base64,AAAAABBBBBCCCCCDDDDDEEEEEFFFFFGGGGGHHHHH';
  const masked = maskSensitiveText(raw, { maskPersonalIdentifiers: true });

  assert.equal(masked.includes('1234'), false);
  assert.equal(masked.includes('mySecret'), false);
  assert.equal(masked.includes('AIzaSyDummy'), false);
  assert.equal(masked.includes('user@example.com'), false);
  assert.equal(masked.includes('9876543210'), false);
  assert.equal(masked.includes('123456789012'), false);
  assert.equal(masked.includes('akhil@okaxis'), false);
  assert.equal(masked.includes('AAAAABBBBB'), false);
  assert.match(masked, /\[REDACTED/);
});

test('diagnostics: automatic JS runtime error & unhandled promise rejection capture listeners', () => {
  resetDiagnosticsState();

  const windowHandlers = new Map<string, Array<(ev: any) => void>>();
  (globalThis as any).window = {
    innerWidth: 1440,
    innerHeight: 900,
    matchMedia: () => ({ matches: false }),
    addEventListener: (name: string, fn: (ev: any) => void) => {
      const list = windowHandlers.get(name) || [];
      list.push(fn);
      windowHandlers.set(name, list);
    },
    open: () => ({ focus: () => {} }),
  };

  installGlobalDiagnosticListeners();

  // Fire JS runtime error
  for (const fn of windowHandlers.get('error') || []) {
    fn({
      message: 'Uncaught TypeError: Cannot read properties of undefined',
      filename: '/src/components/DashboardView.tsx',
      lineno: 142,
      colno: 18,
      error: new Error('Uncaught TypeError: Cannot read properties of undefined'),
    });
  }

  // Fire Unhandled Promise Rejection
  for (const fn of windowHandlers.get('unhandledrejection') || []) {
    fn({
      reason: new Error('IndexedDB transaction aborted unexpectedly'),
    });
  }

  const issues = loadIssues();
  assert.equal(issues.length, 2);
  assert.equal(issues.some((i) => i.category === 'runtime_error' && i.source === 'automatic'), true);
  assert.equal(
    issues.some((i) => i.category === 'promise_rejection' && i.source === 'automatic'),
    true
  );
  assert.ok(loadDiagnosticLogs().length >= 2);
});

test('diagnostics: manual issue creation, duplicate grouping, comments, linking & status workflow', () => {
  resetDiagnosticsState();

  logDiagnostic('WARNING', {
    module: 'reports',
    operation: 'reconcile',
    errorCategory: 'reconciliation',
    message: 'Sample masked warning log with pin=9999',
  });

  const first = createManualIssue({
    title: 'Balance mismatch in monthly chart',
    description: 'Closing balance appears different from expected after editing rent.',
    affectedScreen: 'reports',
    category: 'reconciliation',
    severity: 'high',
    reproductionSteps: 'Open Reports -> Select Dec 2026',
    attachRecentDiagnostics: true,
  });

  assert.equal(first.grouped, false);
  assert.match(first.issue.id, /^ISS-/);
  assert.equal(first.issue.source, 'user_reported');
  assert.equal(first.issue.technicalDetails?.includes('9999'), false);

  // Automatic duplicate grouping for repeated automatic errors
  const auto1 = recordAutomaticIssue({
    title: 'Vault IDB timeout',
    description: 'Timed out reading vault',
    category: 'indexeddb_vault',
    severity: 'high',
    module: 'vaultDb',
    operation: 'getAllVaultDocumentsFromIDB',
  });
  const auto2 = recordAutomaticIssue({
    title: 'Vault IDB timeout',
    description: 'Timed out reading vault again',
    category: 'indexeddb_vault',
    severity: 'high',
    module: 'vaultDb',
    operation: 'getAllVaultDocumentsFromIDB',
  });

  assert.equal(auto1.grouped, false);
  assert.equal(auto2.grouped, true);
  assert.equal(auto2.issue.id, auto1.issue.id);
  assert.equal(auto2.issue.occurrenceCount, 2);

  // Status updates, comments & issue linking
  const commented = addIssueComment(first.issue.id, 'Checked localStorage tx list.');
  assert.equal(commented?.comments.length, 1);

  const linked = linkRelatedIssues(first.issue.id, auto1.issue.id);
  assert.equal(linked, true);

  const resolved = updateIssueStatus(first.issue.id, 'resolved', 'Verified formula works.');
  assert.equal(resolved?.status, 'resolved');
  assert.ok((resolved?.resolutionHistory.length || 0) >= 2);

  // Filtering and search
  const all = loadIssues();
  assert.equal(filterIssues(all, { status: 'open' }).length, 1);
  assert.equal(filterIssues(all, { status: 'resolved' }).length, 1);
  assert.equal(filterIssues(all, { search: 'Vault IDB' }).length, 1);
  assert.equal(filterIssues(all, { source: 'user_reported' }).length, 1);

  const metrics = computeIssueMetrics(all);
  assert.equal(metrics.total, 2);
  assert.equal(metrics.open, 1);
  assert.equal(metrics.resolved, 1);
});

test('diagnostics: read-only financial audit flags anomalies without modifying records', () => {
  resetDiagnosticsState();

  const snapshot = {
    transactions: [
      {
        id: 'tx-dup-1',
        type: 'expense' as const,
        category: 'groceries' as const,
        title: 'Supermarket',
        amount: 1200,
        date: '2026-12-10',
        createdAt: '2026-12-10T10:00:00.000Z',
      },
      {
        id: 'tx-dup-2',
        type: 'expense' as const,
        category: 'groceries' as const,
        title: 'Supermarket',
        amount: 1200,
        date: '2026-12-10',
        createdAt: '2026-12-10T10:01:00.000Z',
      },
    ],
    recurring: [],
    loans: [
      {
        id: 'loan-bad',
        borrowerName: 'Test Borrower',
        principalAmount: 5000,
        remainingPrincipal: 6500, // discrepancy
        interestRatePercent: 2,
        monthlyInterestDueDay: 5,
        recurring: true,
        startDate: '2026-11-01',
        status: 'active' as const,
        repaymentHistory: [],
      },
    ],
    debts: [],
    businesses: [],
    dividends: [],
    notes: [],
    vault: [],
    deficits: [],
    settings: DEFAULT_SETTINGS,
  };

  const scanRes = runAutomatedDiagnosticsScan(snapshot);
  assert.ok(scanRes.detectedCount >= 2);

  // Financial records remain untouched
  assert.equal(snapshot.transactions.length, 2);
  assert.equal(snapshot.loans[0].remainingPrincipal, 6500);

  const issues = loadIssues();
  assert.equal(issues.every((i) => i.isUnverifiedDiscrepancy === true), true);
});

test('gemini integration: structured prompt generation, clipboard copy + failure fallback & safe launch URL', async () => {
  resetDiagnosticsState();

  const created = createManualIssue({
    title: 'Loan interest calculation check for user@example.com',
    description: 'Verify formula with pin=4321 and phone 9876543210.',
    affectedScreen: 'lending',
    category: 'loan_interest',
    severity: 'critical',
  });

  const prompt = buildGeminiDiagnosticPrompt(
    [created.issue],
    loadDiagnosticLogs(),
    DEFAULT_GEMINI_REPORT_OPTIONS
  );

  // Required senior engineering prompt & sections
  assert.match(prompt, /senior full-stack engineer, financial software engineer and debugging specialist/);
  assert.match(prompt, /Prioritise issues by severity and financial impact/);
  assert.match(prompt, /consolidated remediation plan in implementation order/);
  assert.match(prompt, new RegExp(created.issue.id));

  // Privacy guardrails: secrets and personal identifiers masked
  assert.equal(prompt.includes('user@example.com'), false);
  assert.equal(prompt.includes('4321'), false);
  assert.equal(prompt.includes('9876543210'), false);

  // Clipboard success path
  let copiedText = '';
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: async (text: string) => {
          copiedText = text;
        },
      },
    },
  });
  const okCopy = await copyDiagnosticReportToClipboard(prompt);
  assert.equal(okCopy.copied, true);
  assert.equal(copiedText, prompt);

  // Clipboard failure fallback path
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: async () => {
          throw new Error('Clipboard permission denied');
        },
      },
    },
  });
  (globalThis as any).document = undefined;
  const failedCopy = await copyDiagnosticReportToClipboard(prompt);
  assert.equal(failedCopy.copied, false);
  assert.ok(failedCopy.error);

  // Official Gemini destination check (never auto-submits)
  let openedUrl = '';
  (globalThis as any).window = {
    open: (url: string) => {
      openedUrl = url;
      return {};
    },
  };
  const launch = launchOfficialGeminiDestination();
  assert.equal(launch.opened, true);
  assert.equal(launch.url, OFFICIAL_GEMINI_APP_URL);
  assert.equal(openedUrl, 'https://gemini.google.com/app');
});

test('diagnostics: multi-select export, clear logs preserving issues, and full backup/import restoration', async () => {
  resetDiagnosticsState();

  const iss1 = createManualIssue({
    title: 'First open issue',
    description: 'Needs fix',
    affectedScreen: 'overview',
    category: 'ui_component',
    severity: 'medium',
  }).issue;
  addIssueComment(iss1.id, 'Preserved investigation comment');

  const iss2 = createManualIssue({
    title: 'Second resolved issue',
    description: 'Already resolved',
    affectedScreen: 'bills',
    category: 'recurring_schedule',
    severity: 'low',
  }).issue;
  updateIssueStatus(iss2.id, 'resolved', 'Done');

  // Selected & Unresolved exports
  const selectedExport = buildIssueExportBundle('selected_issues', [iss1.id]);
  assert.equal(selectedExport.issues.length, 1);
  assert.equal(selectedExport.issues[0].id, iss1.id);

  const unresolvedExport = buildIssueExportBundle('unresolved_issues');
  assert.equal(unresolvedExport.issues.length, 1);

  // Clear logs while preserving issues
  clearDiagnosticLogs({ preserveIssues: true });
  assert.equal(loadDiagnosticLogs().length, 0);
  assert.equal(loadIssues().length, 2);

  // Wipe and duplicate-safe JSON import
  const fullConsolidated = JSON.stringify(buildIssueExportBundle('consolidated_report'));
  saveIssues([]);
  const imp1 = importIssuesFromJson(fullConsolidated);
  assert.equal(imp1.success, true);
  assert.equal(imp1.addedIssues, 2);
  assert.equal(loadIssues().find((i) => i.id === iss1.id)?.comments[0].text, 'Preserved investigation comment');

  // Re-importing same export skips duplicates cleanly
  const imp2 = importIssuesFromJson(fullConsolidated);
  assert.equal(imp2.addedIssues, 0);
  assert.equal(imp2.skippedDuplicates, 2);

  // Full FinTrack backup compatibility with issues collection
  const bundleWithIssues = {
    ...loadAllDataFromLocalStorage(),
    issues: loadIssues(),
    diagnosticLogs: loadDiagnosticLogs(),
  };
  const report = validateBackupContent(JSON.stringify(bundleWithIssues), loadAllDataFromLocalStorage());
  assert.equal(report.isCompatible, true);
  assert.equal(report.sanitizedData?.issues?.length, 2);

  saveIssues([]);
  const applyRes = await applyBackupImportAsync(report, loadAllDataFromLocalStorage(), 'replace');
  assert.equal(applyRes.success, true);
  assert.equal(loadIssues().length, 2);
});
