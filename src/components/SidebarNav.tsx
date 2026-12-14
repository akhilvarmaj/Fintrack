import React, { useId } from 'react';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  HandCoins,
  Briefcase,
  CalendarClock,
  Landmark,
  BarChart3,
  Calendar,
  StickyNote,
  FolderLock,
  Settings as SettingsIcon,
  Plus,
  ShieldAlert,
  Bug,
  Search,
  Sparkles,
} from 'lucide-react';
import { AppTab } from './BottomNavBar';
import { Button } from './ui/Primitives';
import { FinTrackLogo } from './ui/FinTrackLogo';

interface SidebarNavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  onOpenSettings: () => void;
  onOpenReportIssue?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenWelcomeTour?: () => void;
  urgentDueCount?: number;
  openIssuesCount?: number;
}

export const FinTrackBrandMark: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <div
    className={`${className} rounded-xl bg-[#0B1F3B] border border-[#0B1F3B] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(11,31,59,0.22)]`}
    aria-hidden="true"
  >
    <FinTrackLogo tone="light" className="w-5.5 h-5.5" />
  </div>
);

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onTabChange,
  onOpenQuickAdd,
  onOpenSettings,
  onOpenReportIssue,
  onOpenCommandPalette,
  onOpenWelcomeTour,
  urgentDueCount = 0,
  openIssuesCount = 0,
}) => {
  const navId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const treasuryItems: Array<{ key: AppTab; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: 'Home', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'transactions', label: 'Transactions', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { key: 'reports', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4" /> },
  ];

  const commitmentsItems: Array<{
    key: AppTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      key: 'bills',
      label: 'Recurring',
      icon: <CalendarClock className="w-4 h-4" />,
      badge: urgentDueCount > 0 ? urgentDueCount : undefined,
    },
    { key: 'lending', label: 'Loans & Lending', icon: <HandCoins className="w-4 h-4" /> },
    { key: 'debts', label: 'Borrowed Money', icon: <Landmark className="w-4 h-4" /> },
    { key: 'business', label: 'Business', icon: <Briefcase className="w-4 h-4" /> },
  ];

  const operationsItems: Array<{
    key: AppTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { key: 'notes', label: 'Notes', icon: <StickyNote className="w-4 h-4" /> },
    { key: 'vault', label: 'Document Vault', icon: <FolderLock className="w-4 h-4" /> },
    {
      key: 'issues',
      label: 'Issue Centre',
      icon: <ShieldAlert className="w-4 h-4" />,
      badge: openIssuesCount > 0 ? openIssuesCount : undefined,
    },
  ];

  const renderNavItem = (item: {
    key: AppTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }) => {
    const active = activeTab === item.key;
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => onTabChange(item.key)}
        className={`ft-btn relative w-full flex items-center justify-between gap-2 px-3 h-10 rounded-xl text-[13.5px] whitespace-nowrap ${
          active
            ? 'text-white dark:text-[#0B1F3B] font-bold'
            : 'text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#EDF1F7] dark:hover:bg-[#16233B] hover:text-[#111827] dark:hover:text-[#F8FAFC] font-medium'
        }`}
      >
        {active && (
          <motion.span
            layoutId={`sidebar-pill-${navId}`}
            transition={{ type: 'spring', stiffness: 480, damping: 34 }}
            className="absolute inset-0 rounded-xl bg-[#0B1F3B] dark:bg-[#C9A24E] shadow-[0_3px_10px_rgba(11,31,59,0.22)]"
            aria-hidden="true"
          />
        )}
        <span className="relative z-10 flex items-center gap-2.5 min-w-0">
          <span
            className={
              active
                ? 'text-[#C9A24E] dark:text-[#0B1F3B]'
                : 'text-[#6B7280] dark:text-[#94A3B8]'
            }
          >
            {item.icon}
          </span>
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge !== undefined && (
          <span
            className={`relative z-10 text-xs font-mono-numbers font-bold ${
              active ? 'text-[#C9A24E] dark:text-[#0B1F3B]' : 'text-[#0B1F3B] dark:text-[#C9A24E]'
            }`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#0B1F3B]/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#0D1626] min-h-screen sticky top-0 h-screen">
      <div className="h-[54px] px-4 flex items-center justify-between border-b border-[#0B1F3B]/8 dark:border-white/10">
        <button
          type="button"
          onClick={() => onTabChange('overview')}
          className="flex items-center gap-2.5 text-left"
        >
          <FinTrackBrandMark />
          <span className="font-display font-extrabold text-lg tracking-tight text-[#0B1F3B] dark:text-[#F8FAFC] whitespace-nowrap">
            FinTrack
          </span>
        </button>
        <span className="text-[11px] font-mono-numbers font-semibold text-[#6B7280] dark:text-[#94A3B8]">
          IST
        </span>
      </div>

      <div className="p-3.5 space-y-2.5">
        <Button
          variant="gold"
          size="md"
          onClick={onOpenQuickAdd}
          className="w-full justify-center rounded-2xl"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Transaction</span>
        </Button>

        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="ft-btn ft-well w-full h-10 px-3 rounded-xl text-xs font-medium text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#111827] dark:hover:text-[#F8FAFC] flex items-center justify-between"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span>Quick jump...</span>
            </span>
            <span className="font-mono-numbers text-xs font-bold text-[#0B1F3B] dark:text-[#C9A24E]">⌘K</span>
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 space-y-5 overflow-y-auto no-scrollbar pb-4" aria-label="Workspace navigation">
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
            Treasury
          </div>
          {treasuryItems.map(renderNavItem)}
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
            Commitments &amp; Capital
          </div>
          {commitmentsItems.map(renderNavItem)}
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
            Records &amp; Operations
          </div>
          {operationsItems.map(renderNavItem)}
        </div>
      </nav>

      <div className="p-3 border-t border-[#0B1F3B]/8 dark:border-white/10 space-y-1">
        {onOpenWelcomeTour && (
          <button
            type="button"
            onClick={onOpenWelcomeTour}
            className="ft-btn w-full flex items-center gap-2.5 px-3 h-9 rounded-xl text-[13px] font-medium text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#EDF1F7] dark:hover:bg-[#16233B] hover:text-[#111827] dark:hover:text-[#F8FAFC]"
          >
            <Sparkles className="w-4 h-4 text-[#C9A24E]" />
            <span>FinGold Card &amp; Tour</span>
          </button>
        )}
        {onOpenReportIssue && (
          <button
            type="button"
            onClick={onOpenReportIssue}
            className="ft-btn w-full flex items-center gap-2.5 px-3 h-9 rounded-xl text-[13px] font-medium text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#EDF1F7] dark:hover:bg-[#16233B] hover:text-[#111827] dark:hover:text-[#F8FAFC]"
          >
            <Bug className="w-4 h-4 text-[#DC2626] dark:text-[#FB7185]" />
            <span>Report an Issue</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenSettings}
          className="ft-btn w-full flex items-center gap-2.5 px-3 h-9 rounded-xl text-[13px] font-medium text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#EDF1F7] dark:hover:bg-[#16233B] hover:text-[#111827] dark:hover:text-[#F8FAFC]"
        >
          <SettingsIcon className="w-4 h-4 text-[#6B7280] dark:text-[#94A3B8]" />
          <span>Settings &amp; Backups</span>
        </button>
      </div>
    </aside>
  );
};
