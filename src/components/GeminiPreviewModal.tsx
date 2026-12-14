import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import {
  DiagnosticIssue,
  DiagnosticLogEntry,
  GeminiReportOptions,
} from '../types/diagnostics';
import {
  DEFAULT_GEMINI_REPORT_OPTIONS,
  OFFICIAL_GEMINI_APP_URL,
  buildGeminiDiagnosticPrompt,
  copyDiagnosticReportToClipboard,
  launchOfficialGeminiDestination,
} from '../utils/geminiDiagnostics';
import { Button, ModalSheet } from './ui/Primitives';
import { TactileSwitch } from './ui/InteractiveControls';

interface GeminiPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedIssues: DiagnosticIssue[];
  logs: DiagnosticLogEntry[];
}

export const GeminiPreviewModal: React.FC<GeminiPreviewModalProps> = ({
  isOpen,
  onClose,
  selectedIssues,
  logs,
}) => {
  const [includedIds, setIncludedIds] = useState<string[]>([]);
  const [options, setOptions] = useState<GeminiReportOptions>(DEFAULT_GEMINI_REPORT_OPTIONS);
  const [customDraft, setCustomDraft] = useState<string>('');
  const [isUserEdited, setIsUserEdited] = useState(false);

  const [stepState, setStepState] = useState<'review' | 'ready_to_paste'>('review');
  const [clipboardOutcome, setClipboardOutcome] = useState<{
    copied: boolean;
    opened: boolean;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setIncludedIds(selectedIssues.map((i) => i.id));
    setOptions(DEFAULT_GEMINI_REPORT_OPTIONS);
    setIsUserEdited(false);
    setStepState('review');
    setClipboardOutcome(null);
  }, [isOpen, selectedIssues]);

  const activeIssues = useMemo(
    () => selectedIssues.filter((i) => includedIds.includes(i.id)),
    [selectedIssues, includedIds]
  );

  const generatedPrompt = useMemo(
    () => buildGeminiDiagnosticPrompt(activeIssues, logs, options),
    [activeIssues, logs, options]
  );

  const effectivePrompt = isUserEdited ? customDraft : generatedPrompt;

  const toggleIssueInclusion = (id: string) => {
    setIsUserEdited(false);
    setIncludedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const updateOption = (patch: Partial<GeminiReportOptions>) => {
    setIsUserEdited(false);
    setOptions((prev) => ({ ...prev, ...patch }));
  };

  const handleContinueToGemini = async () => {
    const copyRes = await copyDiagnosticReportToClipboard(effectivePrompt);
    const launchRes = launchOfficialGeminiDestination();
    setClipboardOutcome({
      copied: copyRes.copied,
      opened: launchRes.opened,
      error: copyRes.error,
    });
    setStepState('ready_to_paste');
  };

  const handleManualCopy = async () => {
    const copyRes = await copyDiagnosticReportToClipboard(effectivePrompt);
    setClipboardOutcome((prev) => ({
      copied: copyRes.copied,
      opened: prev?.opened ?? false,
      error: copyRes.error,
    }));
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([effectivePrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fintrack_gemini_diagnostics_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Analyse Issues with Google Gemini"
      subtitle="Review and approve exact diagnostic payload before opening Gemini"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Privacy Notice */}
        <div className="p-3.5 rounded-xl bg-[#C9A24E]/18 dark:bg-[#C9A24E]/15 border border-[#C9A24E]/45 flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-[#0B1F3B] dark:text-[#D4AF5A] shrink-0 mt-0.5" />
          <div className="text-xs text-[#111827] dark:text-[#F8FAFC] leading-relaxed">
            <strong>Approval required:</strong> Nothing is sent in the background. Passwords, PINs, documents, and full transaction notes are excluded.
          </div>
        </div>

        {/* Included Issues Toggle List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#111827] dark:text-[#F8FAFC]">
              Issues Included ({activeIssues.length} of {selectedIssues.length})
            </span>
            {isUserEdited && (
              <button
                type="button"
                onClick={() => setIsUserEdited(false)}
                className="text-xs font-bold text-[#0B1F3B] dark:text-[#D4AF5A] hover:underline cursor-pointer"
              >
                Reset manual edits
              </button>
            )}
          </div>
          <div className="max-h-36 overflow-y-auto border border-[#0B1F3B]/14 dark:border-white/12 rounded-xl divide-y divide-[#0B1F3B]/10 dark:divide-white/10 bg-[#F4F6F9] dark:bg-[#0D1626]">
            {selectedIssues.map((iss) => {
              const checked = includedIds.includes(iss.id);
              return (
                <label
                  key={iss.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs cursor-pointer hover:bg-[#EDF1F7] dark:hover:bg-[#16233B]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleIssueInclusion(iss.id)}
                      className="rounded accent-[#0B1F3B] dark:accent-[#C9A24E]"
                    />
                    <span className="font-mono-numbers font-bold text-[#6B7280] dark:text-[#94A3B8] shrink-0">
                      {iss.id}
                    </span>
                    <span className="truncate font-semibold text-[#111827] dark:text-[#F8FAFC]">
                      {iss.title}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#6B7280] dark:text-[#94A3B8] capitalize shrink-0">
                    {iss.severity}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Privacy & Data Minimisation Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl ft-well flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
                Mask Personal Identifiers
              </div>
              <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                Redact emails, phones &amp; bank digits
              </div>
            </div>
            <TactileSwitch
              checked={options.maskSensitiveInfo}
              onChange={(v) => updateOption({ maskSensitiveInfo: v })}
              label="Mask personal identifiers"
            />
          </div>

          <div className="p-3 rounded-xl ft-well flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
                Include Diagnostic Logs
              </div>
              <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                Attach correlated audit logs
              </div>
            </div>
            <TactileSwitch
              checked={options.includeDiagnosticLogs}
              onChange={(v) => updateOption({ includeDiagnosticLogs: v })}
              label="Include diagnostic logs"
            />
          </div>

          <div className="p-3 rounded-xl ft-well flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
                Include Stack Traces
              </div>
              <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                Pinpoint crashing source files
              </div>
            </div>
            <TactileSwitch
              checked={options.includeStackTraces}
              onChange={(v) => updateOption({ includeStackTraces: v })}
              label="Include stack traces"
            />
          </div>

          <div className="p-3 rounded-xl ft-well flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
                Include Record ID References
              </div>
              <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                IDs only — notes stay excluded
              </div>
            </div>
            <TactileSwitch
              checked={options.includeRecordReferences}
              onChange={(v) => updateOption({ includeRecordReferences: v })}
              label="Include record ID references"
            />
          </div>
        </div>

        {/* Editable Exact Payload Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="gemini-preview-textarea"
              className="font-bold text-[#111827] dark:text-[#F8FAFC]"
            >
              Prompt &amp; Diagnostic Preview (Editable)
            </label>
            <span className="font-mono-numbers text-xs text-[#6B7280] dark:text-[#94A3B8]">
              {effectivePrompt.length.toLocaleString()} chars
            </span>
          </div>
          <textarea
            id="gemini-preview-textarea"
            rows={10}
            value={effectivePrompt}
            onChange={(e) => {
              setCustomDraft(e.target.value);
              setIsUserEdited(true);
            }}
            className="ft-input w-full p-3.5 rounded-xl text-xs font-mono-numbers leading-relaxed resize-y"
          />
        </div>

        {/* Outcome & Fallback Instructions after pressing Continue to Gemini */}
        {stepState === 'ready_to_paste' && clipboardOutcome && (
          <div
            className={`p-4 rounded-xl border space-y-2.5 text-xs ${
              clipboardOutcome.copied
                ? 'bg-[#DCFCE7] dark:bg-[#16A34A]/20 border-[#16A34A]/40'
                : 'bg-[#FEF3C7] dark:bg-[#D97706]/20 border-[#D97706]/45'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {clipboardOutcome.copied ? (
                <Check className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div className="font-bold text-[#111827] dark:text-[#F8FAFC]">
                  {clipboardOutcome.copied
                    ? 'Diagnostic report copied to clipboard — ready for you to paste in Gemini'
                    : 'Automatic clipboard copy failed — use manual Copy or Download below'}
                </div>
                <p className="text-[#4B5563] dark:text-[#CBD5E1] leading-relaxed">
                  {clipboardOutcome.copied
                    ? 'Nothing has been submitted automatically. Paste the copied prompt into Google Gemini, review it, and press Send manually.'
                    : clipboardOutcome.error ||
                      'Select the preview text above or press Copy Fallback below, then paste it into Gemini.'}
                </p>
                {!clipboardOutcome.opened && (
                  <p className="text-[#D97706] dark:text-[#FBBF24] font-bold">
                    Browser popup blocker or embedded preview prevented opening a new tab automatically. Use the direct Gemini link below.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={OFFICIAL_GEMINI_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="ft-btn ft-btn-primary h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open gemini.google.com/app</span>
              </a>
              <Button variant="outline" size="sm" onClick={handleManualCopy}>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Again</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownloadTxt}>
                <Download className="w-3.5 h-3.5" />
                <span>Download .txt Fallback</span>
              </Button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#0B1F3B]/10 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleManualCopy}>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Only</span>
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownloadTxt}>
              <Download className="w-3.5 h-3.5" />
              <span>.txt</span>
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="gold"
              size="sm"
              disabled={!effectivePrompt.trim()}
              onClick={handleContinueToGemini}
              className="font-bold"
            >
              <Sparkles className="w-4 h-4" />
              <span>Continue to Gemini</span>
            </Button>
          </div>
        </div>
      </div>
    </ModalSheet>
  );
};
