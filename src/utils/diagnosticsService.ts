import {
  DiagnosticIssue,
  DiagnosticLogEntry,
  IssueCategory,
  IssueComment,
  IssueExportBundle,
  IssueSeverity,
  IssueSource,
  IssueStatus,
  LogLevel,
  ManualIssueInput,
} from '../types/diagnostics';
import {
  AppSettings,
  BusinessInvestment,
  DebtRecord,
  DeficitAuditEntry,
  DividendRecord,
  FinancialNote,
  LoanRecord,
  RecurringItem,
  Transaction,
  VaultDocument,
} from '../types/finance';
import { getTodayIST, isValidDateOnly } from './dates';
import {
  calculateCashBalances,
  calculateHistoricalBalances,
  classifyTransaction,
} from './financeEngine';
import {
  isSafeImageDataUrl,
  maskSensitiveText,
  sanitizeMetadata,
  sanitizeStackTrace,
} from './diagnosticsMasking';

export const DIAGNOSTIC_APP_VERSION = '4.0.0';

export const DIAGNOSTIC_KEYS = {
  ISSUES: 'finflow_issues_v1',
  LOGS: 'finflow_diagnostic_logs_v1',
};

const MAX_STORED_ISSUES = 250;
const MAX_STORED_LOGS = 400;

export interface DiagnosticDataSnapshot {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  debts: DebtRecord[];
  businesses: BusinessInvestment[];
  dividends: DividendRecord[];
  notes: FinancialNote[];
  vault: VaultDocument[];
  deficits: DeficitAuditEntry[];
  settings: AppSettings;
}

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  new: 'New',
  investigating: 'Investigating',
  identified: 'Identified',
  fix_pending: 'Fix Pending',
  resolved: 'Resolved',
  ignored: 'Ignored',
};

export const ISSUE_SEVERITY_LABELS: Record<IssueSeverity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const ISSUE_CATEGORY_LABELS: Record<IssueCategory, string> = {
  runtime_error: 'JS Runtime Error',
  promise_rejection: 'Unhandled Promise Rejection',
  transaction_error: 'Transaction Operation',
  financial_calculation: 'Financial Calculation',
  reconciliation: 'Cash Reconciliation',
  loan_interest: 'Loan & Interest',
  recurring_schedule: 'Recurring Salary & Bills',
  date_timezone: 'Date & Timezone (IST)',
  backup_import: 'JSON Backup & Import',
  indexeddb_vault: 'IndexedDB / Vault Access',
  migration: 'Data Migration',
  ui_component: 'UI Component Failure',
  storage: 'Storage Operation',
  validation: 'Data Validation',
  duplicate_detection: 'Duplicate Detection',
  unexpected_behavior: 'Unexpected Behaviour',
};

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeDiagnostics(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Never recurse error handlers inside listener notification
    }
  });
}

function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteStorage<T>(key: string, value: T): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getDeviceAndBrowserInfo(): string {
  if (typeof navigator === 'undefined') {
    return 'Node / Server Test Environment';
  }
  const ua = navigator.userAgent || 'Unknown browser';
  const platform =
    (navigator as any).userAgentData?.platform || navigator.platform || 'Unknown OS';
  const lang = navigator.language || 'en';
  const viewport =
    typeof window !== 'undefined'
      ? `${window.innerWidth}x${window.innerHeight}`
      : 'unknown-viewport';
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true);

  return `${platform} · ${viewport} · ${isStandalone ? 'PWA Standalone' : 'Browser'} · ${lang} · ${ua.slice(0, 140)}`;
}

export function createCorrelationId(): string {
  return `cor-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateIssueId(): string {
  const today = getTodayIST().replace(/-/g, '').slice(0, 6);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `ISS-${today}-${rand}`;
}

export function computeIssueFingerprint(parts: {
  category: IssueCategory;
  module?: string;
  title: string;
  recordReferences?: string[];
}): string {
  const normalizedTitle = parts.title
    .toLowerCase()
    .replace(/\biss-[a-z0-9-]+\b/g, '')
    .replace(/\d{4}-\d{2}-\d{2}/g, 'DATE')
    .replace(/\b[0-9a-f]{6,}\b/g, 'ID')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  const refs = (parts.recordReferences || []).slice(0, 3).sort().join(',');
  return `${parts.category}::${(parts.module || 'app').toLowerCase()}::${normalizedTitle}::${refs}`;
}

export function loadIssues(): DiagnosticIssue[] {
  const items = safeReadStorage<DiagnosticIssue[]>(DIAGNOSTIC_KEYS.ISSUES, []);
  return Array.isArray(items) ? items : [];
}

export function saveIssues(issues: DiagnosticIssue[]): void {
  safeWriteStorage(DIAGNOSTIC_KEYS.ISSUES, issues.slice(0, MAX_STORED_ISSUES));
  notifyListeners();
}

export function loadDiagnosticLogs(): DiagnosticLogEntry[] {
  const items = safeReadStorage<DiagnosticLogEntry[]>(DIAGNOSTIC_KEYS.LOGS, []);
  return Array.isArray(items) ? items : [];
}

export function saveDiagnosticLogs(logs: DiagnosticLogEntry[]): void {
  safeWriteStorage(DIAGNOSTIC_KEYS.LOGS, logs.slice(0, MAX_STORED_LOGS));
  notifyListeners();
}

export interface LogDiagnosticParams {
  module: string;
  operation: string;
  errorCategory: IssueCategory | string;
  message: string;
  stackTrace?: string;
  recordRefs?: string[];
  issueId?: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
}

export function logDiagnostic(level: LogLevel, params: LogDiagnosticParams): DiagnosticLogEntry {
  const entry: DiagnosticLogEntry = {
    id: `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    issueId: params.issueId,
    timestamp: new Date().toISOString(),
    level,
    module: params.module || 'app',
    operation: params.operation || 'unknown',
    errorCategory: params.errorCategory || 'unexpected_behavior',
    message: maskSensitiveText(params.message, { maskPersonalIdentifiers: true }).slice(0, 800),
    stackTrace: sanitizeStackTrace(params.stackTrace),
    appVersion: DIAGNOSTIC_APP_VERSION,
    recordRefs: params.recordRefs ? params.recordRefs.slice(0, 20) : undefined,
    correlationId: params.correlationId || createCorrelationId(),
    metadata: sanitizeMetadata(params.metadata),
  };

  const existing = loadDiagnosticLogs();
  saveDiagnosticLogs([entry, ...existing]);
  return entry;
}

