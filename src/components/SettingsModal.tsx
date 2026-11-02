import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  ShieldCheck,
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
} from 'lucide-react';
import { AppSettings, CurrencyCode } from '../types/finance';
import {
  exportFullBackup,
  importFullBackup,
  exportTransactionsCSV,
  wipeAllDataPermanently,
  resetToSeedDemo,
} from '../utils/storage';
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
  // Lock body scroll to prevent page shift / jumping when modal is opened
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // PIN change state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMessage, setPinMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Master recovery password state
  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');
  const [masterMessage, setMasterMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Status message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handlePinChangeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setPinMessage({ text: 'PIN must be exactly 4 numeric digits (e.g. 5821)', isError: true });
      return;
    }
    if (newPin !== confirmPin) {
      setPinMessage({ text: 'PINs do not match. Please re-enter identical 4 digits', isError: true });
      return;
    }

    onUpdateSettings({ pin: newPin, isPinEnabled: true });
    setNewPin('');
    setConfirmPin('');
    setPinMessage({ text: `Passcode successfully updated to ${newPin}!`, isError: false });
    showToast('PIN passcode updated successfully!');
  };

  const handleMasterPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMasterPassword.length < 4) {
      setMasterMessage({ text: 'Master Password must be at least 4 characters long', isError: true });
      return;
    }
    if (newMasterPassword !== confirmMasterPassword) {
      setMasterMessage({ text: 'Passwords do not match. Please re-enter identical password', isError: true });
      return;
    }

    onUpdateSettings({ masterPassword: newMasterPassword });
    setNewMasterPassword('');
    setConfirmMasterPassword('');
    setMasterMessage({ text: 'Master Emergency Password updated successfully!', isError: false });
    showToast('Master Recovery Password saved!');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      const res = await importFullBackup(content);
      if (res.success) {
        showToast(res.summary || 'Data restored successfully!');
        onDataRestored();
      } else {
        alert(res.error || 'Failed to restore backup.');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleWipeAll = () => {
    if (
      window.confirm(
        'Are you sure you want to PERMANENTLY WIPE all demo transactions, bills, loans, and notes? This will give you a clean empty app.'
      )
    ) {
      wipeAllDataPermanently();
      showToast('All demo data permanently wiped!');
      onDataRestored();
    }
  };

  const handleResetDemo = () => {
    if (window.confirm('Load sample demo records for testing?')) {
      resetToSeedDemo();
      showToast('Loaded demo records');
      onDataRestored();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-lg app-card rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white">
                Settings & Vault
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Security, backup & formatting</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {toastMessage && (
          <div className="mx-6 mt-3 p-3 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 text-xs sm:text-sm font-semibold flex items-center gap-2 border border-emerald-200 dark:border-emerald-500/30">
            <Check className="w-4 h-4" />
            {toastMessage}
          </div>
        )}

        {/* Content */}
        <div className="p-6 overflow-y-auto no-scrollbar space-y-6">
          {/* Section 0: Theme Preference (Light vs Dark) */}
          <div className="space-y-3">
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-500" />
              Appearance Theme
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition ${
                  settings.theme === 'light'
                    ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300 font-bold'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                  <Sun className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">Light Theme</div>
                  <div className="text-xs text-slate-500">Crisp white & high contrast</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition ${
                  settings.theme === 'dark'
                    ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300 font-bold'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-slate-800 text-cyan-400 flex items-center justify-center">
                  <Moon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">Dark Theme</div>
                  <div className="text-xs text-slate-500">Deep midnight obsidian</div>
                </div>
              </button>
            </div>
          </div>

          {/* Section 1: 4-digit PIN Passcode Update */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-violet-500" />
                  4-Digit PIN Security
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Current PIN: <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{settings.pin}</span>
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.isPinEnabled}
                  onChange={(e) => onUpdateSettings({ isPinEnabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {settings.isPinEnabled && (
              <form onSubmit={handlePinChangeSubmit} className="space-y-3 pt-2">
                {pinMessage && (
                  <div
                    className={`p-3 rounded-xl text-xs sm:text-sm flex items-center gap-2 ${
                      pinMessage.isError
                        ? 'bg-rose-50 border border-rose-200 text-rose-600'
                        : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                    }`}
                  >
                    {pinMessage.isError ? <AlertCircle className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                    <span>{pinMessage.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      New 4-Digit PIN
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      inputMode="numeric"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="e.g. 5821"
                      className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-mono font-bold tracking-widest text-slate-900 dark:text-white text-center focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Confirm PIN
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      inputMode="numeric"
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="e.g. 5821"
                      className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-mono font-bold tracking-widest text-slate-900 dark:text-white text-center focus:outline-none focus:border-violet-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={newPin.length !== 4 || confirmPin.length !== 4}
                  className="btn-3d btn-3d-violet w-full py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Update & Save New PIN</span>
                </button>
              </form>
            )}
          </div>

          {/* Section 1B: Master Recovery Password */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-emerald-500" />
                Master Emergency Recovery Password
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                If you ever forget your 4-digit PIN, use this master password on the lock screen to instantly gain access. Current: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{settings.masterPassword ? '••••••••' : 'admin (Default)'}</span>
              </p>
            </div>

            <form onSubmit={handleMasterPasswordSubmit} className="space-y-3 pt-1">
              {masterMessage && (
                <div
                  className={`p-3 rounded-xl text-xs sm:text-sm flex items-center gap-2 ${
                    masterMessage.isError
                      ? 'bg-rose-50 border border-rose-200 text-rose-600'
                      : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                  }`}
                >
                  {masterMessage.isError ? <AlertCircle className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                  <span>{masterMessage.text}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    New Master Password
                  </label>
                  <input
                    type="password"
                    value={newMasterPassword}
                    onChange={(e) => setNewMasterPassword(e.target.value)}
                    placeholder="Min 4 characters"
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    value={confirmMasterPassword}
                    onChange={(e) => setConfirmMasterPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!newMasterPassword || !confirmMasterPassword}
                className="btn-3d btn-3d-emerald w-full py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                <span>Save Master Recovery Password</span>
              </button>
            </form>
          </div>

          {/* Section 2: Data Wipe & Clean Slate */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-rose-500" />
              Data Wipeout & Blank Slate
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Permanently wipe all demo transactions, loans, and bills so your app starts 100% clean.
              Wiped data will NEVER return on refresh.
            </p>

            <button
              type="button"
              onClick={handleWipeAll}
              className="w-full py-3 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>Wipe All Demo Data Permanently</span>
            </button>
          </div>

          {/* Section 3: Data Vault & Local Backup */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Download className="w-4 h-4 text-cyan-600" />
              Local Storage & Folder Export
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={exportFullBackup}
                className="btn-3d btn-3d-neutral p-3.5 rounded-2xl flex items-center gap-3 text-left"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <span className="block text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Export JSON Backup
                  </span>
                  <span className="text-xs text-slate-500">Save file to device folder</span>
                </div>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="btn-3d btn-3d-neutral p-3.5 rounded-2xl flex items-center gap-3 text-left"
              >
                <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <span className="block text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Restore Backup
                  </span>
                  <span className="text-xs text-slate-500">Import saved JSON file</span>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={exportTransactionsCSV}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center gap-3 text-left text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900"
              >
                <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <span className="block font-bold">Export CSV Spreadsheet</span>
                  <span className="text-xs text-slate-500 font-normal">Excel / Google Sheets</span>
                </div>
              </button>

              <button
                onClick={handleResetDemo}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center gap-3 text-left text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900"
              >
                <Coins className="w-5 h-5 text-amber-500 shrink-0" />
                <div>
                  <span className="block font-bold">Load Sample Demo Data</span>
                  <span className="text-xs text-slate-500 font-normal">For testing & review</span>
                </div>
              </button>
            </div>
          </div>

          {/* Section 4: Currency & Number Notation */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Coins className="w-4 h-4 text-emerald-600" />
              Currency & Number Format
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Currency
                </label>
                <select
                  value={settings.currency}
                  onChange={(e) => onUpdateSettings({ currency: e.target.value as CurrencyCode })}
                  className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none"
                >
                  <option value="INR">Indian Rupee (₹ INR)</option>
                  <option value="USD">US Dollar ($ USD)</option>
                  <option value="EUR">Euro (€ EUR)</option>
                  <option value="GBP">British Pound (£ GBP)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Number Grouping
                </label>
                <select
                  value={settings.numberNotation}
                  onChange={(e) =>
                    onUpdateSettings({ numberNotation: e.target.value as 'indian' | 'standard' })
                  }
                  className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none"
                >
                  <option value="indian">Indian (₹ Lakh / ₹ Crore)</option>
                  <option value="standard">Standard (K / Million / Billion)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 5: Android APK & PWA Native Installation */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-800 dark:text-slate-200 flex items-center gap-2 font-bold">
                <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Android Installation & APK
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded-md font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                {isInstalled ? 'Installed as App' : 'WebAPK Ready'}
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <strong>Native Android WebAPK:</strong> Android (via Chrome, Brave, Samsung Internet) automatically packages FinFlow into an official native Android app (WebAPK) that sits in your app launcher with full offline storage and no browser address bar.
            </p>

            {isInstallable ? (
              <button
                onClick={install}
                className="btn-3d btn-3d-emerald w-full py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Install Native App Now</span>
              </button>
            ) : (
              <div className="bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                <span className="font-bold text-slate-900 dark:text-white block">
                  To Install on Android Phone:
                </span>
                <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400">
                  <li>Open FinFlow in Chrome or your mobile browser.</li>
                  <li>Tap the browser menu (<strong>⋮</strong> three dots at top-right).</li>
                  <li>Tap <strong className="text-emerald-600 dark:text-emerald-400">"Install app"</strong> or <strong className="text-emerald-600 dark:text-emerald-400">"Add to Home Screen"</strong>.</li>
                  <li>Android will generate the app icon in your home screen and app drawer.</li>
                </ol>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                Want a standalone <strong className="text-slate-800 dark:text-slate-200">.apk</strong> file for sideloading or Play Store?
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Visit <strong className="text-cyan-600 dark:text-cyan-400">PWABuilder.com</strong>, paste the app URL, and click "Package for Android" to download a compiled signed <code className="bg-slate-200 dark:bg-slate-700 px-1 py-0.5 rounded text-[10px]">.apk</code> file.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
