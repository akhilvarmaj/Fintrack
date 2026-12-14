import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Plus,
  Sun,
  Moon,
  Download,
  Check,
  Bug,
  ChevronDown,
  Search,
  Settings,
  Menu,
  ArrowLeft,
  Bell,
} from 'lucide-react';
import { CurrencyCode } from '../types/finance';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Button } from './ui/Primitives';
import { FinTrackLogo } from './ui/FinTrackLogo';

interface TopBarProps {
  pageTitle: string;
  isHome?: boolean;
  onBackHome?: () => void;
  onOpenMore?: () => void;
  onOpenIssues?: () => void;
  openIssuesCount?: number;
  currentCurrency: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
  isPrivacyMode: boolean;
  onTogglePrivacy: () => void;
  currentTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLockApp: () => void;
  onOpenSettings: () => void;
  onOpenQuickAdd: () => void;
  onOpenReportIssue?: () => void;
  onOpenCommandPalette?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  pageTitle,
  isHome = false,
  onBackHome,
  onOpenMore,
  onOpenIssues,
  openIssuesCount = 0,
  currentCurrency,
  onCurrencyChange,
  isPrivacyMode,
  onTogglePrivacy,
  currentTheme,
  onToggleTheme,
  onLockApp,
  onOpenSettings,
  onOpenQuickAdd,
  onOpenReportIssue,
  onOpenCommandPalette,
}) => {
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);
  const { isInstallable, install } = usePWAInstall();
  const currencies: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];

  return (
    <header className="sticky top-0 z-30 w-full bg-[#F4F6F9]/92 dark:bg-[#0A111F]/92 backdrop-blur-md border-b border-[#0B1F3B]/8 dark:border-white/10 px-4 sm:px-6 h-[54px] flex items-center justify-between gap-2">
      {/* Mobile Left Zone: Menu (Home) or Back Arrow (Sub-screens) */}
      <div className="flex items-center gap-2 lg:hidden shrink-0">
        {isHome ? (
          <button
            type="button"
            onClick={onOpenMore}
            aria-label="Open workspace menu"
            className="ft-btn w-10 h-10 rounded-xl text-[#111827] dark:text-[#F8FAFC] hover:bg-[#E8EDF4] dark:hover:bg-[#16233B] flex items-center justify-center"
          >
            <Menu className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onBackHome}
            aria-label="Back to Home"
            className="ft-btn w-10 h-10 rounded-xl text-[#111827] dark:text-[#F8FAFC] hover:bg-[#E8EDF4] dark:hover:bg-[#16233B] flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Mobile Center Brand / Page Title */}
      <div className="flex items-center justify-center lg:justify-start gap-2 min-w-0 flex-1 lg:flex-initial">
        {isHome ? (
          <div className="flex items-center gap-2 lg:hidden">
            <FinTrackLogo className="w-6 h-6" />
            <span className="font-display font-extrabold text-base text-[#0B1F3B] dark:text-[#F8FAFC] tracking-tight whitespace-nowrap">
              FinTrack
            </span>
          </div>
        ) : (
          <h1 className="lg:hidden text-base font-display font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
            {pageTitle}
          </h1>
        )}

        {/* Desktop Breadcrumb */}
        <span className="hidden lg:inline text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">
          FinTrack
        </span>
        <span className="hidden lg:inline text-[#0B1F3B]/25 dark:text-white/25" aria-hidden="true">
          /
        </span>
        <h1 className="hidden lg:block text-lg font-display font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
          {pageTitle}
        </h1>
      </div>

      {/* Right Zone */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="ft-btn lg:hidden w-9 h-9 rounded-xl text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#E8EDF4] dark:hover:bg-[#16233B] hidden sm:flex items-center justify-center"
            title="Search & Jump"
            aria-label="Open command menu"
          >
            <Search className="w-4 h-4" />
          </button>
        )}

        {isInstallable && (
          <button
            type="button"
            onClick={install}
            className="ft-btn ft-brutal-press hidden md:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl border border-[#0B1F3B]/14 dark:border-white/14 bg-[#FFFFFF] dark:bg-[#111B2E] text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] whitespace-nowrap"
            title="Install FinTrack App"
          >
            <Download className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
            <span>Install</span>
          </button>
        )}

        {/* Currency Selector (Desktop) */}
        <div className="relative hidden lg:block">
          <button
            type="button"
            onClick={() => setShowCurrencyDropdown((v) => !v)}
            className="ft-btn ft-brutal-press h-9 px-3 rounded-xl border border-[#0B1F3B]/14 dark:border-white/14 bg-[#FFFFFF] dark:bg-[#111B2E] text-xs font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC] inline-flex items-center gap-1 whitespace-nowrap"
            aria-label="Select currency"
          >
            <span>{currentCurrency}</span>
            <ChevronDown className="w-3 h-3 text-[#6B7280]" />
          </button>
          {showCurrencyDropdown && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowCurrencyDropdown(false)} />
              <div className="absolute right-0 mt-2 w-28 bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/14 dark:border-white/14 rounded-xl shadow-[0_12px_28px_rgba(11,31,59,0.18)] py-1 z-50">
                {currencies.map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => {
                      onCurrencyChange(curr);
                      setShowCurrencyDropdown(false);
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs font-mono-numbers font-bold flex items-center justify-between text-[#111827] dark:text-[#F8FAFC] hover:bg-[#0B1F3B] hover:text-white dark:hover:bg-[#C9A24E] dark:hover:text-[#0B1F3B]"
                  >
                    <span>{curr}</span>
                    {curr === currentCurrency && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Mobile Direct Utilities (Bell + Privacy + Settings Avatar) */}
        <button
          type="button"
          onClick={onTogglePrivacy}
          className={`ft-btn lg:hidden w-9 h-9 rounded-xl flex items-center justify-center ${
            isPrivacyMode
              ? 'bg-[#0B1F3B] text-white dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
              : 'text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#E8EDF4] dark:hover:bg-[#16233B]'
          }`}
          title={isPrivacyMode ? 'Show balances' : 'Hide balances'}
          aria-label="Toggle privacy mode"
        >
          {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>

        {onOpenIssues && (
          <button
            type="button"
            onClick={onOpenIssues}
            className="ft-btn lg:hidden w-9 h-9 rounded-xl text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#E8EDF4] dark:hover:bg-[#16233B] flex items-center justify-center relative"
            title="Diagnostics & Alerts"
            aria-label="Open Issue & Diagnostics Centre"
          >
            <Bell className="w-4.5 h-4.5" />
            {openIssuesCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#C9A24E] ring-2 ring-[#F4F6F9] dark:ring-[#0A111F]" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className="ft-btn lg:hidden w-9 h-9 rounded-full bg-[#0B1F3B] dark:bg-[#C9A24E] text-white dark:text-[#0B1F3B] text-xs font-extrabold flex items-center justify-center shadow-sm"
          title="Settings & Profile"
          aria-label="Open settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Desktop Recessed Neumorphic Utility Tray */}
        <div className="hidden lg:inline-flex items-center gap-1 ft-well rounded-xl p-1">
          <button
            type="button"
            onClick={onTogglePrivacy}
            className={`ft-btn w-8 h-8 rounded-lg flex items-center justify-center ${
              isPrivacyMode
                ? 'bg-[#0B1F3B] text-white dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
                : 'text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#0B1F3B] dark:hover:text-[#F8FAFC] hover:bg-[#FFFFFF] dark:hover:bg-[#111B2E]'
            }`}
            title={isPrivacyMode ? 'Show balances' : 'Hide balances'}
            aria-label="Toggle privacy mode"
          >
            {isPrivacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="ft-btn w-8 h-8 rounded-lg text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#0B1F3B] dark:hover:text-[#F8FAFC] hover:bg-[#FFFFFF] dark:hover:bg-[#111B2E] flex items-center justify-center"
            title={currentTheme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            aria-label="Toggle theme"
          >
            {currentTheme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#C9A24E]" />}
          </button>

          <button
            type="button"
            onClick={onLockApp}
            className="ft-btn w-8 h-8 rounded-lg text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#0B1F3B] dark:hover:text-[#F8FAFC] hover:bg-[#FFFFFF] dark:hover:bg-[#111B2E] flex items-center justify-center"
            title="Lock app"
            aria-label="Lock app"
          >
            <Lock className="w-4 h-4" />
          </button>

          {onOpenReportIssue && (
            <button
              type="button"
              onClick={onOpenReportIssue}
              className="ft-btn w-8 h-8 rounded-lg text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#DC2626] hover:bg-[#FFFFFF] dark:hover:bg-[#111B2E] flex items-center justify-center"
              title="Report an issue"
              aria-label="Report an issue"
            >
              <Bug className="w-4 h-4" />
            </button>
          )}
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={onOpenQuickAdd}
          className="hidden lg:inline-flex"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Add Entry</span>
        </Button>
      </div>
    </header>
  );
};
