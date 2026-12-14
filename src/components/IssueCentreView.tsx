import React, { useState, useMemo, useRef } from 'react';
import {
  AlertOctagon,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileSearch,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  DiagnosticIssue,
  DiagnosticLogEntry,
  IssueCategory,
  IssueExportBundle,
  IssueSeverity,
  IssueSource,
  IssueStatus,
} from '../types/diagnostics';
import {
  ISSUE_CATEGORY_LABELS,
  ISSUE_SEVERITY_LABELS,
  ISSUE_STATUS_LABELS,
  computeIssueMetrics,
  downloadIssueExportJson,
  filterIssues,
  importIssuesFromJson,
  isIssueOpen,
} from '../utils/diagnosticsService';
import { Button, EmptyState, SurfaceCard, ConfirmDialog } from './ui/Primitives';
import { SegmentedTabs } from './ui/InteractiveControls';
import { IssueDetailModal } from './IssueDetailModal';
import { GeminiPreviewModal } from './GeminiPreviewModal';

interface IssueCentreViewProps {
  issues: DiagnosticIssue[];
  logs: DiagnosticLogEntry[];
  onOpenReportModal: () => void;
  onRunDiagnosticsScan: () => { detectedCount: number; groupedCount: number };
  onStatusChange: (issueId: string, status: IssueStatus, note?: string) => void;
  onEditIssue: (
    issueId: string,
    patch: Partial<
      Pick<
        DiagnosticIssue,
        'title' | 'description' | 'severity' | 'category' | 'reproductionSteps' | 'resolutionNotes'
      >
    >
  ) => void;
  onAddComment: (issueId: string, text: string) => void;
  onLinkIssue: (issueId: string, targetId: string) => void;
  onUnlinkIssue: (issueId: string, targetId: string) => void;
  onDeleteIssue: (issueId: string) => void;
  onClearLogsPreserveIssues: () => void;
  onRefreshDiagnostics: () => void;
}