export interface AutoIssueInput {
  title: string;
  description: string;
  category: IssueCategory;
  severity: IssueSeverity;
  module: string;
  operation: string;
  affectedScreen?: string;
  affectedComponent?: string;
  technicalDetails?: string;
  stackTrace?: string;
  reproductionSteps?: string;
  expectedResult?: string;
  observedResult?: string;
  affectedCalculation?: string;
  recordReferences?: string[];
  isUnverifiedDiscrepancy?: boolean;
  fingerprintOverride?: string;
  logLevel?: LogLevel;
}

export function recordAutomaticIssue(input: AutoIssueInput): {
  issue: DiagnosticIssue;
  grouped: boolean;
  log: DiagnosticLogEntry;
} {
  const nowIso = new Date().toISOString();
  const correlationId = createCorrelationId();
  const fingerprint =
    input.fingerprintOverride ||
    computeIssueFingerprint({
      category: input.category,
      module: input.module,
      title: input.title,
      recordReferences: input.recordReferences,
    });

  const maskedTitle = maskSensitiveText(input.title, { maskPersonalIdentifiers: true }).slice(0, 140);
  const maskedDesc = maskSensitiveText(input.description, { maskPersonalIdentifiers: true }).slice(0, 2000);
  const maskedTech = input.technicalDetails
    ? maskSensitiveText(input.technicalDetails, { maskPersonalIdentifiers: true }).slice(0, 2500)
    : undefined;
  const cleanStack = sanitizeStackTrace(input.stackTrace);

  const issues = loadIssues();
  // Group repeated occurrences into an existing active/recent issue with same fingerprint (unless ignored)
  const existingIdx = issues.findIndex(
    (iss) => iss.fingerprint === fingerprint && iss.status !== 'ignored'
  );

  const level: LogLevel =
    input.logLevel ||
    (input.severity === 'critical'
      ? 'CRITICAL'
      : input.severity === 'high'
      ? 'ERROR'
      : 'WARNING');

  if (existingIdx >= 0) {
    const existing = issues[existingIdx];
    const log = logDiagnostic(level, {
      issueId: existing.id,
      module: input.module,
      operation: input.operation,
      errorCategory: input.category,
      message: `${maskedTitle} (Occurrence #${existing.occurrenceCount + 1})`,
      stackTrace: cleanStack,
      recordRefs: input.recordReferences,
      correlationId,
    });

    const reopenedIfResolved = existing.status === 'resolved';
    const nextStatus: IssueStatus = reopenedIfResolved ? 'new' : existing.status;

    const updated: DiagnosticIssue = {
      ...existing,
      status: nextStatus,
      lastOccurredAt: nowIso,
      occurrenceCount: (existing.occurrenceCount || 1) + 1,
      technicalDetails: maskedTech || existing.technicalDetails,
      stackTrace: cleanStack || existing.stackTrace,
      expectedResult: input.expectedResult ?? existing.expectedResult,
      observedResult: input.observedResult ?? existing.observedResult,
      relatedLogIds: [log.id, ...(existing.relatedLogIds || [])].slice(0, 40),
      resolutionHistory: reopenedIfResolved
        ? [
            {
              id: `rh-${Date.now().toString(36)}`,
              status: 'new',
              note: `Automatically reopened after recurring occurrence (#${existing.occurrenceCount + 1}).`,
              timestamp: nowIso,
            },
            ...(existing.resolutionHistory || []),
          ]
        : existing.resolutionHistory,
    };

    const nextIssues = [updated, ...issues.filter((_, i) => i !== existingIdx)];
    saveIssues(nextIssues);
    return { issue: updated, grouped: true, log };
  }

  const issueId = generateIssueId();
  const log = logDiagnostic(level, {
    issueId,
    module: input.module,
    operation: input.operation,
    errorCategory: input.category,
    message: `${maskedTitle}: ${maskedDesc}`,
    stackTrace: cleanStack,
    recordRefs: input.recordReferences,
    correlationId,
  });

  const newIssue: DiagnosticIssue = {
    id: issueId,
    fingerprint,
    title: maskedTitle,
    description: maskedDesc,
    status: 'new',
    severity: input.severity,
    category: input.category,
    source: 'automatic',
    detectedAt: nowIso,
    lastOccurredAt: nowIso,
    occurrenceCount: 1,
    appVersion: DIAGNOSTIC_APP_VERSION,
    deviceInfo: getDeviceAndBrowserInfo(),
    affectedScreen: input.affectedScreen,
    affectedComponent: input.affectedComponent || input.module,
    reproductionSteps: input.reproductionSteps,
    technicalDetails: maskedTech,
    stackTrace: cleanStack,
    expectedResult: input.expectedResult,
    observedResult: input.observedResult,
    affectedCalculation: input.affectedCalculation,
    recordReferences: input.recordReferences,
    isUnverifiedDiscrepancy: input.isUnverifiedDiscrepancy,
    relatedIssueIds: [],
    relatedLogIds: [log.id],
    comments: [],
    resolutionHistory: [
      {
        id: `rh-${Date.now().toString(36)}`,
        status: 'new',
        note: 'Automatically detected by FinTrack Diagnostics.',
        timestamp: nowIso,
      },
    ],
  };

  saveIssues([newIssue, ...issues]);
  return { issue: newIssue, grouped: false, log };
}

