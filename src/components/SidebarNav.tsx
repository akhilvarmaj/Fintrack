import React from 'react';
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
} from 'lucide-react';
import { AppTab } from './BottomNavBar';

interface SidebarNavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  onOpenSettings: () => void;
  urgentDueCount?: number;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onTabChange,
  onOpenQuickAdd,
  onOpenSettings,
  urgentDueCount = 0,
}) => {
  const primaryItems: Array<{ key: AppTab; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'transactions', label: 'Transactions', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { key: 'lending', label: 'Lending', icon: <HandCoins className="w-4 h-4" /> },
    { key: 'business', label: 'Business', icon: <Briefcase className="w-4 h-4" /> },
  ];

  const workspaceItems: Array<{
    key: AppTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      key: 'bills',
      label: 'Salary & Bills',
      icon: <CalendarClock className="w-4 h-4" />,
      badge: urgentDueCount > 0 ? urgentDueCount : undefined,
    },
    { key: 'debts', label: 'Borrowed Money', icon: <Landmark className="w-4 h-4" /> },
    { key: 'reports', label: 'Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4" /> },
    { key: 'notes', label: 'Notes', icon: <StickyNote className="w-4 h-4" /> },
    { key: 'vault', label: 'Document Vault', icon: <FolderLock className="w-4 h-4" /> },
  ];

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#E7EBF0] dark:border-slate-800 bg-white dark:bg-[#111827] min-h-screen sticky top-0 h-screen">
      {/* Brand */}
      <div className="h-14 px-5 flex items-center border-b border-[#E7EBF0] dark:border-slate-800">
        <span className="font-display font-bold text-xl tracking-tight text-[#172B4D] dark:text-white whitespace-nowrap">
          FinTrack
        </span>
      </div>

      {/* Primary Add CTA */}
      <div className="p-4">
        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="ft-btn ft-btn-primary w-full h-10 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Transaction</span>
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-3 space-y-6 overflow-y-auto no-scrollbar">
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
            Core
          </div>
          {primaryItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onTabChange(item.key)}
                className={`w-full flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#172B4D] text-white dark:bg-blue-600 dark:text-white'
                    : 'text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
            Planning & Records
          </div>
          {workspaceItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onTabChange(item.key)}
                className={`w-full flex items-center justify-between gap-2 px-3 h-10 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#172B4D] text-white dark:bg-blue-600 dark:text-white'
                    : 'text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-xs font-mono-numbers font-semibold ${
                      active ? 'text-blue-200' : 'text-[#D99A32]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Bottom Settings link */}
      <div className="p-3 border-t border-[#E7EBF0] dark:border-slate-800">
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full flex items-center gap-3 px-3 h-10 rounded-xl text-sm font-medium text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white transition-colors"
        >
          <SettingsIcon className="w-4 h-4" />
          <span>Settings & Backups</span>
        </button>
      </div>
    </aside>
  );
};
