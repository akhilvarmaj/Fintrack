import React from 'react';
import {
  CalendarClock,
  Landmark,
  BarChart3,
  Calendar,
  StickyNote,
  FolderLock,
  Settings as SettingsIcon,
  ChevronRight,
  Bug,
  ShieldAlert,
  HandCoins,
  Briefcase,
  Sparkles,
} from 'lucide-react';
import { AppTab } from './BottomNavBar';
import { StaggerItem, StaggerList } from './ui/MotionPrimitives';

interface MoreHubViewProps {
  onNavigate: (tab: AppTab) => void;
  onOpenSettings: () => void;
  onOpenReportIssue?: () => void;
  onOpenWelcomeTour?: () => void;
  counts: {
    urgentBills: number;
    activeDebts: number;
    notesOpen: number;
    vaultDocs: number;
    openIssues?: number;
  };
}

export const MoreHubView: React.FC<MoreHubViewProps> = ({
  onNavigate,
  onOpenSettings,
  onOpenReportIssue,
  onOpenWelcomeTour,
  counts,
}) => {
  const modules: Array<{
    key: AppTab;
    label: string;
    meta?: string;
    icon: React.ReactNode;
    tileClass: string;
  }> = [
    {
      key: 'reports',
      label: 'Analytics',
      meta: 'Trends & categories',
      icon: <BarChart3 className="w-5 h-5 text-white" />,
      tileClass: 'bg-[#0B1F3B]',
    },
    {
      key: 'lending',
      label: 'Loans & Lending',
      meta: 'Lent & interest',
      icon: <HandCoins className="w-5 h-5 text-[#0B1F3B]" />,
      tileClass: 'bg-[#C9A24E]',
    },
    {
      key: 'debts',
      label: 'Borrowed Money',
      meta: counts.activeDebts > 0 ? `${counts.activeDebts} active` : 'My loans',
      icon: <Landmark className="w-5 h-5 text-[#0B1F3B] dark:text-[#C9A24E]" />,
      tileClass: 'ft-well',
    },
    {
      key: 'bills',
      label: 'Recurring',
      meta: counts.urgentBills > 0 ? `${counts.urgentBills} due` : 'Salary & bills',
      icon: <CalendarClock className="w-5 h-5 text-[#0B1F3B] dark:text-[#C9A24E]" />,
      tileClass: 'ft-well',
    },
    {
      key: 'business',
      label: 'Business',
      meta: 'Capital & dividends',
      icon: <Briefcase className="w-5 h-5 text-[#0B1F3B] dark:text-[#C9A24E]" />,
      tileClass: 'ft-well',
    },
    {
      key: 'calendar',
      label: 'Calendar',
      meta: 'Daily ledger',
      icon: <Calendar className="w-5 h-5 text-[#0B1F3B] dark:text-[#C9A24E]" />,
      tileClass: 'ft-well',
    },
    {
      key: 'notes',
      label: 'Notes',
      meta: counts.notesOpen > 0 ? `${counts.notesOpen} open` : 'Follow-ups',
      icon: <StickyNote className="w-5 h-5 text-[#B45309] dark:text-[#D4AF5A]" />,
      tileClass: 'ft-well',
    },
    {
      key: 'vault',
      label: 'Document Vault',
      meta: `${counts.vaultDocs} files`,
      icon: <FolderLock className="w-5 h-5 text-[#0B1F3B] dark:text-[#F8FAFC]" />,
      tileClass: 'ft-well',
    },
  ];

  const utilityRows: Array<{
    label: string;
    meta?: string;
    icon: React.ReactNode;
    tileClass: string;
    onClick: () => void;
  }> = [
    ...(onOpenWelcomeTour
      ? [
          {
            label: 'FinGold Showcase & Tour',
            meta: 'Interactive card & feature overview',
            icon: <Sparkles className="w-4.5 h-4.5 text-[#0B1F3B]" />,
            tileClass: 'bg-[#C9A24E]',
            onClick: onOpenWelcomeTour,
          },
        ]
      : []),
    {
      label: 'Settings & Backups',
      meta: 'JSON, PIN, Currency',
      icon: <SettingsIcon className="w-4.5 h-4.5 text-[#0B1F3B] dark:text-[#F8FAFC]" />,
      tileClass: 'ft-well',
      onClick: onOpenSettings,
    },
    {
      label: 'Issue Centre',
      meta:
        counts.openIssues && counts.openIssues > 0
          ? `${counts.openIssues} open`
          : 'Diagnostics & Gemini',
      icon: <ShieldAlert className="w-4.5 h-4.5 text-[#16A34A] dark:text-[#4ADE80]" />,
      tileClass: 'ft-well',
      onClick: () => onNavigate('issues'),
    },
    ...(onOpenReportIssue
      ? [
          {
            label: 'Report an Issue',
            meta: 'Quick feedback',
            icon: <Bug className="w-4.5 h-4.5 text-[#DC2626] dark:text-[#FB7185]" />,
            tileClass: 'bg-[#FEE2E2] dark:bg-[#DC2626]/20',
            onClick: onOpenReportIssue,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] px-1 mb-3">
          Workspace Modules
        </h2>
        <StaggerList className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {modules.map((item, idx) => (
            <StaggerItem key={item.key} index={idx}>
              <button
                type="button"
                onClick={() => onNavigate(item.key)}
                className="ft-btn ft-card ft-brutal-press w-full rounded-2xl p-4 text-left flex flex-col justify-between min-h-[112px]"
              >
                <div className={`w-10 h-10 rounded-xl ${item.tileClass} flex items-center justify-center`}>
                  {item.icon}
                </div>
                <div className="mt-3 min-w-0">
                  <div className="text-sm font-display font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
                    {item.label}
                  </div>
                  <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate mt-0.5">
                    {item.meta}
                  </div>
                </div>
              </button>
            </StaggerItem>
          ))}
        </StaggerList>
      </div>

      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] px-1 mb-3">
          Preferences &amp; Support
        </h2>
        <div className="ft-card rounded-2xl divide-y divide-[#0B1F3B]/8 dark:divide-white/8 overflow-hidden">
          {utilityRows.map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={row.onClick}
              className="ft-btn w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-[#F4F6F9] dark:hover:bg-[#16233B]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl ${row.tileClass} flex items-center justify-center shrink-0`}>
                  {row.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                    {row.label}
                  </div>
                  {row.meta && (
                    <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate">
                      {row.meta}
                    </div>
                  )}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
