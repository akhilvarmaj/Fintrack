import {
  DiagnosticIssue,
  DiagnosticLogEntry,
  GeminiReportOptions,
} from '../types/diagnostics';
import { maskSensitiveText, sanitizeStackTrace } from './diagnosticsMasking';
import {
  DIAGNOSTIC_APP_VERSION,
  ISSUE_CATEGORY_LABELS,
  ISSUE_SEVERITY_LABELS,
  ISSUE_STATUS_LABELS,
  getDeviceAndBrowserInfo,
} from './diagnosticsService';

export const OFFICIAL_GEMINI_APP_URL = 'https://gemini.google.com/app';

export const DEFAULT_GEMINI_REPORT_OPTIONS: GeminiReportOptions = {
  maskSensitiveInfo: true,
  includeDiagnosticLogs: true,
  includeStackTraces: true,
  includeRecordReferences: true,
  excludeTransactionDescriptions: true,
  excludeDocumentContents: true,
};

/**
 * Modular provider interface so direct Gemini API integration can be added later
 * without exposing API keys in frontend code or changing UI contracts.
 */
export interface GeminiDiagnosticProvider {
  id: string;
  label: string;
  supportsAutomaticSubmit: boolean;
  preparePrompt: (
    issues: DiagnosticIssue[],
    logs: DiagnosticLogEntry[],
    options: GeminiReportOptions
  ) => string;
}

export function buildGeminiDiagnosticPrompt(
  selectedIssues: DiagnosticIssue[],
  allLogs: DiagnosticLogEntry[],
  options: GeminiReportOptions = DEFAULT_GEMINI_REPORT_OPTIONS
): string {
  const maskText = (value: string | undefined): string => {
    if (!value) return '';
    return options.maskSensitiveInfo
      ? maskSensitiveText(value, { maskPersonalIdentifiers: true })
      : maskSensitiveText(value, { maskPersonalIdentifiers: false }); // Always redact credentials/tokens/PINs
  };

  const issueSections = selectedIssues.map((issue, index) => {
    const relatedLogIdSet = new Set(issue.relatedLogIds || []);
    const matchingLogs = options.includeDiagnosticLogs
      ? allLogs
          .filter((l) => l.issueId === issue.id || relatedLogIdSet.has(l.id))
          .slice(0, 10)
      : [];

    const lines: string[] = [
      `### Issue ${index + 1}: [${issue.id}] ${maskText(issue.title)}`,
      `- Status: ${ISSUE_STATUS_LABELS[issue.status]}`,
      `- Severity: ${ISSUE_SEVERITY_LABELS[issue.severity].toUpperCase()}`,
      `- Category: ${ISSUE_CATEGORY_LABELS[issue.category] || issue.category}`,
      `- Detection Source: ${issue.source === 'automatic' ? 'Automatic Diagnostics' : 'User Reported'}`,
      `- First Detected: ${issue.detectedAt}`,
      `- Last Occurred: ${issue.lastOccurredAt} (Occurrences: ${issue.occurrenceCount || 1})`,
      `- Affected Screen / Component: ${issue.affectedScreen || 'N/A'} / ${issue.affectedComponent || 'N/A'}`,
      `- App Version: ${issue.appVersion} | Device: ${maskText(issue.deviceInfo)}`,
    ];

    if (issue.isUnverifiedDiscrepancy) {
      lines.push(
        `- Verification Notice: Flagged as an UNVERIFIED discrepancy for investigation (not yet confirmed defect).`
      );
    }

    lines.push(`- Description: ${maskText(issue.description)}`);

    if (issue.expectedResult || issue.observedResult) {
      lines.push(`- Expected Result: ${maskText(issue.expectedResult || 'N/A')}`);
      lines.push(`- Observed Result: ${maskText(issue.observedResult || 'N/A')}`);
    }
    if (issue.affectedCalculation) {
      lines.push(`- Affected Calculation: ${maskText(issue.affectedCalculation)}`);
    }
    if (options.includeRecordReferences && issue.recordReferences && issue.recordReferences.length > 0) {
      lines.push(`- Record References (IDs only): ${issue.recordReferences.join(', ')}`);
    }
    if (issue.reproductionSteps) {
      lines.push(`- Reproduction Steps: ${maskText(issue.reproductionSteps)}`);
    }
    if (issue.technicalDetails && !options.excludeTransactionDescriptions) {
      lines.push(`- Technical Details:\n${maskText(issue.technicalDetails)}`);
    } else if (issue.technicalDetails) {
      lines.push(
        `- Technical Details (sanitized):\n${maskSensitiveText(issue.technicalDetails, {
          maskPersonalIdentifiers: true,
        })}`
      );
    }
    if (options.includeStackTraces && issue.stackTrace) {
      lines.push(`- Stack Trace:\n\`\`\`\n${sanitizeStackTrace(issue.stackTrace)}\n\`\`\``);
    }
    if (issue.screenshotDataUrl) {
      lines.push(
        `- Screenshot Attachment: Present locally in FinTrack (binary image data omitted for privacy).`
      );
    }
    if (issue.comments && issue.comments.length > 0) {
      const notesSummary = issue.comments
        .slice(0, 5)
        .map((c) => `  * [${c.createdAt}] (${c.author}): ${maskText(c.text)}`)
        .join('\n');
      lines.push(`- Investigation Comments:\n${notesSummary}`);
    }
    if (matchingLogs.length > 0) {
      const logLines = matchingLogs
        .map(
          (l) =>
            `  * [${l.level}] ${l.timestamp} | ${l.module}.${l.operation} | corr=${l.correlationId} | ${maskText(l.message)}`
        )
        .join('\n');
      lines.push(`- Related Diagnostic Logs:\n${logLines}`);
    }

    return lines.join('\n');
  });

  const orphanLogs = options.includeDiagnosticLogs
    ? allLogs
        .filter((l) => !selectedIssues.some((iss) => iss.id === l.issueId))
        .slice(0, 10)
    : [];

  const privacySummary = [
    `FinTrack Version: ${DIAGNOSTIC_APP_VERSION}`,
    `Report Generated: ${new Date().toISOString()}`,
    `Environment: ${maskText(getDeviceAndBrowserInfo())}`,
    `Privacy Guardrails: Credentials/PINs stripped=${true}, Personal Identifiers Masked=${options.maskSensitiveInfo}, Full Transaction Histories Excluded=${options.excludeTransactionDescriptions}, Document Contents Excluded=${options.excludeDocumentContents}`,
  ].join('\n');

  const diagnosticBody = [
    '## Application & Privacy Context',
    privacySummary,
    '',
    `## Collected Issues (${selectedIssues.length})`,
    issueSections.length > 0
      ? issueSections.join('\n\n')
      : '(No specific issues selected — general diagnostic log review requested.)',
    orphanLogs.length > 0
      ? `\n## Recent Additional Diagnostic Logs (${orphanLogs.length})\n` +
        orphanLogs
          .map(
            (l) =>
              `- [${l.level}] ${l.timestamp} | ${l.module}.${l.operation} | ${maskText(l.message)}`
          )
          .join('\n')
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    'You are acting as a senior full-stack engineer, financial software engineer and debugging specialist.',
    '',
    'I am providing diagnostic information collected from my FinTrack personal finance application.',
    '',
    'Your task is to investigate the reported issues.',
    '',
    'For every issue:',
    '',
    '1. Identify the likely root cause.',
    '2. Identify the affected module and components.',
    '3. Determine whether the problem is related to financial calculations, application logic, UI, storage, date handling or data migration.',
    '4. Explain the potential impact.',
    '5. Suggest a technically correct solution.',
    '6. Identify possible regression risks.',
    '7. Recommend appropriate test cases.',
    '8. Identify whether existing financial records could be affected.',
    '',
    'For financial calculation issues, independently verify the formulas and provide numerical examples.',
    '',
    'Do not recommend directly modifying or deleting production financial records.',
    '',
    'Do not assume that a proposed solution is correct without examining the relevant source code.',
    '',
    'Distinguish confirmed defects from possible causes and hypotheses.',
    '',
    'Prioritise issues by severity and financial impact.',
    '',
    'At the end, provide a consolidated remediation plan in implementation order.',
    '',
    'The following sections contain the diagnostic information collected by FinTrack:',
    '',
    diagnosticBody,
  ].join('\n');
}

