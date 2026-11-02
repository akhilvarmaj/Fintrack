import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Settings as SettingsIcon, Download, Sparkles, Check, Sun, Moon } from 'lucide-react';
import { CurrencyCode } from '../types/finance';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface TopBarProps {
  currentCurrency: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
  isPrivacyMode: boolean;
  onTogglePrivacy: () => void;
  currentTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLockApp: () => void;
  onOpenSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentCurrency,
  onCurrencyChange,
  isPrivacyMode,
  onTogglePrivacy,
  currentTheme,
  onToggleTheme,
  onLockApp,
  onOpenSettings,
}) => {
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);
  const { isInstallable, install, isIOS } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  const currencies: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-xl border-b border-slate-200 dark:border-white/[0.08] px-4 py-3 transition-colors shadow-xs">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
        {/* Brand Zone with Bespoke Logo Mark */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl overflow-hidden shadow-md shadow-emerald-600/20 shrink-0 border border-emerald-500/30">
            <img src="/icon.svg" alt="FinFlow Logo" className="w-full h-full object-cover" />
          </div>
          <div>
            <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
              FinFlow
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 rounded-md border border-emerald-200 dark:border-emerald-500/20">
                PRO
              </span>
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Theme Toggle (Sun/Moon) */}
          <button
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-amber-400 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            title={currentTheme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            aria-label="Toggle Theme"
          >
            {currentTheme === 'light' ? (
              <Moon className="w-4 h-4 text-slate-700" />
            ) : (
              <Sun className="w-4 h-4 text-amber-400" />
            )}
          </button>

          {/* PWA Install Button if available */}
          {isInstallable && (
            <button
              onClick={install}
              className="btn-3d btn-3d-cyan px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
              title="Install FinFlow to your home screen"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          {isIOS && (
            <button
              onClick={() => setShowIOSModal(true)}
              className="btn-3d btn-3d-neutral px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1"
              title="Install on iOS"
            >
              <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <span className="hidden sm:inline">iOS App</span>
            </button>
          )}

          {/* Currency Switcher */}
          <div className="relative">
            <button
              onClick={() => setShowCurrencyDropdown(!showCurrencyDropdown)}
              className="h-9 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition flex items-center gap-1"
            >
              <span>{currentCurrency}</span>
            </button>

            {showCurrencyDropdown && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowCurrencyDropdown(false)}
                />
                <div className="absolute right-0 mt-2 w-36 app-card rounded-2xl shadow-xl py-1.5 z-50">
                  {currencies.map((curr) => (
                    <button
                      key={curr}
                      onClick={() => {
                        onCurrencyChange(curr);
                        setShowCurrencyDropdown(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-mono font-semibold flex items-center justify-between text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span>{curr}</span>
                      {curr === currentCurrency && (
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Privacy Shield Button */}
          <button
            onClick={onTogglePrivacy}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition border ${
              isPrivacyMode
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
            title={isPrivacyMode ? 'Privacy Mode Active (Balances Hidden)' : 'Hide Balances in Public'}
            aria-label="Toggle Privacy Mode"
          >
            {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>

          {/* Quick Lock Button */}
          <button
            onClick={onLockApp}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition"
            title="Lock FinFlow now"
            aria-label="Lock App"
          >
            <Lock className="w-4 h-4" />
          </button>

          {/* Settings Trigger */}
          <button
            onClick={onOpenSettings}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition"
            title="Settings & Backup"
            aria-label="Settings"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* iOS Installation Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-cyan-500" />
              Install FinFlow on iPhone / iPad
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
              Experience FinFlow as a fullscreen standalone native app with offline access:
            </p>
            <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2.5 mb-6 list-decimal list-inside bg-slate-100 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <li>Tap the <strong className="text-slate-900 dark:text-white">Share</strong> button in Safari.</li>
              <li>Scroll down in the action sheet.</li>
              <li>Tap <strong className="text-emerald-600 dark:text-emerald-400">Add to Home Screen</strong>.</li>
            </ol>
            <button
              onClick={() => setShowIOSModal(false)}
              className="btn-3d btn-3d-neutral w-full py-2.5 text-xs font-bold rounded-xl"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