export const IssueCentreView: React.FC<IssueCentreViewProps> = ({
  issues,
  logs,
  onOpenReportModal,
  onRunDiagnosticsScan,
  onStatusChange,
  onEditIssue,
  onAddComment,
  onLinkIssue,
  onUnlinkIssue,
  onDeleteIssue,
  onClearLogsPreserveIssues,
  onRefreshDiagnostics,
}) => {
  const importInputRef = useRef<HTMLInputElement>(null);

  const [viewMode, setViewMode] = useState<'issues' | 'timeline'>('issues');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | IssueStatus>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | IssueSeverity>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | IssueSource>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedTechIds, setExpandedTechIds] = useState<string[]>([]);
  const [inspectingIssueId, setInspectingIssueId] = useState<string | null>(null);
  const [isGeminiOpen, setIsGeminiOpen] = useState(false);
  const [geminiIssueIdsOverride, setGeminiIssueIdsOverride] = useState<string[] | null>(null);
  const [confirmClearLogsOpen, setConfirmClearLogsOpen] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  const metrics = useMemo(() => computeIssueMetrics(issues), [issues]);

  const filteredIssues = useMemo(
    () =>
      filterIssues(issues, {
        search: searchQuery,
        status: statusFilter,
        severity: severityFilter,
        source: sourceFilter,
        category: categoryFilter,
      }),
    [issues, searchQuery, statusFilter, severityFilter, sourceFilter, categoryFilter]
  );

  const inspectingIssue = useMemo(
    () => issues.find((i) => i.id === inspectingIssueId) || null,
    [issues, inspectingIssueId]
  );

  const geminiTargetIssues = useMemo(() => {
    const targetIds =
      geminiIssueIdsOverride !== null
        ? geminiIssueIdsOverride
        : selectedIds.length > 0
        ? selectedIds
        : issues.filter(isIssueOpen).map((i) => i.id);
    const idSet = new Set(targetIds);
    return issues.filter((i) => idSet.has(i.id));
  }, [issues, selectedIds, geminiIssueIdsOverride]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleExpandTech = (id: string) => {
    setExpandedTechIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllUnresolved = () => {
    const unresolved = issues.filter(isIssueOpen).map((i) => i.id);
    setSelectedIds(unresolved);
    setFeedbackBanner({
      text: `${unresolved.length} unresolved issue(s) selected for analysis or export.`,
    });
  };

  const handleAnalyseWithGemini = () => {
    const openIssues = issues.filter(isIssueOpen);
    if (selectedIds.length === 0 && openIssues.length === 0 && issues.length === 0) {
      setFeedbackBanner({
        text: 'No issues recorded yet. Run a diagnostics scan or report an issue first.',
        isError: true,
      });
      return;
    }
    setGeminiIssueIdsOverride(
      selectedIds.length > 0
        ? selectedIds
        : openIssues.length > 0
        ? openIssues.map((i) => i.id)
        : issues.map((i) => i.id)
    );
    setIsGeminiOpen(true);
  };

  const handleRunScan = () => {
    const res = onRunDiagnosticsScan();
    setFeedbackBanner({
      text:
        res.detectedCount === 0 && res.groupedCount === 0
          ? 'Diagnostics scan completed cleanly: no new anomalies detected.'
          : `Diagnostics scan complete: ${res.detectedCount} new issue(s) detected, ${res.groupedCount} existing occurrence(s) grouped.`,
    });
  };

  const handleExport = (type: IssueExportBundle['exportType']) => {
    if (type === 'selected_issues' && selectedIds.length === 0) {
      setFeedbackBanner({
        text: 'Select one or more issues first to export selected issues.',
        isError: true,
      });
      return;
    }
    const bundle = downloadIssueExportJson(type, selectedIds);
    setFeedbackBanner({
      text: `Exported ${bundle.issues.length} issue(s) and ${bundle.logs.length} diagnostic log(s).`,
    });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const res = importIssuesFromJson(text);
      if (res.success) {
        onRefreshDiagnostics();
        setFeedbackBanner({
          text: `Imported ${res.addedIssues} issue(s) and ${res.addedLogs} log(s) (${res.skippedDuplicates} duplicate(s) skipped).`,
        });
      } else {
        setFeedbackBanner({ text: res.error || 'Failed to import issues JSON.', isError: true });
      }
    };
    reader.readAsText(file);
    if (importInputRef.current) importInputRef.current.value = '';
  };

  const severityIndicator = (sev: IssueSeverity) => {
    if (sev === 'critical') return 'text-[#DC2626] dark:text-[#FB7185]';
    if (sev === 'high') return 'text-[#D97706] dark:text-[#FBBF24]';
    if (sev === 'medium') return 'text-[#0B1F3B] dark:text-[#D4AF5A]';
    return 'text-[#6B7280] dark:text-[#94A3B8]';
  };

  const statusTone = (st: IssueStatus) => {
    if (st === 'resolved') return 'text-[#16A34A] dark:text-[#4ADE80]';
    if (st === 'ignored') return 'text-[#6B7280] dark:text-[#94A3B8]';
    if (st === 'identified' || st === 'fix_pending') return 'text-[#0B1F3B] dark:text-[#D4AF5A]';
    if (st === 'investigating') return 'text-[#D97706] dark:text-[#FBBF24]';
    return 'text-[#111827] dark:text-[#F8FAFC]';
  };

  const chronologicalEntries = useMemo(() => {
    const items: Array<
      | { kind: 'issue'; timestamp: string; issue: DiagnosticIssue }
      | { kind: 'log'; timestamp: string; log: DiagnosticLogEntry }
    > = [
      ...issues.map((issue) => ({
        kind: 'issue' as const,
        timestamp: issue.lastOccurredAt || issue.detectedAt,
        issue,
      })),
      ...logs.map((log) => ({
        kind: 'log' as const,
        timestamp: log.timestamp,
        log,
      })),
    ];
    return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 120);
  }, [issues, logs]);

  return (
    <div className="space-y-5">
      {/* Header Action Bar */}
      <SurfaceCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
              Issue &amp; Diagnostics Centre
            </h2>
            <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1]">
              Error monitoring, reconciliation audits, and approved Gemini analysis
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button variant="outline" size="md" onClick={onOpenReportModal}>
              <Bug className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" />
              <span>Report an Issue</span>
            </Button>

            <Button variant="outline" size="md" onClick={handleRunScan}>
              <FileSearch className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
              <span>Run Diagnostics Scan</span>
            </Button>

            <Button variant="gold" size="md" onClick={handleAnalyseWithGemini} className="font-bold">
              <Sparkles className="w-4 h-4" />
              <span>Analyse Issues with Google Gemini</span>
            </Button>
          </div>
        </div>

        {/* Overview KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#0B1F3B]/10 dark:border-white/10">
          <div className="p-3.5 rounded-xl ft-well">
            <div className="text-xs font-bold text-[#6B7280] dark:text-[#94A3B8]">
              Total Issues
            </div>
            <div className="text-xl font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-1">
              {metrics.total}
            </div>
            <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-0.5 font-mono-numbers">
              {metrics.automatic} auto · {metrics.userReported} user
            </div>
          </div>

          <div className="p-3.5 rounded-xl ft-well">
            <div className="text-xs font-bold text-[#6B7280] dark:text-[#94A3B8]">
              Open Issues
            </div>
            <div className="text-xl font-extrabold font-mono-numbers text-[#0B1F3B] dark:text-[#D4AF5A] mt-1">
              {metrics.open}
            </div>
            <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-0.5 font-mono-numbers">
              {metrics.recent} last 7d
            </div>
          </div>

          <div className="p-3.5 rounded-xl ft-well">
            <div className="text-xs font-bold text-[#6B7280] dark:text-[#94A3B8]">
              Critical Open
            </div>
            <div
              className={`text-xl font-extrabold font-mono-numbers mt-1 ${
                metrics.critical > 0
                  ? 'text-[#DC2626] dark:text-[#FB7185]'
                  : 'text-[#111827] dark:text-[#F8FAFC]'
              }`}
            >
              {metrics.critical}
            </div>
            <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-0.5">
              High risk
            </div>
          </div>

          <div className="p-3.5 rounded-xl ft-well">
            <div className="text-xs font-bold text-[#6B7280] dark:text-[#94A3B8]">
              Resolved
            </div>
            <div className="text-xl font-extrabold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80] mt-1">
              {metrics.resolved}
            </div>
            <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-0.5 font-mono-numbers">
              {logs.length} logs stored
            </div>
          </div>
        </div>
      </SurfaceCard>

      {feedbackBanner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
            feedbackBanner.isError
              ? 'bg-[#FEE2E2] dark:bg-[#DC2626]/15 border-[#DC2626] text-[#DC2626] dark:text-[#FB7185]'
              : 'bg-[#DCFCE7] dark:bg-[#16A34A]/20 border-[#16A34A]/40 text-[#15803D] dark:text-[#4ADE80]'
          }`}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-xs font-bold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Workspace Mode + Export/Import Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="overflow-x-auto no-scrollbar">
          <SegmentedTabs
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'issues', label: `Issues (${issues.length})` },
              { value: 'timeline', label: `Timeline & Logs (${logs.length})` },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport('unresolved_issues')}>
            <Download className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
            <span>Export Unresolved</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('consolidated_report')}>
            <Download className="w-3.5 h-3.5 text-[#C9A24E]" />
            <span>Consolidated JSON</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => importInputRef.current?.click()}>
            <Upload className="w-3.5 h-3.5 text-[#0B1F3B] dark:text-[#D4AF5A]" />
            <span>Import Issues</span>
          </Button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {viewMode === 'issues' ? (
        <>
          {/* Search, Filters & Selection Controls */}
          <SurfaceCard className="p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <div className="md:col-span-4 relative">
                <Search className="w-4 h-4 text-[#6B7280] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, title, module, description..."
                  className="ft-input w-full h-10 pl-9 pr-3 rounded-xl text-xs"
                />
              </div>

              <div className="md:col-span-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="ft-input w-full h-10 px-2.5 rounded-xl text-xs"
                  aria-label="Filter by status"
                >
                  <option value="all">All Statuses</option>
                  <option value="open">All Unresolved</option>
                  {(Object.keys(ISSUE_STATUS_LABELS) as IssueStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ISSUE_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as any)}
                  className="ft-input w-full h-10 px-2.5 rounded-xl text-xs"
                  aria-label="Filter by severity"
                >
                  <option value="all">All Severities</option>
                  {(Object.keys(ISSUE_SEVERITY_LABELS) as IssueSeverity[]).map((sev) => (
                    <option key={sev} value={sev}>
                      {ISSUE_SEVERITY_LABELS[sev]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value as any)}
                  className="ft-input w-full h-10 px-2.5 rounded-xl text-xs"
                  aria-label="Filter by source"
                >
                  <option value="all">All Sources</option>
                  <option value="automatic">Automatic</option>
                  <option value="user_reported">User Reported</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as any)}
                  className="ft-input w-full h-10 px-2.5 rounded-xl text-xs"
                  aria-label="Filter by category"
                >
                  <option value="all">All Categories</option>
                  {(Object.keys(ISSUE_CATEGORY_LABELS) as IssueCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {ISSUE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#0B1F3B]/10 dark:border-white/10 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={handleSelectAllUnresolved}>
                  Select All Unresolved
                </Button>
                <Button variant="outline" size="sm" onClick={() => setSelectedIds(filteredIssues.map((i) => i.id))}>
                  Select Visible ({filteredIssues.length})
                </Button>
                {selectedIds.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
                    Clear ({selectedIds.length})
                  </Button>
                )}
              </div>

              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleExport('selected_issues')}>
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Selected ({selectedIds.length})</span>
                  </Button>
                  <Button variant="gold" size="sm" onClick={handleAnalyseWithGemini} className="font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Analyse Selected</span>
                  </Button>
                </div>
              )}
            </div>
          </SurfaceCard>

          {/* Issues List */}
          {filteredIssues.length === 0 ? (
            <EmptyState
              icon={<Wrench className="w-6 h-6" />}
              title={issues.length === 0 ? 'No issues recorded' : 'No matching issues'}
              description={
                issues.length === 0
                  ? 'Run a diagnostics scan or report an issue manually.'
                  : 'Try clearing search terms or filters.'
              }
              actionLabel={issues.length === 0 ? 'Run Diagnostics Scan' : 'Clear Filters'}
              onAction={() => {
                if (issues.length === 0) {
                  handleRunScan();
                } else {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setSeverityFilter('all');
                  setSourceFilter('all');
                  setCategoryFilter('all');
                }
              }}
            />
          ) : (
            <div className="space-y-3">
              {filteredIssues.map((issue) => {
                const isSelected = selectedIds.includes(issue.id);
                const isExpanded = expandedTechIds.includes(issue.id);

                return (
                  <SurfaceCard key={issue.id} className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(issue.id)}
                        aria-label={`Select issue ${issue.id}`}
                        className="mt-1 rounded accent-[#0B1F3B] dark:accent-[#C9A24E] w-4 h-4 shrink-0 cursor-pointer"
                      />

                      <div className="min-w-0 flex-1 space-y-1.5">
                        {/* Unboxed Typographic Metadata Line */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                          <span className="font-mono-numbers font-extrabold text-[#111827] dark:text-[#F8FAFC]">
                            {issue.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-bold inline-flex items-center gap-1 ${severityIndicator(issue.severity)}`}>
                            <AlertOctagon className="w-3.5 h-3.5" />
                            <span>{ISSUE_SEVERITY_LABELS[issue.severity]}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-bold ${statusTone(issue.status)}`}>
                            {ISSUE_STATUS_LABELS[issue.status]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {issue.source === 'automatic' ? 'Automatic' : 'User Reported'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{ISSUE_CATEGORY_LABELS[issue.category] || issue.category}</span>
                          {issue.occurrenceCount > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-numbers font-bold text-[#D97706] dark:text-[#FBBF24]">
                                {issue.occurrenceCount} occurrences
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-numbers">
                            {new Date(issue.lastOccurredAt || issue.detectedAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectingIssueId(issue.id)}
                            className="text-left group min-w-0 cursor-pointer"
                          >
                            <h3 className="text-sm sm:text-base font-display font-bold text-[#111827] dark:text-[#F8FAFC] group-hover:text-[#0B1F3B] dark:group-hover:text-[#D4AF5A] transition-colors">
                              {issue.title}
                            </h3>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <Button variant="outline" size="sm" onClick={() => toggleExpandTech(issue.id)}>
                              <span>{isExpanded ? 'Hide Technical' : 'Technical'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </Button>

                            <Button variant="secondary" size="sm" onClick={() => setInspectingIssueId(issue.id)}>
                              Inspect
                            </Button>

                            {issue.status !== 'resolved' && (
                              <Button
                                variant="emerald"
                                size="sm"
                                onClick={() => onStatusChange(issue.id, 'resolved')}
                                title="Mark resolved"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Resolve</span>
                              </Button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1] line-clamp-2">
                          {issue.description}
                        </p>

                        {isExpanded && (
                          <div className="mt-2 pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10 space-y-2 text-xs">
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#4B5563] dark:text-[#CBD5E1]">
                              <span>
                                Screen/Module: <strong>{issue.affectedScreen || issue.affectedComponent || 'App'}</strong>
                              </span>
                              <span>
                                App Version: <strong className="font-mono-numbers">v{issue.appVersion}</strong>
                              </span>
                              {issue.isUnverifiedDiscrepancy && (
                                <span className="text-[#D97706] dark:text-[#FBBF24] font-bold">
                                  Unverified discrepancy — records untouched
                                </span>
                              )}
                            </div>

                            {(issue.expectedResult || issue.observedResult) && (
                              <div className="p-3 rounded-xl ft-well font-mono-numbers text-xs space-y-0.5">
                                {issue.expectedResult && (
                                  <div className="text-[#16A34A] dark:text-[#4ADE80] font-semibold">
                                    Expected: {issue.expectedResult}
                                  </div>
                                )}
                                {issue.observedResult && (
                                  <div className="text-[#DC2626] dark:text-[#FB7185] font-semibold">
                                    Observed: {issue.observedResult}
                                  </div>
                                )}
                              </div>
                            )}

                            {issue.technicalDetails && (
                              <pre className="p-3 rounded-xl bg-[#0B1F3B] border border-white/10 text-[#4ADE80] text-xs font-mono-numbers overflow-x-auto whitespace-pre-wrap">
                                {issue.technicalDetails}
                              </pre>
                            )}

                            {issue.stackTrace && (
                              <pre className="p-3 rounded-xl bg-[#0B1F3B] border border-white/10 text-[#F8FAFC] text-xs font-mono-numbers overflow-x-auto whitespace-pre-wrap">
                                {issue.stackTrace}
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </SurfaceCard>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Chronological Timeline & Logs Tab */
        <SurfaceCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
              <Clock className="w-4 h-4 text-[#C9A24E]" />
              <span>Chronological Diagnostic Timeline ({chronologicalEntries.length} events)</span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => handleExport('diagnostic_logs')}>
                <Download className="w-3.5 h-3.5" />
                <span>Export Logs</span>
              </Button>
              {logs.length > 0 && (
                <Button variant="destructive" size="sm" onClick={() => setConfirmClearLogsOpen(true)}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Logs</span>
                </Button>
              )}
            </div>
          </div>

          {chronologicalEntries.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B7280] dark:text-[#94A3B8]">
              No timeline events or diagnostic logs recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[#0B1F3B]/10 dark:divide-white/10">
              {chronologicalEntries.map((entry, idx) =>
                entry.kind === 'issue' ? (
                  <div
                    key={`tl-iss-${entry.issue.id}-${idx}`}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-[#4B5563] dark:text-[#CBD5E1]">
                        <span className="font-mono-numbers font-bold text-[#0B1F3B] dark:text-[#D4AF5A]">
                          ISSUE · {entry.issue.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{ISSUE_SEVERITY_LABELS[entry.issue.severity]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ISSUE_STATUS_LABELS[entry.issue.status]}</span>
                      </div>
                      <div className="font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
                        {entry.issue.title}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-numbers text-xs text-[#6B7280] dark:text-[#94A3B8]">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectingIssueId(entry.issue.id)}
                        className="text-xs font-bold text-[#0B1F3B] dark:text-[#D4AF5A] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    key={`tl-log-${entry.log.id}-${idx}`}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 font-mono-numbers text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                        <span
                          className={`font-bold ${
                            entry.log.level === 'CRITICAL' || entry.log.level === 'ERROR'
                              ? 'text-[#DC2626] dark:text-[#FB7185]'
                              : entry.log.level === 'WARNING'
                              ? 'text-[#D97706] dark:text-[#FBBF24]'
                              : 'text-[#16A34A] dark:text-[#4ADE80]'
                          }`}
                        >
                          [{entry.log.level}]
                        </span>
                        <span>
                          {entry.log.module}.{entry.log.operation}
                        </span>
                        <span>· {entry.log.correlationId}</span>
                        {entry.log.issueId && <span>· {entry.log.issueId}</span>}
                      </div>
                      <div className="text-[#111827] dark:text-[#F8FAFC] break-words">
                        {entry.log.message}
                      </div>
                    </div>
                    <span className="font-mono-numbers text-xs text-[#6B7280] dark:text-[#94A3B8] shrink-0">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                )
              )}
            </div>
          )}
        </SurfaceCard>
      )}

      {/* Individual Issue Investigation Modal */}
      <IssueDetailModal
        issue={inspectingIssue}
        allIssues={issues}
        logs={logs}
        onClose={() => setInspectingIssueId(null)}
        onStatusChange={onStatusChange}
        onEditIssue={onEditIssue}
        onAddComment={onAddComment}
        onLinkIssue={onLinkIssue}
        onUnlinkIssue={onUnlinkIssue}
        onDeleteIssue={onDeleteIssue}
        onOpenGeminiForIssue={(id) => {
          setGeminiIssueIdsOverride([id]);
          setIsGeminiOpen(true);
        }}
      />

      {/* Gemini Review & Launch Modal */}
      <GeminiPreviewModal
        isOpen={isGeminiOpen}
        onClose={() => {
          setIsGeminiOpen(false);
          setGeminiIssueIdsOverride(null);
        }}
        selectedIssues={geminiTargetIssues}
        logs={logs}
      />

      {/* Clear Diagnostic Logs Confirm (Preserves Issues!) */}
      <ConfirmDialog
        isOpen={confirmClearLogsOpen}
        title="Clear Diagnostic Logs?"
        message="This removes historical diagnostic log entries to free space while preserving all recorded issue cards, comments, and resolution history."
        confirmLabel="Clear Logs"
        destructive={false}
        onConfirm={() => {
          onClearLogsPreserveIssues();
          setConfirmClearLogsOpen(false);
          setFeedbackBanner({
            text: 'Diagnostic logs cleared. All issue records have been preserved.',
          });
        }}
        onCancel={() => setConfirmClearLogsOpen(false)}
      />
    </div>
  );
};
