import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Link2,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  DiagnosticIssue,
  DiagnosticLogEntry,
  IssueStatus,
} from '../types/diagnostics';
import {
  ISSUE_CATEGORY_LABELS,
  ISSUE_SEVERITY_LABELS,
  ISSUE_STATUS_LABELS,
} from '../utils/diagnosticsService';
import { Button, ModalSheet } from './ui/Primitives';

interface IssueDetailModalProps {
  issue: DiagnosticIssue | null;
  allIssues: DiagnosticIssue[];
  logs: DiagnosticLogEntry[];
  onClose: () => void;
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
  onOpenGeminiForIssue: (issueId: string) => void;
}

const ALL_STATUSES: IssueStatus[] = [
  'new',
  'investigating',
  'identified',
  'fix_pending',
  'resolved',
  'ignored',
];

export const IssueDetailModal: React.FC<IssueDetailModalProps> = ({
  issue,
  allIssues,
  logs,
  onClose,
  onStatusChange,
  onEditIssue,
  onAddComment,
  onLinkIssue,
  onUnlinkIssue,
  onDeleteIssue,
  onOpenGeminiForIssue,
}) => {
  const [commentText, setCommentText] = useState('');
  const [resolutionInput, setResolutionInput] = useState('');
  const [linkTargetId, setLinkTargetId] = useState('');
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [isEditingText, setIsEditingText] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSteps, setEditSteps] = useState('');

  if (!issue) return null;

  const relatedLogs = logs.filter(
    (l) => l.issueId === issue.id || (issue.relatedLogIds || []).includes(l.id)
  );
  const linkableIssues = allIssues.filter(
    (other) => other.id !== issue.id && !(issue.relatedIssueIds || []).includes(other.id)
  );

  const severityColor =
    issue.severity === 'critical'
      ? 'text-[#DC2626] dark:text-[#FB7185]'
      : issue.severity === 'high'
      ? 'text-[#D97706] dark:text-[#FBBF24]'
      : issue.severity === 'medium'
      ? 'text-[#0B1F3B] dark:text-[#D4AF5A]'
      : 'text-[#6B7280] dark:text-[#94A3B8]';

  const handleStartEdit = () => {
    setEditTitle(issue.title);
    setEditDescription(issue.description);
    setEditSteps(issue.reproductionSteps || '');
    setIsEditingText(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    onEditIssue(issue.id, {
      title: editTitle.trim(),
      description: editDescription.trim(),
      reproductionSteps: editSteps.trim() || undefined,
    });
    setIsEditingText(false);
  };

  return (
    <ModalSheet
      isOpen={!!issue}
      onClose={onClose}
      title={`${issue.id} · Investigation`}
      subtitle={`${ISSUE_CATEGORY_LABELS[issue.category] || issue.category} · ${
        issue.source === 'automatic' ? 'Automatic Capture' : 'User Reported'
      }`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Top Metadata & Quick Actions */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5563] dark:text-[#CBD5E1]">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-extrabold ${severityColor}`}>
                {ISSUE_SEVERITY_LABELS[issue.severity]} Severity
              </span>
              <span aria-hidden="true">·</span>
              <span>Status: {ISSUE_STATUS_LABELS[issue.status]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-numbers">
                Occurrences: {issue.occurrenceCount || 1}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-numbers">v{issue.appVersion}</span>
            </div>
            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                onClose();
                onOpenGeminiForIssue(issue.id);
              }}
              className="font-bold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Analyse in Gemini</span>
            </Button>
          </div>

          {isEditingText ? (
            <form onSubmit={handleSaveEdit} className="space-y-3 p-4 rounded-xl ft-well">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-bold"
              />
              <textarea
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="ft-input w-full p-3 rounded-xl text-sm"
              />
              <textarea
                rows={2}
                value={editSteps}
                onChange={(e) => setEditSteps(e.target.value)}
                placeholder="Reproduction steps..."
                className="ft-input w-full p-3 rounded-xl text-xs"
              />
              <div className="flex items-center gap-2">
                <Button type="submit" variant="primary" size="sm">
                  Save Changes
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setIsEditingText(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base sm:text-lg font-display font-bold text-[#111827] dark:text-[#F8FAFC]">
                  {issue.title}
                </h3>
                <button
                  type="button"
                  onClick={handleStartEdit}
                  className="text-xs font-bold text-[#0B1F3B] dark:text-[#D4AF5A] hover:underline shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              </div>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1] leading-relaxed whitespace-pre-wrap">
                {issue.description}
              </p>
            </div>
          )}
        </div>

        {/* Status Selector */}
        <div className="p-4 rounded-xl ft-well space-y-3">
          <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
            Workflow Status
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_STATUSES.map((st) => {
              const active = issue.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onStatusChange(issue.id, st)}
                  className={`ft-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    active
                      ? st === 'resolved'
                        ? 'bg-[#16A34A] border-[#16A34A] text-white'
                        : 'bg-[#0B1F3B] dark:bg-[#C9A24E] border-[#0B1F3B] dark:border-[#C9A24E] text-white dark:text-[#0B1F3B]'
                      : 'bg-[#FFFFFF] dark:bg-[#111B2E] border-[#0B1F3B]/14 dark:border-white/12 text-[#4B5563] dark:text-[#CBD5E1] hover:border-[#0B1F3B]'
                  }`}
                >
                  {ISSUE_STATUS_LABELS[st]}
                </button>
              );
            })}
          </div>

          {issue.status !== 'resolved' ? (
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                value={resolutionInput}
                onChange={(e) => setResolutionInput(e.target.value)}
                placeholder="Optional resolution note..."
                className="ft-input flex-1 h-9 px-3 rounded-xl text-xs"
              />
              <Button
                variant="emerald"
                size="sm"
                onClick={() => {
                  onStatusChange(
                    issue.id,
                    'resolved',
                    resolutionInput.trim() || 'Marked resolved after review.'
                  );
                  setResolutionInput('');
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark Resolved</span>
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onStatusChange(issue.id, 'investigating', 'Reopened by user.')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen Issue</span>
            </Button>
          )}
        </div>

        {/* Financial Discrepancy Comparison */}
        {(issue.expectedResult || issue.observedResult || issue.affectedCalculation) && (
          <div className="p-4 rounded-xl border border-[#C9A24E]/45 bg-[#C9A24E]/15 dark:bg-[#C9A24E]/18 space-y-2">
            <div className="text-xs font-extrabold text-[#92691D] dark:text-[#D4AF5A]">
              {issue.isUnverifiedDiscrepancy
                ? 'Unverified Financial Discrepancy (Read-only — records untouched)'
                : 'Financial Calculation Details'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {issue.affectedCalculation && (
                <div>
                  <span className="text-[#4B5563] dark:text-[#CBD5E1] font-semibold block">Calculation</span>
                  <span className="font-bold text-[#111827] dark:text-[#F8FAFC]">
                    {issue.affectedCalculation}
                  </span>
                </div>
              )}
              {issue.recordReferences && issue.recordReferences.length > 0 && (
                <div>
                  <span className="text-[#4B5563] dark:text-[#CBD5E1] font-semibold block">Record Refs</span>
                  <span className="font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                    {issue.recordReferences.join(', ')}
                  </span>
                </div>
              )}
              {issue.expectedResult && (
                <div>
                  <span className="text-[#4B5563] dark:text-[#CBD5E1] font-semibold block">Expected</span>
                  <span className="font-mono-numbers font-bold text-[#16A34A] dark:text-[#4ADE80]">
                    {issue.expectedResult}
                  </span>
                </div>
              )}
              {issue.observedResult && (
                <div>
                  <span className="text-[#4B5563] dark:text-[#CBD5E1] font-semibold block">Observed</span>
                  <span className="font-mono-numbers font-bold text-[#DC2626] dark:text-[#FB7185]">
                    {issue.observedResult}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Context & Reproduction */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl border border-[#0B1F3B]/12 dark:border-white/12 space-y-1">
            <div className="text-[#6B7280] dark:text-[#94A3B8] font-bold">Timestamps</div>
            <div className="font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
              Detected: {new Date(issue.detectedAt).toLocaleString()}
            </div>
            <div className="font-mono-numbers text-[#4B5563] dark:text-[#CBD5E1]">
              Last seen: {new Date(issue.lastOccurredAt).toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl border border-[#0B1F3B]/12 dark:border-white/12 space-y-1">
            <div className="text-[#6B7280] dark:text-[#94A3B8] font-bold">Environment &amp; Component</div>
            <div className="text-[#111827] dark:text-[#F8FAFC] font-semibold">
              {issue.affectedScreen || 'App'} · {issue.affectedComponent || 'Core'}
            </div>
            <div className="text-[#4B5563] dark:text-[#CBD5E1] break-words">
              {issue.deviceInfo}
            </div>
          </div>
        </div>

        {issue.reproductionSteps && (
          <div className="p-3.5 rounded-xl border border-[#0B1F3B]/12 dark:border-white/12 space-y-1">
            <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
              Reproduction Steps
            </div>
            <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1] whitespace-pre-wrap">
              {issue.reproductionSteps}
            </p>
          </div>
        )}

        {issue.screenshotDataUrl && (
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
              Attached Screenshot
            </div>
            <img
              src={issue.screenshotDataUrl}
              alt="Reported issue screenshot"
              className="max-h-56 rounded-xl border border-[#0B1F3B]/15 dark:border-white/15 object-contain"
            />
          </div>
        )}

        {/* Expandable Technical Stack Trace & Correlated Logs */}
        <div className="border border-[#0B1F3B]/14 dark:border-white/12 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTechDetails((v) => !v)}
            className="ft-btn w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-[#111827] dark:text-[#F8FAFC] bg-[#EDF1F7] dark:bg-[#16233B]"
          >
            <span>
              Technical Stack Trace &amp; Correlated Logs ({relatedLogs.length})
            </span>
            {showTechDetails ? (
              <ChevronUp className="w-4 h-4 text-[#4B5563] dark:text-[#CBD5E1]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#4B5563] dark:text-[#CBD5E1]" />
            )}
          </button>

          {showTechDetails && (
            <div className="p-4 space-y-3 bg-[#FFFFFF] dark:bg-[#111B2E] border-t border-[#0B1F3B]/10 dark:border-white/10">
              {issue.technicalDetails && (
                <div>
                  <div className="text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1">
                    Technical Details
                  </div>
                  <pre className="p-3 rounded-xl bg-[#0B1F3B] border border-white/10 text-[#4ADE80] text-xs font-mono-numbers overflow-x-auto whitespace-pre-wrap">
                    {issue.technicalDetails}
                  </pre>
                </div>
              )}

              {issue.stackTrace && (
                <div>
                  <div className="text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1">
                    Sanitized Stack Trace
                  </div>
                  <pre className="p-3 rounded-xl bg-[#0B1F3B] border border-white/10 text-[#F8FAFC] text-xs font-mono-numbers overflow-x-auto whitespace-pre-wrap">
                    {issue.stackTrace}
                  </pre>
                </div>
              )}

              {relatedLogs.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
                    Correlated Diagnostic Logs
                  </div>
                  {relatedLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl ft-well text-xs font-mono-numbers space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-[#6B7280] dark:text-[#94A3B8]">
                        <span>
                          [{log.level}] {log.module}.{log.operation}
                        </span>
                        <span>{log.correlationId}</span>
                      </div>
                      <div className="text-[#111827] dark:text-[#F8FAFC] break-words">
                        {log.message}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  No correlated logs recorded for this issue yet.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Linked Related Issues */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-[#C9A24E]" />
            <span>Related Issues ({(issue.relatedIssueIds || []).length})</span>
          </div>
          {(issue.relatedIssueIds || []).length > 0 && (
            <div className="space-y-1.5">
              {issue.relatedIssueIds.map((rid) => {
                const target = allIssues.find((x) => x.id === rid);
                return (
                  <div
                    key={rid}
                    className="px-3 py-2 rounded-xl border border-[#0B1F3B]/14 dark:border-white/12 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-[#111827] dark:text-[#F8FAFC]">
                      <span className="font-mono-numbers font-bold">{rid}</span>{' '}
                      {target ? `· ${target.title}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnlinkIssue(issue.id, rid)}
                      className="ft-btn min-w-[36px] min-h-[36px] flex items-center justify-center text-[#6B7280] hover:text-[#DC2626] p-1"
                      title="Unlink issue"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {linkableIssues.length > 0 && (
            <div className="flex gap-2">
              <select
                value={linkTargetId}
                onChange={(e) => setLinkTargetId(e.target.value)}
                className="ft-input flex-1 h-9 px-3 rounded-xl text-xs"
              >
                <option value="">Link another issue...</option>
                {linkableIssues.map((other) => (
                  <option key={other.id} value={other.id}>
                    {other.id} — {other.title}
                  </option>
                ))}
              </select>
              <Button
                variant="outline"
                size="sm"
                disabled={!linkTargetId}
                onClick={() => {
                  if (linkTargetId) {
                    onLinkIssue(issue.id, linkTargetId);
                    setLinkTargetId('');
                  }
                }}
              >
                Link
              </Button>
            </div>
          )}
        </div>

        {/* Comments & Investigation Notes */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
            Investigation Notes &amp; Comments ({(issue.comments || []).length})
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!commentText.trim()) return;
              onAddComment(issue.id, commentText);
              setCommentText('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add investigation note or observation..."
              className="ft-input flex-1 h-9 px-3 rounded-xl text-xs"
            />
            <Button type="submit" variant="primary" size="sm">
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Add</span>
            </Button>
          </form>

          {(issue.comments || []).length > 0 && (
            <div className="space-y-2">
              {issue.comments.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl border border-[#0B1F3B]/14 dark:border-white/12 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-[#94A3B8]">
                    <span className="font-bold">{c.author}</span>
                    <span className="font-mono-numbers">
                      {new Date(c.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[#111827] dark:text-[#F8FAFC] whitespace-pre-wrap">{c.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Resolution History */}
        {(issue.resolutionHistory || []).length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#0B1F3B]/10 dark:border-white/10">
            <div className="text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
              Resolution Timeline
            </div>
            <div className="space-y-1.5">
              {issue.resolutionHistory.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between gap-3 text-xs text-[#4B5563] dark:text-[#CBD5E1]"
                >
                  <span>
                    <strong className="text-[#111827] dark:text-[#F8FAFC]">
                      {ISSUE_STATUS_LABELS[h.status]}
                    </strong>{' '}
                    — {h.note}
                  </span>
                  <span className="font-mono-numbers shrink-0">
                    {new Date(h.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Danger Zone Delete */}
        <div className="pt-2 border-t border-[#0B1F3B]/10 dark:border-white/10 flex justify-end">
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              onDeleteIssue(issue.id);
              onClose();
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Issue Record</span>
          </Button>
        </div>
      </div>
    </ModalSheet>
  );
};
