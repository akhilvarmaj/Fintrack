import React, { useState, useRef } from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  Download,
  Upload,
  FileSpreadsheet,
  RefreshCw,
  Coins,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Check,
} from 'lucide-react';
import { AppSettings, CurrencyCode } from '../types/finance';
import { exportFullBackup, importFullBackup, exportTransactionsCSV, resetToSeedDemo } from '../utils/storage';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onDataRestored: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onDataRestored,
}) => {
  if (!isOpen) return null;

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // PIN change state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMessage, setPinMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Status message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handlePinChangeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setPinMessage({ text: 'PIN must be exactly 4 numeric digits', isError: true });
      return;
    }
    if (newPin !== confirmPin) {
      setPinMessage({ text: 'PINs do not match', isError: true });
      return;
    }

    onUpdateSettings({ pin: newPin, isPinEnabled: true });
    setNewPin('');
    setConfirmPin('');
    setPinMessage({ text: '4-digit PIN updated successfully!', isError: false });
    showToast('Security PIN updated');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = importFullBackup(content);
      if (res.success) {
        showToast('Data restored successfully!');
        onDataRestored();
      } else {
        alert(res.error || 'Failed to restore backup.');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleResetDemo = () => {
    if (window.confirm('Reset all financial records back to realistic demo data?')) {
      resetToSeedDemo();
      showToast('Restored demo records');
      onDataRestored();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
      <div className="w-full max-w-lg obsidian-card rounded-t-3xl sm:rounded-3xl border border-white/[0.09] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-slideUp">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-bold font-display text-white">Settings & Vault</h2>
              <p className="text-[11px] text-slate-400">Security, backup & formatting</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {toastMessage && (
          <div className="mx-5 mt-3 p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <Check className="w-4 h-4" />
            {toastMessage}
          </div>
        )}

        {/* Content */}
        <div className="p-5 overflow-y-auto no-scrollbar space-y-5">
          {/* Section 1: Data Vault & Local Backup */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              Local Storage & Folder Export
            </h3>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Export your entire database to your local files or restore an existing backup on any
              device.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={exportFullBackup}
                className="btn-3d btn-3d-obsidian p-3 rounded-2xl flex items-center gap-2.5 text-left text-xs font-semibold text-white border border-white/[0.08]"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <span className="block">Export Backup</span>
                  <span className="text-[10px] text-slate-400 font-normal">Save JSON to folder</span>
                </div>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="btn-3d btn-3d-obsidian p-3 rounded-2xl flex items-center gap-2.5 text-left text-xs font-semibold text-white border border-white/[0.08]"
              >
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <span className="block">Restore Backup</span>
                  <span className="text-[10px] text-slate-400 font-normal">Import from JSON file</span>
                </div>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={exportTransactionsCSV}
                className="p-3 rounded-2xl bg-slate-900/60 border border-white/[0.05] flex items-center gap-2.5 text-left text-xs font-semibold text-slate-300 hover:text-white"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <span className="block">Export CSV Table</span>
                  <span className="text-[10px] text-slate-500 font-normal">Excel / Sheets spreadsheet</span>
                </div>
              </button>

              <button
                onClick={handleResetDemo}
                className="p-3 rounded-2xl bg-slate-900/60 border border-white/[0.05] flex items-center gap-2.5 text-left text-xs font-semibold text-slate-300 hover:text-white"
              >
                <RefreshCw className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <span className="block">Reset Demo Data</span>
                  <span className="text-[10px] text-slate-500 font-normal">Restore seed records</span>
                </div>
              </button>
            </div>
          </div>

          {/* Section 2: Currency & Number Notation */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-emerald-400" />
              Currency & Number Format
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Currency</label>
                <select
                  value={settings.currency}
                  onChange={(e) => onUpdateSettings({ currency: e.target.value as CurrencyCode })}
                  className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.08] rounded-xl text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="INR">Indian Rupee (₹ INR)</option>
                  <option value="USD">US Dollar ($ USD)</option>
                  <option value="EUR">Euro (€ EUR)</option>
                  <option value="GBP">British Pound (£ GBP)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Number Grouping</label>
                <select
                  value={settings.numberNotation}
                  onChange={(e) =>
                    onUpdateSettings({ numberNotation: e.target.value as 'indian' | 'standard' })
                  }
                  className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.08] rounded-xl text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="indian">Indian (₹ Lakh / ₹ Crore)</option>
                  <option value="standard">Standard (K / Million / Billion)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: 4-digit PIN Passcode */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-violet-400" />
                4-Digit PIN Security
              </h3>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.isPinEnabled}
                  onChange={(e) => onUpdateSettings({ isPinEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            {settings.isPinEnabled && (
              <form onSubmit={handlePinChangeSubmit} className="space-y-2.5 pt-1">
                {pinMessage && (
                  <div
                    className={`p-2.5 rounded-xl text-xs ${
                      pinMessage.isError
                        ? 'bg-rose-500/10 border border-rose-500/30 text-rose-400'
                        : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                    }`}
                  >
                    {pinMessage.text}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">New 4-digit PIN</label>
                    <input
                      type="password"
                      maxLength={4}
                      inputMode="numeric"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.08] rounded-xl text-xs font-mono tracking-widest text-white text-center focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Confirm PIN</label>
                    <input
                      type="password"
                      maxLength={4}
                      inputMode="numeric"
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.08] rounded-xl text-xs font-mono tracking-widest text-white text-center focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={newPin.length !== 4 || confirmPin.length !== 4}
                  className="btn-3d btn-3d-violet w-full py-2.5 rounded-xl text-xs font-bold text-white disabled:opacity-40"
                >
                  Update Passcode
                </button>
              </form>
            )}
          </div>

          {/* Section 4: Progressive Web App Status */}
          <div className="p-3.5 rounded-2xl bg-slate-900/50 border border-white/[0.05] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
                PWA Status
              </span>
              <span className="font-mono text-emerald-400 font-semibold">
                {isInstalled ? 'Standalone Mode' : 'Browser App'}
              </span>
            </div>

            {isInstallable && (
              <button
                onClick={install}
                className="btn-3d btn-3d-cyan w-full py-2.5 rounded-xl text-xs font-bold text-slate-950 flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Install FinFlow to Device</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