export function createManualIssue(input: ManualIssueInput): {
  issue: DiagnosticIssue;
  grouped: boolean;
} {
  const nowIso = new Date().toISOString();
  const recentLogs = input.attachRecentDiagnostics !== false ? loadDiagnosticLogs().slice(0, 6) : [];
  const attachedTechnicalDetails =
    recentLogs.length > 0
      ? recentLogs
          .map(
            (l) =>
              `[${l.level}] ${l.timestamp} (${l.module}.${l.operation}): ${l.message}`
          )
          .join('\n')
      : undefined;

  const safeScreenshot = isSafeImageDataUrl(input.screenshotDataUrl)
    ? input.screenshotDataUrl
    : undefined;

  const maskedTitle = maskSensitiveText(input.title.trim(), { maskPersonalIdentifiers: true }).slice(0, 140);
  const maskedDescription = maskSensitiveText(input.description.trim(), {
    maskPersonalIdentifiers: true,
  }).slice(0, 3000);
  const maskedSteps = input.reproductionSteps?.trim()
    ? maskSensitiveText(input.reproductionSteps.trim(), { maskPersonalIdentifiers: true }).slice(0, 2000)
    : undefined;

  const fingerprint = computeIssueFingerprint({
    category: input.category,
    module: input.affectedScreen || 'user_report',
    title: maskedTitle,
  });

  const issues = loadIssues();
  const existingIdx = issues.findIndex(
    (iss) =>
      iss.fingerprint === fingerprint &&
      iss.status !== 'resolved' &&
      iss.status !== 'ignored'
  );

  if (existingIdx >= 0) {
    const existing = issues[existingIdx];
    const log = logDiagnostic('INFO', {
      issueId: existing.id,
      module: 'manual_report',
      operation: 'user_submit',
      errorCategory: input.category,
      message: `User submitted matching report for ${existing.id}`,
    });
    const comment: IssueComment = {
      id: `cmt-${Date.now().toString(36)}`,
      text: maskedDescription || 'Additional user report attached.',
      createdAt: nowIso,
      author: 'User',
    };
    const updated: DiagnosticIssue = {
      ...existing,
      lastOccurredAt: nowIso,
      occurrenceCount: (existing.occurrenceCount || 1) + 1,
      screenshotDataUrl: safeScreenshot || existing.screenshotDataUrl,
      reproductionSteps: maskedSteps || existing.reproductionSteps,
      comments: [comment, ...(existing.comments || [])],
      relatedLogIds: [log.id, ...(existing.relatedLogIds || [])].slice(0, 40),
    };
    saveIssues([updated, ...issues.filter((_, i) => i !== existingIdx)]);
    return { issue: updated, grouped: true };
  }

  const issueId = generateIssueId();
  const log = logDiagnostic('INFO', {
    issueId,
    module: 'manual_report',
    operation: 'user_submit',
    errorCategory: input.category,
    message: `User reported issue on screen "${input.affectedScreen}": ${maskedTitle}`,
  });

  const newIssue: DiagnosticIssue = {
    id: issueId,
    fingerprint,
    title: maskedTitle,
    description: maskedDescription,
    status: 'new',
    severity: input.severity,
    category: input.category,
    source: 'user_reported',
    detectedAt: nowIso,
    lastOccurredAt: nowIso,
    occurrenceCount: 1,
    appVersion: DIAGNOSTIC_APP_VERSION,
    deviceInfo: getDeviceAndBrowserInfo(),
    affectedScreen: input.affectedScreen,
    affectedComponent: input.affectedScreen,
    reproductionSteps: maskedSteps,
    technicalDetails: attachedTechnicalDetails,
    stackTrace: recentLogs.find((l) => l.stackTrace)?.stackTrace,
    relatedIssueIds: [],
    relatedLogIds: [log.id, ...recentLogs.map((l) => l.id)].slice(0, 30),
    comments: [],
    resolutionHistory: [
      {
        id: `rh-${Date.now().toString(36)}`,
        status: 'new',
        note: 'Submitted manually by user.',
        timestamp: nowIso,
      },
    ],
    screenshotDataUrl: safeScreenshot,
  };

  saveIssues([newIssue, ...issues]);
  return { issue: newIssue, grouped: false };
}

