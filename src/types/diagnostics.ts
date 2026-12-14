export type IssueStatus =
  | 'new'
  | 'investigating'
  | 'identified'
  | 'fix_pending'
  | 'resolved'
  | 'ignored';

export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';

export type IssueSource = 'automatic' | 'user_reported';

export type IssueCategory =
  | 'runtime_error'
  | 'promise_rejection'
  | 'transaction_error'
  | 'financial_calculation'
  | 'reconciliation'
  | 'loan_interest'
  | 'recurring_schedule'
  | 'date_timezone'
  | 'backup_import'
  | 'indexeddb_vault'
  | 'migration'
  | 'ui_component'
  | 'storage'
  | 'validation'
  | 'duplicate_detection'
  | 'unexpected_behavior';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';

export interface DiagnosticLogEntry {
  id: string;
  issueId?: string;
  timestamp: string;
  level: LogLevel;
  module: string;
  operation: string;
  errorCategory: string;
  message: string;
  stackTrace?: string;
  appVersion: string;
  recordRefs?: string[];
  correlationId: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface IssueComment {
  id: string;
  text: string;
  createdAt: string;
  author: 'User' | 'System';
}

export interface ResolutionHistoryEntry {
  id: string;
  status: IssueStatus;
  note: string;
  timestamp: string;
}

export interface DiagnosticIssue {
  id: string;
  fingerprint: string;
  title: string;
  description: string;
  status: IssueStatus;
  severity: IssueSeverity;
  category: IssueCategory;
  source: IssueSource;
  detectedAt: string;
  lastOccurredAt: string;
  occurrenceCount: number;
  appVersion: string;
  deviceInfo: string;
  affectedScreen?: string;
  affectedComponent?: string;
  reproductionSteps?: string;
  technicalDetails?: string;
  stackTrace?: string;
  expectedResult?: string;
  observedResult?: string;
  affectedCalculation?: string;
  recordReferences?: string[];
  isUnverifiedDiscrepancy?: boolean;
  resolutionNotes?: string;
  relatedIssueIds: string[];
  relatedLogIds: string[];
  comments: IssueComment[];
  resolutionHistory: ResolutionHistoryEntry[];
  screenshotDataUrl?: string;
}

export interface ManualIssueInput {
  title: string;
  description: string;
  affectedScreen: string;
  category: IssueCategory;
  severity: IssueSeverity;
  reproductionSteps?: string;
  screenshotDataUrl?: string;
  attachRecentDiagnostics?: boolean;
}

export interface GeminiReportOptions {
  maskSensitiveInfo: boolean;
  includeDiagnosticLogs: boolean;
  includeStackTraces: boolean;
  includeRecordReferences: boolean;
  excludeTransactionDescriptions: boolean;
  excludeDocumentContents: boolean;
}

export interface IssueExportBundle {
  exportType: 'selected_issues' | 'unresolved_issues' | 'diagnostic_logs' | 'consolidated_report';
  exportedAt: string;
  appVersion: string;
  issues: DiagnosticIssue[];
  logs: DiagnosticLogEntry[];
  summary: {
    totalIssues: number;
    openIssues: number;
    criticalIssues: number;
    resolvedIssues: number;
    totalLogs: number;
  };
}
