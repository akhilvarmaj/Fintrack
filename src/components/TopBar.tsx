import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Settings as SettingsIcon,
  Plus,
  Sun,
  Moon,
  Download,
  Check,
} from 'lucide-react';
import { CurrencyCode } from '../types/finance';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface TopBarProps {
  pageTitle: string;
  currentCurrency: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
  isPrivacyMode: boolean;
  onTogglePrivacy: () => void;
  currentTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLockApp: () => void;
  onOpenSettings: () => void;
  onOpenQuickAdd: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  pageTitle,
  currentCurrency,
  onCurrencyChange,
  isPrivacyMode,
  onTogglePrivacy,
  currentTheme,
  onToggleTheme,
  onLockApp,
  onOpenSettings,
  onOpenQuickAdd,
}) => {
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);
  const { isInstallable, install } = usePWAInstall();
  const currencies: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-[#E7EBF0] dark:border-slate-800 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
      {/* Zone 1: Brand on mobile + Context title */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="lg:hidden font-display font-bold text-lg tracking-tight text-[#172B4D] dark:text-white whitespace-nowrap shrink-0">
          FinTrack
        </span>
        <span className="lg:hidden text-[#E7EBF0] dark:text-slate-700" aria-hidden="true">
          /
        </span>
        <h1 className="text-sm sm:text-base font-semibold text-[#172033] dark:text-slate-100 truncate">
          {pageTitle}
        </h1>
      </div>

      {/* Zone 2 & 3: Utility controls & primary desktop action */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {isInstallable && (
          <button
            type="button"
            onClick={install}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            title="Install FinTrack App"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowCurrencyDropdown((v) => !v)}
            className="h-9 px-2.5 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-xs font-mono-numbers font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            aria-label="Select currency"
          >
            {currentCurrency}
          </button>
          {showCurrencyDropdown && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowCurrencyDropdown(false)} />
              <div className="absolute right-0 mt-1.5 w-32 bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-700 rounded-xl shadow-lg py-1 z-50">
                {currencies.map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => {
                      onCurrencyChange(curr);
                      setShowCurrencyDropdown(false);
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-mono-numbers font-medium flex items-center justify-between text-[#172033] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
                  >
                    <span>{curr}</span>
                    {curr === currentCurrency && <Check className="w-3.5 h-3.5 text-[#159A72]" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePrivacy}
          className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
            isPrivacyMode
              ? 'border-[#D99A32] bg-amber-50 dark:bg-amber-500/10 text-[#D99A32]'
              : 'border-[#E7EBF0] dark:border-slate-700 text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
          }`}
          title={isPrivacyMode ? 'Show balances' : 'Hide balances'}
          aria-label="Toggle privacy mode"
        >
          {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="w-9 h-9 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
          title={currentTheme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          aria-label="Toggle theme"
        >
          {currentTheme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onLockApp}
          className="w-9 h-9 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
          title="Lock app"
          aria-label="Lock app"
        >
          <Lock className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="lg:hidden w-9 h-9 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
          title="Settings & Backup"
          aria-label="Open settings"
        >
          <SettingsIcon className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="hidden sm:inline-flex ft-btn ft-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Transaction</span>
        </button>
      </div>
    </header>
  );
};