export function updateIssueStatus(
  issueId: string,
  status: IssueStatus,
  note?: string
): DiagnosticIssue | null {
  const issues = loadIssues();
  const target = issues.find((i) => i.id === issueId);
  if (!target) return null;

  const nowIso = new Date().toISOString();
  const cleanNote = note
    ? maskSensitiveText(note, { maskPersonalIdentifiers: true })
    : `Status changed to ${ISSUE_STATUS_LABELS[status]}.`;

  const historyEntry = {
    id: `rh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    status,
    note: cleanNote,
    timestamp: nowIso,
  };

  const updated: DiagnosticIssue = {
    ...target,
    status,
    resolutionNotes: status === 'resolved' ? cleanNote : target.resolutionNotes,
    resolutionHistory: [historyEntry, ...(target.resolutionHistory || [])],
  };

  saveIssues(issues.map((i) => (i.id === issueId ? updated : i)));
  logDiagnostic('INFO', {
    issueId,
    module: 'issue_centre',
    operation: 'status_change',
    errorCategory: target.category,
    message: `Issue ${issueId} moved to ${status}: ${cleanNote}`,
  });
  return updated;
}

export function editIssueDetails(
  issueId: string,
  patch: Partial<
    Pick<
      DiagnosticIssue,
      'title' | 'description' | 'severity' | 'category' | 'reproductionSteps' | 'resolutionNotes'
    >
  >
): DiagnosticIssue | null {
  const issues = loadIssues();
  const target = issues.find((i) => i.id === issueId);
  if (!target) return null;

  const updated: DiagnosticIssue = {
    ...target,
    ...(patch.title !== undefined
      ? { title: maskSensitiveText(patch.title, { maskPersonalIdentifiers: true }).slice(0, 140) }
      : {}),
    ...(patch.description !== undefined
      ? {
          description: maskSensitiveText(patch.description, {
            maskPersonalIdentifiers: true,
          }).slice(0, 3000),
        }
      : {}),
    ...(patch.severity !== undefined ? { severity: patch.severity } : {}),
    ...(patch.category !== undefined ? { category: patch.category } : {}),
    ...(patch.reproductionSteps !== undefined
      ? {
          reproductionSteps: maskSensitiveText(patch.reproductionSteps, {
            maskPersonalIdentifiers: true,
          }),
        }
      : {}),
    ...(patch.resolutionNotes !== undefined
      ? {
          resolutionNotes: maskSensitiveText(patch.resolutionNotes, {
            maskPersonalIdentifiers: true,
          }),
        }
      : {}),
  };

  saveIssues(issues.map((i) => (i.id === issueId ? updated : i)));
  return updated;
}

export function addIssueComment(issueId: string, text: string): DiagnosticIssue | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const issues = loadIssues();
  const target = issues.find((i) => i.id === issueId);
  if (!target) return null;

  const comment: IssueComment = {
    id: `cmt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    text: maskSensitiveText(trimmed, { maskPersonalIdentifiers: true }).slice(0, 2000),
    createdAt: new Date().toISOString(),
    author: 'User',
  };

  const updated: DiagnosticIssue = {
    ...target,
    comments: [comment, ...(target.comments || [])],
  };
  saveIssues(issues.map((i) => (i.id === issueId ? updated : i)));
  return updated;
}

export function linkRelatedIssues(issueId: string, relatedId: string): boolean {
  if (!issueId || !relatedId || issueId === relatedId) return false;
  const issues = loadIssues();
  const a = issues.find((i) => i.id === issueId);
  const b = issues.find((i) => i.id === relatedId);
  if (!a || !b) return false;

  const next = issues.map((item) => {
    if (item.id === issueId) {
      const set = new Set([...(item.relatedIssueIds || []), relatedId]);
      return { ...item, relatedIssueIds: Array.from(set) };
    }
    if (item.id === relatedId) {
      const set = new Set([...(item.relatedIssueIds || []), issueId]);
      return { ...item, relatedIssueIds: Array.from(set) };
    }
    return item;
  });
  saveIssues(next);
  return true;
}

export function unlinkRelatedIssues(issueId: string, relatedId: string): void {
  const issues = loadIssues();
  const next = issues.map((item) => {
    if (item.id === issueId) {
      return {
        ...item,
        relatedIssueIds: (item.relatedIssueIds || []).filter((id) => id !== relatedId),
      };
    }
    if (item.id === relatedId) {
      return {
        ...item,
        relatedIssueIds: (item.relatedIssueIds || []).filter((id) => id !== issueId),
      };
    }
    return item;
  });
  saveIssues(next);
}

export function deleteIssue(issueId: string): void {
  const issues = loadIssues();
  saveIssues(
    issues
      .filter((i) => i.id !== issueId)
      .map((i) => ({
        ...i,
        relatedIssueIds: (i.relatedIssueIds || []).filter((id) => id !== issueId),
      }))
  );
}

export function clearDiagnosticLogs(options: { preserveIssues?: boolean } = { preserveIssues: true }): void {
  saveDiagnosticLogs([]);
  if (options.preserveIssues === false) {
    saveIssues([]);
  }
}

export interface IssueFilterCriteria {
  search?: string;
  status?: 'all' | 'open' | IssueStatus;
  severity?: 'all' | IssueSeverity;
  source?: 'all' | IssueSource;
  category?: 'all' | IssueCategory;
}

export function isIssueOpen(issue: DiagnosticIssue): boolean {
  return issue.status !== 'resolved' && issue.status !== 'ignored';
}

