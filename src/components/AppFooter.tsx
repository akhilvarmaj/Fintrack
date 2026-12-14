import React from 'react';
import { Download, Eye, EyeOff, Settings as SettingsIcon } from 'lucide-react';
import { AppTab } from './BottomNavBar';

interface AppFooterProps {
  onNavigate: (tab: AppTab) => void;
  onExportBackup: () => void;
  onOpenSettings: () => void;
  onOpenReportIssue?: () => void;
  isPrivacyMode: boolean;
  onTogglePrivacy: () => void;
  transactionCount: number;
  vaultCount: number;
}

export const AppFooter: React.FC<AppFooterProps> = ({
  onNavigate,
  onExportBackup,
  onOpenSettings,
  isPrivacyMode,
  onTogglePrivacy,
  transactionCount,
  vaultCount,
}) => (
  <footer className="hidden lg:block mt-10 border-t border-[#0B1F3B]/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#0D1626]">
    <div className="max-w-[1280px] mx-auto px-6 py-3.5 flex items-center justify-between gap-4 text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">
      <div className="flex items-center gap-3">
        <span className="font-display font-bold text-[#0B1F3B] dark:text-[#F8FAFC]">FinTrack</span>
        <span>·</span>
        <span className="font-mono-numbers">{transactionCount} entries</span>
        <span>·</span>
        <span className="font-mono-numbers">{vaultCount} vault files</span>
        <span>·</span>
        <button
          type="button"
          onClick={() => onNavigate('issues')}
          className="font-semibold hover:text-[#0B1F3B] dark:hover:text-[#C9A24E] transition-colors"
        >
          Diagnostics
        </button>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onExportBackup}
          className="inline-flex items-center gap-1.5 font-semibold hover:text-[#0B1F3B] dark:hover:text-[#C9A24E] transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export JSON</span>
        </button>
        <button
          type="button"
          onClick={onTogglePrivacy}
          className="inline-flex items-center gap-1.5 font-semibold hover:text-[#0B1F3B] dark:hover:text-[#C9A24E] transition-colors"
        >
          {isPrivacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{isPrivacyMode ? 'Masked' : 'Privacy'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 font-semibold hover:text-[#0B1F3B] dark:hover:text-[#C9A24E] transition-colors"
        >
          <SettingsIcon className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>
      </div>
    </div>
  </footer>
);
