import React, { useState, useEffect, useRef } from 'react';
import { Bug, CheckCircle2, ImagePlus, Trash2, Sparkles } from 'lucide-react';
import { DiagnosticIssue, IssueCategory, IssueSeverity } from '../types/diagnostics';
import {
  ISSUE_CATEGORY_LABELS,
  ISSUE_SEVERITY_LABELS,
  createManualIssue,
} from '../utils/diagnosticsService';
import { Button, ModalSheet } from './ui/Primitives';
import { TactileSwitch } from './ui/InteractiveControls';

interface ReportIssueModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentScreen: string;
  onIssueSubmitted?: (issue: DiagnosticIssue) => void;
  onOpenIssueCentre?: () => void;
}

const SCREEN_OPTIONS = [
  { value: 'overview', label: 'Overview Dashboard' },
  { value: 'transactions', label: 'Transactions Ledger' },
  { value: 'lending', label: 'Lending & Interest' },
  { value: 'business', label: 'Business & Dividends' },
  { value: 'bills', label: 'Salary & Bills' },
  { value: 'debts', label: 'Borrowed Money' },
  { value: 'reports', label: 'Reports & Reconciliation' },
  { value: 'calendar', label: 'Financial Calendar' },
  { value: 'notes', label: 'Financial Notes' },
  { value: 'vault', label: 'Document Vault' },
  { value: 'issues', label: 'Issue & Diagnostics Centre' },
  { value: 'settings', label: 'Settings & Backups' },
];

const USER_REPORT_CATEGORIES: IssueCategory[] = [
  'unexpected_behavior',
  'financial_calculation',
  'reconciliation',
  'ui_component',
  'loan_interest',
  'recurring_schedule',
  'backup_import',
  'indexeddb_vault',
  'date_timezone',
  'storage',
];