export function filterIssues(
  issues: DiagnosticIssue[],
  criteria: IssueFilterCriteria
): DiagnosticIssue[] {
  const q = (criteria.search || '').trim().toLowerCase();
  return issues.filter((issue) => {
    if (criteria.status === 'open' && !isIssueOpen(issue)) return false;
    if (
      criteria.status &&
      criteria.status !== 'all' &&
      criteria.status !== 'open' &&
      issue.status !== criteria.status
    ) {
      return false;
    }
    if (criteria.severity && criteria.severity !== 'all' && issue.severity !== criteria.severity) {
      return false;
    }
    if (criteria.source && criteria.source !== 'all' && issue.source !== criteria.source) {
      return false;
    }
    if (criteria.category && criteria.category !== 'all' && issue.category !== criteria.category) {
      return false;
    }
    if (q) {
      const hay = [
        issue.id,
        issue.title,
        issue.description,
        issue.affectedScreen || '',
        issue.affectedComponent || '',
        issue.category,
        issue.technicalDetails || '',
        ...(issue.recordReferences || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computeIssueMetrics(issues: DiagnosticIssue[]) {
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  let openCount = 0;
  let criticalCount = 0;
  let resolvedCount = 0;
  let recentCount = 0;
  let userReportedCount = 0;
  let automaticCount = 0;

  for (const iss of issues) {
    const open = isIssueOpen(iss);
    if (open) openCount += 1;
    if (open && iss.severity === 'critical') criticalCount += 1;
    if (iss.status === 'resolved') resolvedCount += 1;
    if (iss.source === 'user_reported') userReportedCount += 1;
    else automaticCount += 1;
    const t = Date.parse(iss.lastOccurredAt || iss.detectedAt);
    if (Number.isFinite(t) && now - t <= sevenDaysMs) {
      recentCount += 1;
    }
  }

  return {
    total: issues.length,
    open: openCount,
    critical: criticalCount,
    resolved: resolvedCount,
    recent: recentCount,
    userReported: userReportedCount,
    automatic: automaticCount,
  };
}

/**
 * Non-destructive read-only diagnostics audit across financial data, schedules, dates, and Vault.
 * NEVER mutates or deletes any financial record.
 * Never silently marks unverified discrepancies as confirmed defects.
 */
export function runAutomatedDiagnosticsScan(bundle: DiagnosticDataSnapshot): {
  detectedCount: number;
  groupedCount: number;
  checkedAt: string;
} {
  let detectedCount = 0;
  let groupedCount = 0;
  const checkedAt = new Date().toISOString();

  const recordFinding = (input: AutoIssueInput) => {
    const res = recordAutomaticIssue(input);
    if (res.grouped) groupedCount += 1;
    else detectedCount += 1;
  };

  // 1. Validate transactions (amount, dates, classification)
  const seenDuplicates = new Map<string, Transaction[]>();
  for (const tx of bundle.transactions) {
    const cls = classifyTransaction(tx);
    if (!cls.isValid) {
      recordFinding({
        title: `Invalid transaction calculation reference (${tx.id})`,
        description:
          cls.validationError ||
          'Transaction has non-finite or invalid amount that could distort cashflow totals.',
        category: 'financial_calculation',
        severity: 'high',
        module: 'financeEngine',
        operation: 'classifyTransaction',
        affectedScreen: 'transactions',
        expectedResult: 'Finite non-negative numeric transaction amount',
        observedResult: `amount=${String(tx.amount)}`,
        affectedCalculation: 'Cashflow & Ledger Totals',
        recordReferences: [`tx:${tx.id}`],
        isUnverifiedDiscrepancy: true,
      });
    }

    if (!tx.date || !isValidDateOnly(tx.date)) {
      recordFinding({
        title: `Date format inconsistency on transaction ${tx.id}`,
        description: 'Transaction date is not stored as a normalized IST YYYY-MM-DD calendar date.',
        category: 'date_timezone',
        severity: 'medium',
        module: 'dates',
        operation: 'isValidDateOnly',
        affectedScreen: 'transactions',
        expectedResult: 'Normalized IST YYYY-MM-DD date string',
        observedResult: `date="${String(tx.date || '')}"`,
        affectedCalculation: 'Monthly & Daily Ledger Grouping',
        recordReferences: [`tx:${tx.id}`],
        isUnverifiedDiscrepancy: true,
      });
    }

    // Duplicate transaction heuristic (same date + type + category + amount + normalized title)
    const dupKey = `${tx.date}|${tx.type}|${tx.category}|${tx.amount}|${(tx.title || '').trim().toLowerCase()}`;
    const bucket = seenDuplicates.get(dupKey) || [];
    bucket.push(tx);
    seenDuplicates.set(dupKey, bucket);
  }

  for (const [dupKey, matches] of seenDuplicates.entries()) {
    if (matches.length > 1) {
      const refs = matches.map((m) => `tx:${m.id}`);
      recordFinding({
        title: `Potential duplicate transactions detected (${matches.length} entries)`,
        description: `Multiple transactions share identical date (${matches[0].date}), type (${matches[0].type}), category (${matches[0].category}), and amount (${matches[0].amount}). This is flagged for review without modifying any ledger entry.`,
        category: 'duplicate_detection',
        severity: 'medium',
        module: 'diagnosticsAudit',
        operation: 'duplicateTransactionCheck',
        affectedScreen: 'transactions',
        expectedResult: '1 unique transaction per distinct financial event',
        observedResult: `${matches.length} matching records found`,
        affectedCalculation: 'Available Cash Balance & Monthly Totals',
        recordReferences: refs,
        isUnverifiedDiscrepancy: true,
        fingerprintOverride: `duplicate_detection::${dupKey.slice(0, 60)}`,
      });
    }
  }

  // 2. Cash balance reconciliation check across latest month closing vs live available cash
  try {
    const today = getTodayIST();
    const [yr, mo] = today.split('-').map(Number);
    const liveCash = calculateCashBalances(
      bundle.transactions,
      bundle.settings.openingBalance || 0,
      undefined,
      bundle.settings.openingBalances
    );
    const hist = calculateHistoricalBalances(
      bundle.transactions,
      bundle.settings.openingBalance || 0,
      yr,
      mo,
      bundle.settings.openingBalances
    );

    const hasFutureDatedTx = bundle.transactions.some((t) => t.date > `${yr}-${String(mo).padStart(2, '0')}-31`);
    if (!hasFutureDatedTx && Math.abs(liveCash.availableCash - hist.closingBalance) > 0.05) {
      recordFinding({
        title: 'Cash balance reconciliation discrepancy detected',
        description:
          'Live available cash differs from current-month historical closing balance without future-dated entries. Flagged for verification.',
        category: 'reconciliation',
        severity: 'critical',
        module: 'financeEngine',
        operation: 'calculateHistoricalBalances',
        affectedScreen: 'reports',
        expectedResult: `Historical closing balance = ${liveCash.availableCash}`,
        observedResult: `Historical closing balance = ${hist.closingBalance}`,
        affectedCalculation: 'Available Cash vs Monthly Closing Balance',
        recordReferences: [`month:${yr}-${String(mo).padStart(2, '0')}`],
        isUnverifiedDiscrepancy: true,
      });
    }
  } catch (err: any) {
    recordFinding({
      title: 'Cash balance reconciliation calculation threw an exception',
      description: err?.message || 'Unexpected error during cash reconciliation check.',
      category: 'reconciliation',
      severity: 'critical',
      module: 'financeEngine',
      operation: 'reconcileCash',
      stackTrace: err?.stack,
      affectedScreen: 'reports',
    });
  }

  // 3. Loan principal & interest consistency checks
  for (const loan of bundle.loans) {
    if (!Number.isFinite(loan.principalAmount) || !Number.isFinite(loan.remainingPrincipal) || loan.remainingPrincipal < 0) {
      recordFinding({
        title: `Invalid principal values on loan (${loan.id})`,
        description: 'Loan principal or remaining principal is negative or non-finite.',
        category: 'loan_interest',
        severity: 'high',
        module: 'lendingEngine',
        operation: 'validateLoanPrincipal',
        affectedScreen: 'lending',
        expectedResult: '0 <= remainingPrincipal <= principalAmount',
        observedResult: `principal=${loan.principalAmount}, remaining=${loan.remainingPrincipal}`,
        affectedCalculation: 'Remaining Loan Principal',
        recordReferences: [`loan:${loan.id}`],
        isUnverifiedDiscrepancy: true,
      });
    } else if (loan.remainingPrincipal > loan.principalAmount + 0.01) {
      recordFinding({
        title: `Remaining loan principal exceeds original principal (${loan.id})`,
        description: 'Loan remaining principal is higher than the recorded original principal.',
        category: 'loan_interest',
        severity: 'high',
        module: 'lendingEngine',
        operation: 'reconcileLoanPrincipal',
        affectedScreen: 'lending',
        expectedResult: `remainingPrincipal <= ${loan.principalAmount}`,
        observedResult: `remainingPrincipal = ${loan.remainingPrincipal}`,
        affectedCalculation: 'Loan Principal Balance',
        recordReferences: [`loan:${loan.id}`],
        isUnverifiedDiscrepancy: true,
      });
    }
  }

  // 4. Debt consistency checks
  for (const debt of bundle.debts) {
    if (debt.remainingPrincipal < 0 || debt.remainingPrincipal > debt.borrowedAmount + 0.01) {
      recordFinding({
        title: `Debt principal reconciliation mismatch (${debt.id})`,
        description: 'Borrowed liability remaining principal is negative or exceeds borrowed principal.',
        category: 'financial_calculation',
        severity: 'high',
        module: 'debtEngine',
        operation: 'reconcileDebtPrincipal',
        affectedScreen: 'debts',
        expectedResult: `0 <= remainingPrincipal <= ${debt.borrowedAmount}`,
        observedResult: `remainingPrincipal = ${debt.remainingPrincipal}`,
        affectedCalculation: 'Borrowed Liability Balance',
        recordReferences: [`debt:${debt.id}`],
        isUnverifiedDiscrepancy: true,
      });
    }
  }

  // 5. Recurring salary & bills checks (duplicate occurrence keys / invalid due days)
  const seenPeriodPayments = new Map<string, string[]>();
  for (const tx of bundle.transactions) {
    if (tx.recurringId && tx.recurringPeriodKey) {
      const k = `${tx.recurringId}::${tx.recurringPeriodKey}`;
      const list = seenPeriodPayments.get(k) || [];
      list.push(`tx:${tx.id}`);
      seenPeriodPayments.set(k, list);
    }
  }
  for (const [k, refs] of seenPeriodPayments.entries()) {
    if (refs.length > 1) {
      const [recId, periodKey] = k.split('::');
      const rec = bundle.recurring.find((r) => r.id === recId);
      const isSalary = rec?.category === 'salary';
      recordFinding({
        title: `Duplicate ${isSalary ? 'salary' : 'recurring bill'} entries for period ${periodKey}`,
        description: `Found ${refs.length} transactions linked to recurring schedule ${recId} for the same period ${periodKey}. Flagged for review without modifying records.`,
        category: 'recurring_schedule',
        severity: 'high',
        module: 'recurringEngine',
        operation: 'duplicatePeriodCheck',
        affectedScreen: 'bills',
        expectedResult: `At most 1 settlement batch unless partial payments were intended`,
        observedResult: `${refs.length} transactions referencing ${k}`,
        affectedCalculation: isSalary ? 'Monthly Earned Salary Report' : 'Recurring Bill Tracker',
        recordReferences: [`rec:${recId}`, ...refs],
        isUnverifiedDiscrepancy: true,
      });
    }
  }

  // 6. Document Vault health check
  const emptyVaultDocs = bundle.vault.filter((d) => !d.fileData || d.fileData.length < 10);
  if (emptyVaultDocs.length > 0) {
    recordFinding({
      title: `Document Vault metadata missing embedded binary (${emptyVaultDocs.length} files)`,
      description:
        'One or more Document Vault entries do not currently contain embedded fileData in local storage/IndexedDB.',
      category: 'indexeddb_vault',
      severity: 'medium',
      module: 'vaultDb',
      operation: 'auditVaultFiles',
      affectedScreen: 'vault',
      expectedResult: 'Non-empty base64 fileData stored in IndexedDB',
      observedResult: `${emptyVaultDocs.length} document(s) have empty fileData`,
      recordReferences: emptyVaultDocs.map((d) => `vault:${d.id}`),
      isUnverifiedDiscrepancy: true,
    });
  }

  logDiagnostic('INFO', {
    module: 'diagnosticsAudit',
    operation: 'runAutomatedDiagnosticsScan',
    errorCategory: 'reconciliation',
    message: `Automated diagnostics audit finished: ${detectedCount} new issue(s), ${groupedCount} grouped occurrence(s).`,
  });

  return { detectedCount, groupedCount, checkedAt };
}

/**
 * Install global JS runtime & unhandled promise rejection capture listeners.
 * Idempotent across HMR / re-renders and safe in SSR/Node tests.
 */
let listenersInstalled = false;

export function installGlobalDiagnosticListeners(): void {
  if (typeof window === 'undefined' || listenersInstalled) return;
  listenersInstalled = true;

  window.addEventListener('error', (event: ErrorEvent) => {
    try {
      // Ignore benign ResizeObserver loop notifications or extension/HMR websocket noise
      const msg = event.message || event.error?.message || 'Unhandled runtime error';
      if (/ResizeObserver loop|WebSocket/i.test(msg)) return;

      recordAutomaticIssue({
        title: `Runtime Error: ${msg.slice(0, 90)}`,
        description: msg,
        category: 'runtime_error',
        severity: 'critical',
        module: 'window.onerror',
        operation: 'runtimeExecution',
        technicalDetails: `${event.filename || 'unknown'}:${event.lineno || 0}:${event.colno || 0}`,
        stackTrace: event.error?.stack,
        affectedComponent: event.filename ? event.filename.split('/').pop() : 'AppRuntime',
      });
    } catch {
      // Never throw inside global error listener
    }
  });

  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    try {
      const reason = event.reason;
      const msg =
        reason instanceof Error
          ? reason.message
          : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';

      if (/WebSocket/i.test(msg)) return;

      recordAutomaticIssue({
        title: `Unhandled Promise Rejection: ${msg.slice(0, 80)}`,
        description: msg,
        category: 'promise_rejection',
        severity: 'high',
        module: 'window.unhandledrejection',
        operation: 'asyncOperation',
        stackTrace: reason instanceof Error ? reason.stack : undefined,
        technicalDetails: typeof reason === 'object' ? JSON.stringify(reason).slice(0, 500) : String(reason),
      });
    } catch {
      // Never throw inside global promise rejection listener
    }
  });
}

// ============================================================================
// Export & Duplicate-Safe Import (Section 33.9)
// ============================================================================

export function buildIssueExportBundle(
  exportType: IssueExportBundle['exportType'],
  selectedIds?: string[]
): IssueExportBundle {
  const allIssues = loadIssues();
  const allLogs = loadDiagnosticLogs();

  let issues: DiagnosticIssue[] = [];
  let logs: DiagnosticLogEntry[] = [];

  if (exportType === 'selected_issues') {
    const idSet = new Set(selectedIds || []);
    issues = allIssues.filter((i) => idSet.has(i.id));
    const logIds = new Set(issues.flatMap((i) => i.relatedLogIds || []));
    logs = allLogs.filter((l) => (l.issueId && idSet.has(l.issueId)) || logIds.has(l.id));
  } else if (exportType === 'unresolved_issues') {
    issues = allIssues.filter(isIssueOpen);
    const idSet = new Set(issues.map((i) => i.id));
    const logIds = new Set(issues.flatMap((i) => i.relatedLogIds || []));
    logs = allLogs.filter((l) => (l.issueId && idSet.has(l.issueId)) || logIds.has(l.id));
  } else if (exportType === 'diagnostic_logs') {
    issues = [];
    logs = allLogs;
  } else {
    issues = allIssues;
    logs = allLogs;
  }

  const metrics = computeIssueMetrics(allIssues);
  return {
    exportType,
    exportedAt: new Date().toISOString(),
    appVersion: DIAGNOSTIC_APP_VERSION,
    issues,
    logs,
    summary: {
      totalIssues: metrics.total,
      openIssues: metrics.open,
      criticalIssues: metrics.critical,
      resolvedIssues: metrics.resolved,
      totalLogs: logs.length,
    },
  };
}

export function downloadIssueExportJson(
  exportType: IssueExportBundle['exportType'],
  selectedIds?: string[]
): IssueExportBundle {
  const bundle = buildIssueExportBundle(exportType, selectedIds);
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fintrack_${exportType}_${getTodayIST()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return bundle;
}

export function importIssuesFromJson(jsonContent: string): {
  success: boolean;
  addedIssues: number;
  skippedDuplicates: number;
  addedLogs: number;
  error?: string;
} {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonContent);
  } catch (err: any) {
    return {
      success: false,
      addedIssues: 0,
      skippedDuplicates: 0,
      addedLogs: 0,
      error: `Invalid JSON syntax: ${err?.message || 'Parse error'}`,
    };
  }

  const rawIssues = Array.isArray(parsed?.issues)
    ? parsed.issues
    : Array.isArray(parsed)
    ? parsed
    : null;
  const rawLogs = Array.isArray(parsed?.logs)
    ? parsed.logs
    : Array.isArray(parsed?.diagnosticLogs)
    ? parsed.diagnosticLogs
    : [];

  if (!rawIssues && rawLogs.length === 0) {
    return {
      success: false,
      addedIssues: 0,
      skippedDuplicates: 0,
      addedLogs: 0,
      error: 'No recognizable "issues" or "logs" collection found in JSON.',
    };
  }

  const existingIssues = loadIssues();
  const existingIssueIds = new Set(existingIssues.map((i) => i.id));
  const newlyAddedIssues: DiagnosticIssue[] = [];
  let skippedDuplicates = 0;

  if (Array.isArray(rawIssues)) {
    for (const item of rawIssues) {
      if (!item || typeof item !== 'object' || !item.id || !item.title) continue;
      if (existingIssueIds.has(item.id)) {
        skippedDuplicates += 1;
        continue;
      }
      existingIssueIds.add(item.id);
      const normalized: DiagnosticIssue = {
        ...item,
        id: String(item.id),
        fingerprint:
          item.fingerprint ||
          computeIssueFingerprint({
            category: item.category || 'unexpected_behavior',
            module: item.affectedComponent || 'imported',
            title: String(item.title),
          }),
        title: maskSensitiveText(String(item.title), { maskPersonalIdentifiers: true }),
        description: maskSensitiveText(String(item.description || ''), {
          maskPersonalIdentifiers: true,
        }),
        status: item.status || 'new',
        severity: item.severity || 'medium',
        category: item.category || 'unexpected_behavior',
        source: item.source === 'user_reported' ? 'user_reported' : 'automatic',
        detectedAt: item.detectedAt || new Date().toISOString(),
        lastOccurredAt: item.lastOccurredAt || item.detectedAt || new Date().toISOString(),
        occurrenceCount: Number.isFinite(Number(item.occurrenceCount))
          ? Math.max(1, Number(item.occurrenceCount))
          : 1,
        appVersion: String(item.appVersion || DIAGNOSTIC_APP_VERSION),
        deviceInfo: String(item.deviceInfo || 'Imported record'),
        relatedIssueIds: Array.isArray(item.relatedIssueIds) ? item.relatedIssueIds : [],
        relatedLogIds: Array.isArray(item.relatedLogIds) ? item.relatedLogIds : [],
        comments: Array.isArray(item.comments) ? item.comments : [],
        resolutionHistory: Array.isArray(item.resolutionHistory) ? item.resolutionHistory : [],
        screenshotDataUrl: isSafeImageDataUrl(item.screenshotDataUrl)
          ? item.screenshotDataUrl
          : undefined,
      };
      newlyAddedIssues.push(normalized);
    }
  }

  const existingLogs = loadDiagnosticLogs();
  const existingLogIds = new Set(existingLogs.map((l) => l.id));
  const newlyAddedLogs: DiagnosticLogEntry[] = [];
  for (const log of rawLogs) {
    if (!log || typeof log !== 'object' || !log.id || !log.message) continue;
    if (existingLogIds.has(log.id)) continue;
    existingLogIds.add(log.id);
    newlyAddedLogs.push({
      ...log,
      message: maskSensitiveText(String(log.message), { maskPersonalIdentifiers: true }),
      stackTrace: sanitizeStackTrace(log.stackTrace),
    });
  }

  if (newlyAddedIssues.length > 0) {
    saveIssues([...newlyAddedIssues, ...existingIssues]);
  }
  if (newlyAddedLogs.length > 0) {
    saveDiagnosticLogs([...newlyAddedLogs, ...existingLogs]);
  }

  return {
    success: true,
    addedIssues: newlyAddedIssues.length,
    skippedDuplicates,
    addedLogs: newlyAddedLogs.length,
  };
}
