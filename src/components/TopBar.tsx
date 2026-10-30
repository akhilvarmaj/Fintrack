import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Settings as SettingsIcon, Download, Sparkles, Check } from 'lucide-react';
import { CurrencyCode } from '../types/finance';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface TopBarProps {
  currentCurrency: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
  isPrivacyMode: boolean;
  onTogglePrivacy: () => void;
  onLockApp: () => void;
  onOpenSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentCurrency,
  onCurrencyChange,
  isPrivacyMode,
  onTogglePrivacy,
  onLockApp,
  onOpenSettings,
}) => {
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);
  const { isInstallable, install, isIOS } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  const currencies: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];

  return (
    <header className="sticky top-0 z-30 w-full bg-[#090D16]/90 backdrop-blur-xl border-b border-white/[0.06] px-4 py-3">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
        {/* Brand Zone */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 p-[1.5px] shadow-sm shadow-emerald-500/20">
            <div className="w-full h-full bg-[#090D16] rounded-[10px] flex items-center justify-center">
              <span className="font-display font-black text-sm bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                FF
              </span>
            </div>
          </div>
          <div>
            <span className="font-display font-bold text-base tracking-tight text-white flex items-center gap-1.5">
              FinFlow
              <span className="text-[10px] font-mono px-1.5 py-0.2 text-emerald-400 bg-emerald-500/10 rounded border border-emerald-500/20">
                PWA
              </span>
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* PWA Install Button if available */}
          {isInstallable && (
            <button
              onClick={install}
              className="btn-3d btn-3d-cyan px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-950 flex items-center gap-1 shrink-0"
              title="Install FinFlow to your home screen"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          {isIOS && (
            <button
              onClick={() => setShowIOSModal(true)}
              className="btn-3d btn-3d-obsidian px-2 py-1.5 rounded-lg text-[11px] font-semibold text-slate-300 flex items-center gap-1"
              title="Install on iOS"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">iOS App</span>
            </button>
          )}

          {/* Currency Switcher */}
          <div className="relative">
            <button
              onClick={() => setShowCurrencyDropdown(!showCurrencyDropdown)}
              className="h-8 px-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono font-semibold text-slate-200 hover:text-white hover:border-slate-700 transition flex items-center gap-1 active:scale-95"
            >
              <span>{currentCurrency}</span>
            </button>

            {showCurrencyDropdown && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowCurrencyDropdown(false)}
                />
                <div className="absolute right-0 mt-1.5 w-32 obsidian-card rounded-xl border border-slate-700 shadow-2xl py-1 z-50 animate-fadeIn">
                  {currencies.map((curr) => (
                    <button
                      key={curr}
                      onClick={() => {
                        onCurrencyChange(curr);
                        setShowCurrencyDropdown(false);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-mono flex items-center justify-between text-slate-300 hover:bg-white/[0.06] hover:text-white"
                    >
                      <span>{curr}</span>
                      {curr === currentCurrency && (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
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
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors border ${
              isPrivacyMode
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title={isPrivacyMode ? 'Privacy Mode Active (Balances Hidden)' : 'Hide Balances in Public'}
            aria-label="Toggle Privacy Mode"
          >
            {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>

          {/* Quick Lock Button */}
          <button
            onClick={onLockApp}
            className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:border-emerald-500/30 transition-colors"
            title="Lock FinFlow now"
            aria-label="Lock App"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>

          {/* Settings Trigger */}
          <button
            onClick={onOpenSettings}
            className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
            title="Settings & Backup"
            aria-label="Settings"
          >
            <SettingsIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* iOS Safari Installation Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm obsidian-card rounded-3xl p-6 border border-slate-700 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Install FinFlow on iPhone / iPad
            </h3>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Experience FinFlow as a fullscreen standalone native app with offline access:
            </p>
            <ol className="text-xs text-slate-300 space-y-2.5 mb-6 list-decimal list-inside bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
              <li>Tap the <strong className="text-white">Share</strong> button (box with arrow) in Safari.</li>
              <li>Scroll down in the action sheet.</li>
              <li>Tap <strong className="text-emerald-400">Add to Home Screen</strong>.</li>
            </ol>
            <button
              onClick={() => setShowIOSModal(false)}
              className="btn-3d btn-3d-obsidian w-full py-2.5 text-xs font-semibold text-white rounded-xl"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