export const ReportIssueModal: React.FC<ReportIssueModalProps> = ({
  isOpen,
  onClose,
  currentScreen,
  onIssueSubmitted,
  onOpenIssueCentre,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [affectedScreen, setAffectedScreen] = useState(currentScreen || 'overview');
  const [category, setCategory] = useState<IssueCategory>('unexpected_behavior');
  const [severity, setSeverity] = useState<IssueSeverity>('medium');
  const [reproductionSteps, setReproductionSteps] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | undefined>(undefined);
  const [attachRecentDiagnostics, setAttachRecentDiagnostics] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    issue: DiagnosticIssue;
    grouped: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAffectedScreen(currentScreen || 'overview');
    setErrorMsg('');
    setSubmittedResult(null);
  }, [isOpen, currentScreen]);

  const handleResetForm = () => {
    setTitle('');
    setDescription('');
    setReproductionSteps('');
    setScreenshotDataUrl(undefined);
    setCategory('unexpected_behavior');
    setSeverity('medium');
    setAttachRecentDiagnostics(true);
    setErrorMsg('');
    setSubmittedResult(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Only PNG, JPEG, WebP, or GIF image screenshots are supported.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Screenshot image must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setScreenshotDataUrl(String(reader.result || ''));
      setErrorMsg('');
    };
    reader.readAsDataURL(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a short issue title.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Please briefly describe what went wrong.');
      return;
    }

    const res = createManualIssue({
      title,
      description,
      affectedScreen,
      category,
      severity,
      reproductionSteps,
      screenshotDataUrl,
      attachRecentDiagnostics,
    });

    setSubmittedResult(res);
    onIssueSubmitted?.(res.issue);
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={() => {
        handleResetForm();
        onClose();
      }}
      title="Report an Issue"
      subtitle="Log a bug or calculation discrepancy in seconds"
      maxWidthClass="max-w-lg"
    >
      {submittedResult ? (
        <div className="space-y-5 py-2">
          <div className="p-4 rounded-xl bg-[#DCFCE7] dark:bg-[#16A34A]/20 border border-[#16A34A]/40 flex items-start gap-3.5">
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] dark:text-[#4ADE80] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <div className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                {submittedResult.grouped
                  ? 'Added to matching open issue'
                  : 'Issue recorded locally'}
              </div>
              <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                Reference ID:{' '}
                <span className="font-mono-numbers font-extrabold text-[#111827] dark:text-[#F8FAFC]">
                  {submittedResult.issue.id}
                </span>{' '}
                · {ISSUE_SEVERITY_LABELS[submittedResult.issue.severity]} severity
              </div>
              <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1] pt-1">
                Financial records were not modified. Open the Issue Centre to inspect logs or analyse with Gemini.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenIssueCentre && (
              <Button
                variant="gold"
                size="md"
                onClick={() => {
                  handleResetForm();
                  onClose();
                  onOpenIssueCentre();
                }}
                className="flex-1 font-bold"
              >
                <Sparkles className="w-4 h-4" />
                <span>Open Issue Centre</span>
              </Button>
            )}
            <Button variant="outline" size="md" onClick={handleResetForm}>
              Report Another
            </Button>
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                handleResetForm();
                onClose();
              }}
            >
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 border border-[#DC2626] text-xs font-bold text-[#DC2626] dark:text-[#FB7185]">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Issue Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Monthly closing balance looks off after editing rent"
              className="ft-input w-full h-10 px-3.5 rounded-xl text-sm"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Affected Screen
              </label>
              <select
                value={affectedScreen}
                onChange={(e) => setAffectedScreen(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              >
                {SCREEN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              >
                {USER_REPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {ISSUE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Severity
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['low', 'medium', 'high', 'critical'] as IssueSeverity[]).map((lvl) => {
                const active = severity === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSeverity(lvl)}
                    className={`ft-btn h-10 rounded-xl border text-xs font-bold transition-all ${
                      active
                        ? lvl === 'critical'
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : lvl === 'high'
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#B45309]'
                          : 'border-[#0B1F3B] dark:border-[#C9A24E] bg-[#0B1F3B] dark:bg-[#C9A24E] text-white dark:text-[#0B1F3B]'
                        : 'border-[#0B1F3B]/14 dark:border-white/12 bg-[#EDF1F7] dark:bg-[#16233B] text-[#4B5563] dark:text-[#CBD5E1] hover:border-[#0B1F3B]'
                    }`}
                  >
                    {ISSUE_SEVERITY_LABELS[lvl]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              What happened?
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Expected vs observed behavior..."
              className="ft-input w-full p-3 rounded-xl text-sm resize-y"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Reproduction Steps <span className="font-normal text-[#6B7280] dark:text-[#94A3B8]">(Optional)</span>
            </label>
            <textarea
              rows={2}
              value={reproductionSteps}
              onChange={(e) => setReproductionSteps(e.target.value)}
              placeholder="1. Open Ledger  2. Filter month  3. Observe balance..."
              className="ft-input w-full p-3 rounded-xl text-sm resize-y"
            />
          </div>

          {/* Optional Screenshot */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
                Screenshot <span className="font-normal text-[#6B7280] dark:text-[#94A3B8]">(Optional)</span>
              </span>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <ImagePlus className="w-3.5 h-3.5 text-[#C9A24E]" />
                <span>{screenshotDataUrl ? 'Replace Image' : 'Attach Image'}</span>
              </Button>
            </div>
            {screenshotDataUrl && (
              <div className="p-2.5 rounded-xl border border-[#0B1F3B]/14 dark:border-white/12 flex items-center justify-between gap-3">
                <img
                  src={screenshotDataUrl}
                  alt="Issue screenshot preview"
                  className="h-14 w-20 object-cover rounded-lg border border-[#0B1F3B]/15"
                />
                <span className="text-xs text-[#4B5563] dark:text-[#CBD5E1] flex-1 truncate">
                  Stored locally (excluded from Gemini text)
                </span>
                <button
                  type="button"
                  onClick={() => setScreenshotDataUrl(undefined)}
                  className="ft-btn min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#DC2626] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/20"
                  aria-label="Remove screenshot"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-xl ft-well flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
                Attach masked diagnostics
              </div>
              <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                App version, viewport &amp; sanitized logs
              </div>
            </div>
            <TactileSwitch
              checked={attachRecentDiagnostics}
              onChange={setAttachRecentDiagnostics}
              label="Attach recent masked diagnostics"
            />
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                handleResetForm();
                onClose();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" className="flex-1">
              <Bug className="w-4 h-4" />
              <span>Submit Issue Report</span>
            </Button>
          </div>
        </form>
      )}
    </ModalSheet>
  );
};