export const ClipboardManualGeminiProvider: GeminiDiagnosticProvider = {
  id: 'clipboard_manual_web',
  label: 'Clipboard + Official Google Gemini Web',
  supportsAutomaticSubmit: false,
  preparePrompt: buildGeminiDiagnosticPrompt,
};

export async function copyDiagnosticReportToClipboard(
  reportText: string
): Promise<{ copied: boolean; method: 'clipboard_api' | 'exec_command' | 'failed'; error?: string }> {
  if (!reportText) {
    return { copied: false, method: 'failed', error: 'Report text is empty.' };
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(reportText);
      return { copied: true, method: 'clipboard_api' };
    }
  } catch (err: any) {
    // Fall through to legacy textarea fallback
  }

  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = reportText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        return { copied: true, method: 'exec_command' };
      }
    }
  } catch (err: any) {
    return {
      copied: false,
      method: 'failed',
      error: err?.message || 'Clipboard permission denied.',
    };
  }

  return {
    copied: false,
    method: 'failed',
    error: 'Clipboard access unavailable in this browser context. Please use the manual copy box below.',
  };
}

export function launchOfficialGeminiDestination(): {
  opened: boolean;
  url: string;
} {
  const url = OFFICIAL_GEMINI_APP_URL;
  if (typeof window === 'undefined') {
    return { opened: false, url };
  }
  try {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    return { opened: Boolean(win), url };
  } catch {
    return { opened: false, url };
  }
}
