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
} from 'lucide-react';
import { AppTab } from './BottomNavBar';

interface MoreHubViewProps {
  onNavigate: (tab: AppTab) => void;
  onOpenSettings: () => void;
  counts: {
    urgentBills: number;
    activeDebts: number;
    notesOpen: number;
    vaultDocs: number;
  };
}

export const MoreHubView: React.FC<MoreHubViewProps> = ({
  onNavigate,
  onOpenSettings,
  counts,
}) => {
  const sections: Array<{
    title: string;
    items: Array<{
      key?: AppTab;
      label: string;
      description: string;
      icon: React.ReactNode;
      meta?: string;
      onClick: () => void;
    }>;
  }> = [
    {
      title: 'Cashflow & Commitments',
      items: [
        {
          key: 'bills',
          label: 'Salary & Bills',
          description: 'Salary period tracking, last working day, recurring bills',
          icon: <CalendarClock className="w-5 h-5 text-[#172B4D] dark:text-blue-400" />,
          meta: counts.urgentBills > 0 ? `${counts.urgentBills} due` : undefined,
          onClick: () => onNavigate('bills'),
        },
        {
          key: 'debts',
          label: 'Borrowed Money & Liabilities',
          description: 'Loans taken, principal vs interest repayments',
          icon: <Landmark className="w-5 h-5 text-[#172B4D] dark:text-blue-400" />,
          meta: counts.activeDebts > 0 ? `${counts.activeDebts} active` : undefined,
          onClick: () => onNavigate('debts'),
        },
        {
          key: 'reports',
          label: 'Reports & Analytics',
          description: 'Monthly trends, category breakdowns, cash reconciliation',
          icon: <BarChart3 className="w-5 h-5 text-[#172B4D] dark:text-blue-400" />,
          onClick: () => onNavigate('reports'),
        },
        {
          key: 'calendar',
          label: 'Financial Calendar',
          description: 'Daily closing balances, bill dues, salary dates',
          icon: <Calendar className="w-5 h-5 text-[#172B4D] dark:text-blue-400" />,
          onClick: () => onNavigate('calendar'),
        },
      ],
    },
    {
      title: 'Records & Security',
      items: [
        {
          key: 'notes',
          label: 'Financial Notes',
          description: 'Action items, follow-up checklists, progress logs',
          icon: <StickyNote className="w-5 h-5 text-[#172B4D] dark:text-blue-400" />,
          meta: counts.notesOpen > 0 ? `${counts.notesOpen} open` : undefined,
          onClick: () => onNavigate('notes'),
        },
        {
          key: 'vault',
          label: 'Document Vault',
          description: 'Offline files, IDs, insurance policies, tax docs',
          icon: <FolderLock className="w-5 h-5 text-[#172B4D] dark:text-blue-400" />,
          meta: counts.vaultDocs > 0 ? `${counts.vaultDocs} files` : undefined,
          onClick: () => onNavigate('vault'),
        },
        {
          label: 'Settings, Backups & Opening Balance',
          description: 'JSON backup, safe import, PIN lock, working-day rules',
          icon: <SettingsIcon className="w-5 h-5 text-[#172B4D] dark:text-blue-400" />,
          onClick: onOpenSettings,
        },
      ],
    },
  ];

  return (
    <div className="space-y-6 pb-24 lg:pb-8">
      {sections.map((section) => (
        <div key={section.title} className="space-y-2.5">
          <h2 className="text-xs font-semibold text-[#667085] dark:text-slate-400 px-1">
            {section.title}
          </h2>
          <div className="ft-card rounded-2xl divide-y divide-[#E7EBF0] dark:divide-slate-800 overflow-hidden">
            {section.items.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left hover:bg-[#F6F8FB] dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#172033] dark:text-slate-100 truncate">
                      {item.label}
                    </div>
                    <div className="text-xs text-[#667085] dark:text-slate-400 truncate mt-0.5">
                      {item.description}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.meta && (
                    <span className="text-xs font-mono-numbers font-medium text-[#667085] dark:text-slate-400">
                      {item.meta}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-[#667085] dark:text-slate-400" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
