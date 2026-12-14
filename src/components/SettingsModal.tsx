import React, { useState, useRef, useEffect } from 'react';
import {
  Lock,
  Download,
  Upload,
  FileSpreadsheet,
  Trash2,
  Coins,
  Check,
  Smartphone,
  Sun,
  Moon,
  AlertCircle,
  KeyRound,
  ShieldAlert,
  Wallet,
  RotateCcw,
  CalendarClock,
} from 'lucide-react';
import { AppSettings, CurrencyCode } from '../types/finance';
import {
  exportFullBackup,
  exportTransactionsCSV,
  wipeAllDataPermanently,
  validateBackupContent,
  applyBackupImportAsync,
  hasImportRollback,
  restoreImportRollbackAsync,
  rollbackLastMigration,
  BackupValidationReport,
  FinFlowDataBundle,
  KEYS,
} from '../utils/storage';
import { replaceAllVaultDocumentsInIDB } from '../utils/vaultDb';
import { formatCurrency, formatFileSize } from '../utils/formatters';
import { getTodayIST, WorkingDaysRule } from '../utils/dates';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Button, ConfirmDialog, ModalSheet } from './ui/Primitives';
import { SegmentedTabs, TactileSwitch } from './ui/InteractiveControls';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  dataBundle: FinFlowDataBundle;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onDataRestored: () => Promise<void> | void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  dataBundle,
  onUpdateSettings,
  onDataRestored,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [openingBalanceInput, setOpeningBalanceInput] = useState(
    settings.openingBalance !== undefined ? String(settings.openingBalance) : ''
  );
  const [openingDateInput, setOpeningDateInput] = useState(
    settings.openingBalanceDate || getTodayIST()
  );

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMessage, setPinMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');
  const [masterMessage, setMasterMessage] = useState<{ text: string; isError: boolean } | null>(
    null
  );

  const [importPreview, setImportPreview] = useState<BackupValidationReport | null>(null);
  const [isApplyingImport, setIsApplyingImport] = useState(false);

  const [confirmWipeOpen, setConfirmWipeOpen] = useState(false);
  const [confirmRollbackOpen, setConfirmRollbackOpen] = useState(false);

  const [banner, setBanner] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setOpeningBalanceInput(
      settings.openingBalance !== undefined ? String(settings.openingBalance) : ''
    );
    setOpeningDateInput(settings.openingBalanceDate || getTodayIST());
    setImportPreview(null);
    setBanner(null);
  }, [isOpen, settings.openingBalance, settings.openingBalanceDate]);

  const showBanner = (text: string, isError = false) => {
    setBanner({ text, isError });
  };

  const handleSaveOpeningBalance = (e: React.FormEvent) => {
    e.preventDefault();
    if (openingBalanceInput.trim() === '') {
      onUpdateSettings({ openingBalance: undefined, openingBalanceDate: undefined });
      showBanner('Opening balance cleared.');
      return;
    }
    const parsed = parseFloat(openingBalanceInput);
    if (!Number.isFinite(parsed)) {
      showBanner('Enter a valid numeric opening balance.', true);
      return;
    }
    onUpdateSettings({
      openingBalance: Math.round(parsed * 100) / 100,
      openingBalanceDate: openingDateInput || getTodayIST(),
    });
    showBanner('Opening balance updated and live cash reconciled.');
  };

  const handlePinChangeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setPinMessage({ text: 'PIN must be exactly 4 digits.', isError: true });
      return;
    }
    if (newPin !== confirmPin) {
      setPinMessage({ text: 'PIN confirmation does not match.', isError: true });
      return;
    }
    onUpdateSettings({ pin: newPin, isPinEnabled: true });
    setNewPin('');
    setConfirmPin('');
    setPinMessage({ text: '4-digit PIN updated.', isError: false });
  };

  const handleMasterPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMasterPassword.length < 4) {
      setMasterMessage({ text: 'Master password must be at least 4 characters.', isError: true });
      return;
    }
    if (newMasterPassword !== confirmMasterPassword) {
      setMasterMessage({ text: 'Password confirmation does not match.', isError: true });
      return;
    }
    onUpdateSettings({ masterPassword: newMasterPassword });
    setNewMasterPassword('');
    setConfirmMasterPassword('');
    setMasterMessage({ text: 'Master recovery password updated.', isError: false });
  };

  const handleExportBackup = async () => {
    const payload = await exportFullBackup();
    onUpdateSettings({ lastBackupDate: payload.exportedAt });
    showBanner(
      `Exported ${payload.integrity.counts.transactions} transactions and ${payload.integrity.counts.vault} vault files.`
    );
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || '');
      const report = validateBackupContent(content, dataBundle);
      setImportPreview(report);
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleApplyImport = async (mode: 'merge' | 'replace') => {
    if (!importPreview) return;
    setIsApplyingImport(true);
    try {
      const result = await applyBackupImportAsync(importPreview, dataBundle, mode);
      if (result.success) {
        await onDataRestored();
        setImportPreview(null);
        showBanner(
          mode === 'merge'
            ? `Merged backup (${result.summary?.addedCounts.transactions || 0} new transactions, ${result.summary?.skippedDuplicates || 0} duplicates skipped).`
            : 'Backup restored cleanly in Replace mode.'
        );
      } else {
        showBanner(result.error || 'Import failed; previous data preserved.', true);
      }
    } finally {
      setIsApplyingImport(false);
    }
  };

  const handleRollbackImport = async () => {
    const res = await restoreImportRollbackAsync();
    setConfirmRollbackOpen(false);
    if (res.success) {
      await onDataRestored();
      showBanner('Rolled back to pre-import snapshot.');
    } else {
      showBanner(res.error || 'Rollback unavailable.', true);
    }
  };

  const handleRollbackMigration = async () => {
    const res = rollbackLastMigration();
    if (res.success) {
      await onDataRestored();
      showBanner('Restored pre-migration snapshot.');
    } else {
      showBanner(res.error || 'No pre-migration snapshot found.', true);
    }
  };

  const handleWipeAllConfirmed = async () => {
    wipeAllDataPermanently();
    await replaceAllVaultDocumentsInIDB([]);
    setConfirmWipeOpen(false);
    await onDataRestored();
    showBanner('All financial records and documents cleared.');
  };

  const canRollbackImport = typeof window !== 'undefined' && hasImportRollback();
  const hasMigrationSnap =
    typeof window !== 'undefined' && localStorage.getItem(KEYS.PRE_MIGRATION_SNAPSHOT) !== null;

  const monthlyOverrides = settings.openingBalances
    ? Object.entries(settings.openingBalances).sort(([a], [b]) => a.localeCompare(b))
    : [];

  return (
    <>
      <ModalSheet
        isOpen={isOpen}
        onClose={onClose}
        title="Settings, Opening Balance & Backups"
        subtitle="Accounting preferences, security, JSON validation & recovery"
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-6">
          {banner && (
            <div
              className={`p-3 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 border ${
                banner.isError
                  ? 'bg-[#FEE2E2] dark:bg-[#DC2626]/15 border-[#DC2626] text-[#DC2626] dark:text-[#FB7185]'
                  : 'bg-[#DCFCE7] dark:bg-[#16A34A]/20 border-[#16A34A]/40 text-[#15803D] dark:text-[#4ADE80]'
              }`}
            >
              {banner.isError ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <Check className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
          )}

          {/* 1. Opening Balance */}
          <section className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4B5563] dark:text-[#CBD5E1] flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#C9A24E]" />
              <span>Opening Cash Balance</span>
            </h3>
            <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1] leading-relaxed">
              Available Cash = Opening Balance + Inflows − Outflows.
            </p>
            <form onSubmit={handleSaveOpeningBalance} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="number"
                step="any"
                value={openingBalanceInput}
                onChange={(e) => setOpeningBalanceInput(e.target.value)}
                placeholder="e.g. 25000"
                className="ft-input h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
              <input
                type="date"
                value={openingDateInput}
                onChange={(e) => setOpeningDateInput(e.target.value)}
                className="ft-input h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
              <Button type="submit" variant="primary" size="sm" className="h-10">
                Save Opening Balance
              </Button>
            </form>

            {monthlyOverrides.length > 0 && (
              <div className="ft-well rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <span className="font-bold text-[#111827] dark:text-[#F8FAFC] block">
                    Monthly Opening Anchors Imported
                  </span>
                  <span className="text-[#4B5563] dark:text-[#CBD5E1] font-mono-numbers">
                    {monthlyOverrides
                      .map(([mk, val]) => `${mk}: ${formatCurrency(val, settings.currency, { notation: settings.numberNotation })}`)
                      .join(' · ')}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onUpdateSettings({ openingBalances: undefined });
                    showBanner('Monthly opening balance anchors cleared.');
                  }}
                >
                  Clear Anchors
                </Button>
              </div>
            )}
          </section>

          {/* 2. Working Days & Currency */}
          <section className="space-y-3 pt-4 border-t border-[#0B1F3B]/10 dark:border-white/10">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4B5563] dark:text-[#CBD5E1] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#C9A24E]" />
              <span>Salary Working-Day Rule &amp; Formatting</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
                  Working Week
                </span>
                <SegmentedTabs
                  fullWidth
                  size="sm"
                  value={settings.workingDaysRule || 'mon_sat'}
                  onChange={(val) => onUpdateSettings({ workingDaysRule: val as WorkingDaysRule })}
                  options={[
                    { value: 'mon_sat', label: 'Mon–Sat' },
                    { value: 'mon_fri', label: 'Mon–Fri' },
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
                  Number Grouping
                </span>
                <SegmentedTabs
                  fullWidth
                  size="sm"
                  value={settings.numberNotation}
                  onChange={(val) => onUpdateSettings({ numberNotation: val as 'indian' | 'standard' })}
                  options={[
                    { value: 'indian', label: 'Indian (Lakh)' },
                    { value: 'standard', label: 'Standard (K/M)' },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
                Primary Currency
              </span>
              <SegmentedTabs
                fullWidth
                size="sm"
                value={settings.currency}
                onChange={(val) => onUpdateSettings({ currency: val as CurrencyCode })}
                options={[
                  { value: 'INR', label: '₹ INR' },
                  { value: 'USD', label: '$ USD' },
                  { value: 'EUR', label: '€ EUR' },
                  { value: 'GBP', label: '£ GBP' },
                ]}
              />
            </div>
          </section>

          {/* 3. Theme */}
          <section className="space-y-3 pt-4 border-t border-[#0B1F3B]/10 dark:border-white/10">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4B5563] dark:text-[#CBD5E1] flex items-center gap-2">
              <Sun className="w-4 h-4 text-[#C9A24E]" />
              <span>Appearance</span>
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`ft-btn ft-brutal-press p-3 rounded-xl border text-left flex items-center gap-3 ${
                  settings.theme === 'light'
                    ? 'border-[#0B1F3B] bg-[#0B1F3B] text-white'
                    : 'border-[#0B1F3B]/14 dark:border-white/12 bg-[#EDF1F7] dark:bg-[#16233B] text-[#111827] dark:text-[#F8FAFC]'
                }`}
              >
                <Sun className={`w-4 h-4 ${settings.theme === 'light' ? 'text-[#C9A24E]' : 'text-[#D97706] dark:text-[#FBBF24]'}`} />
                <div>
                  <div className="text-sm font-bold">Light</div>
                  <div className={`text-xs ${settings.theme === 'light' ? 'text-white/80' : 'text-[#6B7280] dark:text-[#94A3B8]'}`}>
                    Porcelain &amp; Navy
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`ft-btn ft-brutal-press p-3 rounded-xl border text-left flex items-center gap-3 ${
                  settings.theme === 'dark'
                    ? 'border-[#C9A24E] bg-[#C9A24E] text-[#0B1F3B]'
                    : 'border-[#0B1F3B]/14 dark:border-white/12 bg-[#EDF1F7] dark:bg-[#16233B] text-[#111827] dark:text-[#F8FAFC]'
                }`}
              >
                <Moon className={`w-4 h-4 ${settings.theme === 'dark' ? 'text-[#0B1F3B]' : 'text-[#0B1F3B] dark:text-[#D4AF5A]'}`} />
                <div>
                  <div className="text-sm font-bold">Dark</div>
                  <div className={`text-xs ${settings.theme === 'dark' ? 'text-[#0B1F3B]/80' : 'text-[#6B7280] dark:text-[#94A3B8]'}`}>
                    Midnight &amp; Gold
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* 4. Backup & Validated Import */}
          <section className="space-y-3 pt-4 border-t border-[#0B1F3B]/10 dark:border-white/10">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4B5563] dark:text-[#CBD5E1] flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
              <span>JSON Backup &amp; Import</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                className="ft-btn ft-brutal-press p-3 rounded-xl border border-[#0B1F3B]/14 dark:border-white/12 bg-[#EDF1F7] dark:bg-[#16233B] hover:bg-[#0B1F3B] hover:text-white flex items-center gap-2.5 text-left group"
              >
                <Download className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80] group-hover:text-[#C9A24E] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC] group-hover:text-white">
                    Export Full JSON
                  </div>
                  <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] group-hover:text-white/75">Data + Vault</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="ft-btn ft-brutal-press p-3 rounded-xl border border-[#0B1F3B]/14 dark:border-white/12 bg-[#EDF1F7] dark:bg-[#16233B] hover:bg-[#0B1F3B] hover:text-white flex items-center gap-2.5 text-left group"
              >
                <Upload className="w-4 h-4 text-[#C9A24E] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC] group-hover:text-white">
                    Import &amp; Validate
                  </div>
                  <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] group-hover:text-white/75">Preview first</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = exportTransactionsCSV();
                  if (res.success) showBanner(`Exported ${res.count} transactions to CSV.`);
                  else showBanner('No transactions to export.', true);
                }}
                className="ft-btn ft-brutal-press p-3 rounded-xl border border-[#0B1F3B]/14 dark:border-white/12 bg-[#EDF1F7] dark:bg-[#16233B] hover:bg-[#0B1F3B] hover:text-white flex items-center gap-2.5 text-left group"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80] group-hover:text-[#C9A24E] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC] group-hover:text-white">
                    Export CSV
                  </div>
                  <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] group-hover:text-white/75">Ledger rows</div>
                </div>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="hidden"
              />
            </div>

            {importPreview && (
              <div className="p-4 rounded-xl ft-well space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
                    Backup Validation Preview (v{importPreview.backupVersion})
                  </span>
                  <span
                    className={`text-xs font-extrabold ${
                      importPreview.isCompatible ? 'text-[#16A34A] dark:text-[#4ADE80]' : 'text-[#DC2626] dark:text-[#FB7185]'
                    }`}
                  >
                    {importPreview.isCompatible ? 'Valid & Compatible' : 'Validation Failed'}
                  </span>
                </div>

                {importPreview.errors.length > 0 && (
                  <ul className="text-xs text-[#DC2626] dark:text-[#FB7185] space-y-1 list-disc list-inside font-semibold">
                    {importPreview.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}

                {importPreview.integrityPreview && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Transactions</span>
                      <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                        {importPreview.integrityPreview.counts.transactions}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Loans / Debts</span>
                      <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                        {importPreview.integrityPreview.counts.loans} /{' '}
                        {importPreview.integrityPreview.counts.debts}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Vault Docs</span>
                      <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                        {importPreview.integrityPreview.counts.vault} (
                        {formatFileSize(importPreview.integrityPreview.vaultBytesTotal)})
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Cash Balance</span>
                      <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                        {formatCurrency(
                          importPreview.integrityPreview.availableCash,
                          settings.currency,
                          { notation: settings.numberNotation }
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Overlapping IDs</span>
                      <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                        {importPreview.duplicateIdsWithExisting.length}
                      </span>
                    </div>
                    {importPreview.sanitizedData?.settings?.openingBalances && (
                      <div>
                        <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Monthly Anchors</span>
                        <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                          {Object.keys(importPreview.sanitizedData.settings.openingBalances).length} months
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {importPreview.sanitizedData?.settings?.isPinEnabled && (
                  <div className="text-xs text-[#0B1F3B] dark:text-[#D4AF5A] font-bold">
                    Note: This backup has 4-digit PIN lock enabled. Choosing Replace restores that PIN preference.
                  </div>
                )}

                {importPreview.warnings.length > 0 && (
                  <div className="text-xs text-[#D97706] dark:text-[#FBBF24] space-y-0.5 max-h-20 overflow-y-auto">
                    {importPreview.warnings.slice(0, 5).map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}

                {importPreview.isCompatible && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isApplyingImport}
                      onClick={() => handleApplyImport('merge')}
                    >
                      Merge (Skip Duplicates)
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isApplyingImport}
                      onClick={() => handleApplyImport('replace')}
                    >
                      Replace Current Data
                    </Button>
                  </div>
                )}
              </div>
            )}

            {(canRollbackImport || hasMigrationSnap) && (
              <div className="flex flex-wrap gap-2">
                {canRollbackImport && (
                  <Button variant="outline" size="sm" onClick={() => setConfirmRollbackOpen(true)}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Rollback Last Import</span>
                  </Button>
                )}
                {hasMigrationSnap && (
                  <Button variant="outline" size="sm" onClick={handleRollbackMigration}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Pre-Migration Snapshot</span>
                  </Button>
                )}
              </div>
            )}
          </section>

          {/* 5. PIN & Master Recovery */}
          <section className="space-y-3 pt-4 border-t border-[#0B1F3B]/10 dark:border-white/10">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4B5563] dark:text-[#CBD5E1] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#C9A24E]" />
                  <span>4-Digit PIN Lock</span>
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] mt-0.5">
                  Require PIN when launching FinTrack
                </p>
              </div>
              <TactileSwitch
                checked={settings.isPinEnabled}
                onChange={(checked) => onUpdateSettings({ isPinEnabled: checked })}
              />
            </div>

            {settings.isPinEnabled && (
              <form onSubmit={handlePinChangeSubmit} className="space-y-2.5">
                {pinMessage && (
                  <div
                    className={`text-xs font-bold ${
                      pinMessage.isError ? 'text-[#DC2626] dark:text-[#FB7185]' : 'text-[#16A34A] dark:text-[#4ADE80]'
                    }`}
                  >
                    {pinMessage.text}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="password"
                    maxLength={4}
                    inputMode="numeric"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="New PIN"
                    className="ft-input h-10 px-3 rounded-xl text-sm font-mono-numbers text-center"
                  />
                  <input
                    type="password"
                    maxLength={4}
                    inputMode="numeric"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="Confirm PIN"
                    className="ft-input h-10 px-3 rounded-xl text-sm font-mono-numbers text-center"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={newPin.length !== 4 || confirmPin.length !== 4}
                    className="h-10"
                  >
                    Save PIN
                  </Button>
                </div>
              </form>
            )}

            <form onSubmit={handleMasterPasswordSubmit} className="space-y-2.5 pt-2">
              <div className="text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                <span>Master Recovery Password (for Forgotten PIN)</span>
              </div>
              {masterMessage && (
                <div
                  className={`text-xs font-bold ${
                    masterMessage.isError ? 'text-[#DC2626] dark:text-[#FB7185]' : 'text-[#16A34A] dark:text-[#4ADE80]'
                  }`}
                >
                  {masterMessage.text}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="password"
                  value={newMasterPassword}
                  onChange={(e) => setNewMasterPassword(e.target.value)}
                  placeholder="New password"
                  className="ft-input h-10 px-3 rounded-xl text-xs"
                />
                <input
                  type="password"
                  value={confirmMasterPassword}
                  onChange={(e) => setConfirmMasterPassword(e.target.value)}
                  placeholder="Confirm"
                  className="ft-input h-10 px-3 rounded-xl text-xs"
                />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={!newMasterPassword || !confirmMasterPassword}
                  className="h-10"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Save</span>
                </Button>
              </div>
            </form>
          </section>

          {/* 6. PWA & Danger Zone */}
          <section className="space-y-3 pt-4 border-t border-[#0B1F3B]/10 dark:border-white/10">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#4B5563] dark:text-[#CBD5E1] font-medium flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#C9A24E]" />
                <span>PWA Status: {isInstalled ? 'Installed' : 'Browser'}</span>
              </span>
              {isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="text-xs font-bold text-[#0B1F3B] dark:text-[#D4AF5A] hover:underline cursor-pointer"
                >
                  Install App
                </button>
              )}
            </div>

            <Button
              variant="destructive"
              size="md"
              onClick={() => setConfirmWipeOpen(true)}
              className="w-full"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear All Stored Records</span>
            </Button>
          </section>
        </div>
      </ModalSheet>

      <ConfirmDialog
        isOpen={confirmRollbackOpen}
        title="Rollback Last Import?"
        message="This will restore all transactions, loans, recurring schedules, and Vault files to their state right before the last backup import."
        confirmLabel="Rollback"
        destructive={false}
        onConfirm={handleRollbackImport}
        onCancel={() => setConfirmRollbackOpen(false)}
      />

      <ConfirmDialog
        isOpen={confirmWipeOpen}
        title="Clear All Data Permanently?"
        message="This permanently removes all transactions, loans, debts, businesses, bills, notes, and Vault documents from this device. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Clear All Data"
        destructive={true}
        onConfirm={handleWipeAllConfirmed}
        onCancel={() => setConfirmWipeOpen(false)}
      />
    </>
  );
};
