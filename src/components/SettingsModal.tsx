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
import { ConfirmDialog, ModalSheet } from './ui/Primitives';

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

  // Opening Balance state
  const [openingBalanceInput, setOpeningBalanceInput] = useState(
    settings.openingBalance !== undefined ? String(settings.openingBalance) : ''
  );
  const [openingDateInput, setOpeningDateInput] = useState(
    settings.openingBalanceDate || getTodayIST()
  );

  // PIN change state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMessage, setPinMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Master recovery password state
  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');
  const [masterMessage, setMasterMessage] = useState<{ text: string; isError: boolean } | null>(
    null
  );

  // Import validation preview state
  const [importPreview, setImportPreview] = useState<BackupValidationReport | null>(null);
  const [isApplyingImport, setIsApplyingImport] = useState(false);

  // Confirm dialogs
  const [confirmWipeOpen, setConfirmWipeOpen] = useState(false);
  const [confirmRollbackOpen, setConfirmRollbackOpen] = useState(false);

  // Status banner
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
              className={`p-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2 border ${
                banner.isError
                  ? 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-[#DC5555]'
                  : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-[#159A72]'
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
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] dark:text-slate-400 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#172B4D] dark:text-blue-400" />
              <span>Opening Cash Balance</span>
            </h3>
            <p className="text-xs text-[#667085] dark:text-slate-400 leading-relaxed">
              Available Cash Balance = Opening Balance + Cash Inflows - Cash Outflows. Can be positive, zero, or negative.
            </p>
            <form onSubmit={handleSaveOpeningBalance} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="number"
                step="any"
                value={openingBalanceInput}
                onChange={(e) => setOpeningBalanceInput(e.target.value)}
                placeholder="e.g. 25000"
                className="h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
              />
              <input
                type="date"
                value={openingDateInput}
                onChange={(e) => setOpeningDateInput(e.target.value)}
                className="h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white focus:outline-none"
              />
              <button
                type="submit"
                className="ft-btn ft-btn-primary h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold"
              >
                Save Opening Balance
              </button>
            </form>
          </section>

          {/* 2. Working Days & Currency */}
          <section className="space-y-3 pt-4 border-t border-[#E7EBF0] dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] dark:text-slate-400 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#3B82F6]" />
              <span>Salary Working-Day Rule & Formatting</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1">
                  Working Week
                </label>
                <select
                  value={settings.workingDaysRule || 'mon_sat'}
                  onChange={(e) =>
                    onUpdateSettings({ workingDaysRule: e.target.value as WorkingDaysRule })
                  }
                  className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-[#172033] dark:text-white"
                >
                  <option value="mon_sat">Mon–Sat (Sunday off)</option>
                  <option value="mon_fri">Mon–Fri (Sat & Sun off)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1">
                  Currency
                </label>
                <select
                  value={settings.currency}
                  onChange={(e) => onUpdateSettings({ currency: e.target.value as CurrencyCode })}
                  className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-[#172033] dark:text-white"
                >
                  <option value="INR">₹ INR</option>
                  <option value="USD">$ USD</option>
                  <option value="EUR">€ EUR</option>
                  <option value="GBP">£ GBP</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1">
                  Grouping
                </label>
                <select
                  value={settings.numberNotation}
                  onChange={(e) =>
                    onUpdateSettings({ numberNotation: e.target.value as 'indian' | 'standard' })
                  }
                  className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-[#172033] dark:text-white"
                >
                  <option value="indian">Indian (Lakh / Cr)</option>
                  <option value="standard">Standard (K / M)</option>
                </select>
              </div>
            </div>
          </section>

          {/* 3. Theme */}
          <section className="space-y-3 pt-4 border-t border-[#E7EBF0] dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] dark:text-slate-400 flex items-center gap-2">
              <Sun className="w-4 h-4 text-[#D99A32]" />
              <span>Appearance</span>
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                  settings.theme === 'light'
                    ? 'border-[#172B4D] bg-blue-50/40 dark:bg-blue-500/10'
                    : 'border-[#E7EBF0] dark:border-slate-700'
                }`}
              >
                <Sun className="w-4 h-4 text-[#D99A32]" />
                <div>
                  <div className="text-sm font-semibold text-[#172033] dark:text-white">Light</div>
                  <div className="text-xs text-[#667085]">Crisp neutral slate</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                  settings.theme === 'dark'
                    ? 'border-[#3B82F6] bg-blue-50/40 dark:bg-blue-500/15'
                    : 'border-[#E7EBF0] dark:border-slate-700'
                }`}
              >
                <Moon className="w-4 h-4 text-[#3B82F6]" />
                <div>
                  <div className="text-sm font-semibold text-[#172033] dark:text-white">Dark</div>
                  <div className="text-xs text-[#667085]">Deep fintech slate</div>
                </div>
              </button>
            </div>
          </section>

          {/* 4. Backup & Validated Import */}
          <section className="space-y-3 pt-4 border-t border-[#E7EBF0] dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] dark:text-slate-400 flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#159A72]" />
              <span>Data Protection, JSON Backup & Import Preview</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                className="p-3 rounded-xl border border-[#E7EBF0] dark:border-slate-700 hover:bg-[#F6F8FB] dark:hover:bg-slate-800 flex items-center gap-2.5 text-left"
              >
                <Download className="w-4 h-4 text-[#159A72] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#172033] dark:text-white">
                    Export Full JSON
                  </div>
                  <div className="text-[11px] text-[#667085]">All data + Vault files</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-3 rounded-xl border border-[#E7EBF0] dark:border-slate-700 hover:bg-[#F6F8FB] dark:hover:bg-slate-800 flex items-center gap-2.5 text-left"
              >
                <Upload className="w-4 h-4 text-[#3B82F6] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#172033] dark:text-white">
                    Import & Validate
                  </div>
                  <div className="text-[11px] text-[#667085]">Preview before apply</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = exportTransactionsCSV();
                  if (res.success) showBanner(`Exported ${res.count} transactions to CSV.`);
                  else showBanner('No transactions to export.', true);
                }}
                className="p-3 rounded-xl border border-[#E7EBF0] dark:border-slate-700 hover:bg-[#F6F8FB] dark:hover:bg-slate-800 flex items-center gap-2.5 text-left"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#159A72] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#172033] dark:text-white">
                    Export CSV
                  </div>
                  <div className="text-[11px] text-[#667085]">Transactions ledger</div>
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
              <div className="p-4 rounded-xl bg-[#F6F8FB] dark:bg-slate-800/70 border border-[#E7EBF0] dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#172033] dark:text-white">
                    Backup Validation Preview (v{importPreview.backupVersion})
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      importPreview.isCompatible ? 'text-[#159A72]' : 'text-[#DC5555]'
                    }`}
                  >
                    {importPreview.isCompatible ? 'Valid & Compatible' : 'Validation Failed'}
                  </span>
                </div>

                {importPreview.errors.length > 0 && (
                  <ul className="text-xs text-[#DC5555] space-y-1 list-disc list-inside">
                    {importPreview.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}

                {importPreview.integrityPreview && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-[#667085] block">Transactions</span>
                      <span className="font-mono-numbers font-semibold text-[#172033] dark:text-white">
                        {importPreview.integrityPreview.counts.transactions}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#667085] block">Loans / Debts</span>
                      <span className="font-mono-numbers font-semibold text-[#172033] dark:text-white">
                        {importPreview.integrityPreview.counts.loans} /{' '}
                        {importPreview.integrityPreview.counts.debts}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#667085] block">Vault Docs</span>
                      <span className="font-mono-numbers font-semibold text-[#172033] dark:text-white">
                        {importPreview.integrityPreview.counts.vault} (
                        {formatFileSize(importPreview.integrityPreview.vaultBytesTotal)})
                      </span>
                    </div>
                    <div>
                      <span className="text-[#667085] block">Cash Balance</span>
                      <span className="font-mono-numbers font-semibold text-[#172033] dark:text-white">
                        {formatCurrency(
                          importPreview.integrityPreview.availableCash,
                          settings.currency,
                          { notation: settings.numberNotation }
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#667085] block">Overlapping IDs</span>
                      <span className="font-mono-numbers font-semibold text-[#172033] dark:text-white">
                        {importPreview.duplicateIdsWithExisting.length}
                      </span>
                    </div>
                  </div>
                )}

                {importPreview.warnings.length > 0 && (
                  <div className="text-[11px] text-[#D99A32] space-y-0.5 max-h-20 overflow-y-auto">
                    {importPreview.warnings.slice(0, 5).map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}

                {importPreview.isCompatible && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={isApplyingImport}
                      onClick={() => handleApplyImport('merge')}
                      className="ft-btn ft-btn-primary h-10 rounded-xl text-xs font-semibold"
                    >
                      Merge (Skip Duplicates)
                    </button>
                    <button
                      type="button"
                      disabled={isApplyingImport}
                      onClick={() => handleApplyImport('replace')}
                      className="h-10 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      Replace Current Data
                    </button>
                  </div>
                )}
              </div>
            )}

            {(canRollbackImport || hasMigrationSnap) && (
              <div className="flex flex-wrap gap-2">
                {canRollbackImport && (
                  <button
                    type="button"
                    onClick={() => setConfirmRollbackOpen(true)}
                    className="h-9 px-3 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs font-medium text-[#172033] dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Rollback Last Import</span>
                  </button>
                )}
                {hasMigrationSnap && (
                  <button
                    type="button"
                    onClick={handleRollbackMigration}
                    className="h-9 px-3 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs font-medium text-[#172033] dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Pre-Migration Snapshot</span>
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 5. PIN & Master Recovery */}
          <section className="space-y-3 pt-4 border-t border-[#E7EBF0] dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#667085] dark:text-slate-400 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#172B4D] dark:text-blue-400" />
                  <span>4-Digit PIN Lock</span>
                </h3>
                <p className="text-xs text-[#667085] dark:text-slate-400 mt-0.5">
                  Require PIN when launching FinTrack
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.isPinEnabled}
                  onChange={(e) => onUpdateSettings({ isPinEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-300 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#172B4D] dark:peer-checked:bg-[#3B82F6]" />
              </label>
            </div>

            {settings.isPinEnabled && (
              <form onSubmit={handlePinChangeSubmit} className="space-y-2.5">
                {pinMessage && (
                  <div
                    className={`text-xs font-medium ${
                      pinMessage.isError ? 'text-[#DC5555]' : 'text-[#159A72]'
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
                    className="h-10 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-center text-[#172033] dark:text-white"
                  />
                  <input
                    type="password"
                    maxLength={4}
                    inputMode="numeric"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="Confirm PIN"
                    className="h-10 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-center text-[#172033] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={newPin.length !== 4 || confirmPin.length !== 4}
                    className="ft-btn ft-btn-primary h-10 rounded-xl text-xs font-semibold disabled:opacity-50"
                  >
                    Save PIN
                  </button>
                </div>
              </form>
            )}

            <form onSubmit={handleMasterPasswordSubmit} className="space-y-2.5 pt-2">
              <div className="text-xs font-medium text-[#667085] dark:text-slate-400 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-[#159A72]" />
                <span>Master Recovery Password (for Forgotten PIN)</span>
              </div>
              {masterMessage && (
                <div
                  className={`text-xs font-medium ${
                    masterMessage.isError ? 'text-[#DC5555]' : 'text-[#159A72]'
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
                  className="h-10 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-xs text-[#172033] dark:text-white"
                />
                <input
                  type="password"
                  value={confirmMasterPassword}
                  onChange={(e) => setConfirmMasterPassword(e.target.value)}
                  placeholder="Confirm"
                  className="h-10 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-xs text-[#172033] dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!newMasterPassword || !confirmMasterPassword}
                  className="h-10 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs font-semibold text-[#172033] dark:text-slate-200 disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </form>
          </section>

          {/* 6. PWA & Danger Zone */}
          <section className="space-y-3 pt-4 border-t border-[#E7EBF0] dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#667085] dark:text-slate-400 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#3B82F6]" />
                <span>PWA Status: {isInstalled ? 'Installed' : 'Browser'}</span>
              </span>
              {isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="text-xs font-semibold text-[#3B82F6] hover:underline"
                >
                  Install App
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setConfirmWipeOpen(true)}
              className="w-full h-11 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50/70 dark:bg-red-500/10 text-xs sm:text-sm font-semibold text-[#DC5555] flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear All Stored Records</span>
            </button>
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
