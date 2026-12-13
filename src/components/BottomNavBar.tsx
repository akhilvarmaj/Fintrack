import React from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  HandCoins,
  Briefcase,
  LayoutGrid,
  Plus,
} from 'lucide-react';

export type AppTab =
  | 'overview'
  | 'transactions'
  | 'lending'
  | 'business'
  | 'more'
  | 'bills'
  | 'debts'
  | 'reports'
  | 'calendar'
  | 'notes'
  | 'vault';

interface BottomNavBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  urgentDueCount?: number;
}

const MORE_CHILD_TABS: AppTab[] = ['bills', 'debts', 'reports', 'calendar', 'notes', 'vault'];

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  onOpenQuickAdd,
  urgentDueCount = 0,
}) => {
  const isMoreActive = activeTab === 'more' || MORE_CHILD_TABS.includes(activeTab);

  const navItems: Array<{
    key: AppTab;
    label: string;
    active: boolean;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      key: 'overview',
      label: 'Overview',
      active: activeTab === 'overview',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      key: 'transactions',
      label: 'Activity',
      active: activeTab === 'transactions',
      icon: <ArrowLeftRight className="w-5 h-5" />,
    },
    {
      key: 'lending',
      label: 'Lending',
      active: activeTab === 'lending',
      icon: <HandCoins className="w-5 h-5" />,
    },
    {
      key: 'business',
      label: 'Business',
      active: activeTab === 'business',
      icon: <Briefcase className="w-5 h-5" />,
    },
    {
      key: 'more',
      label: 'More',
      active: isMoreActive,
      icon: <LayoutGrid className="w-5 h-5" />,
      badge: urgentDueCount > 0 ? urgentDueCount : undefined,
    },
  ];

  return (
    <>
      {/* Thumb-zone Add Transaction Floating Action Button (Mobile / Small Screens) */}
      <div className="sm:hidden fixed bottom-20 right-4 z-40">
        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="ft-btn ft-btn-primary w-13 h-13 rounded-2xl flex items-center justify-center shadow-lg"
          aria-label="Add transaction"
          title="Add transaction"
        >
          <Plus className="w-6 h-6" />
        </button>
      </div>

      {/* 5-Tab Bottom Bar on Mobile / Tablet */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-t border-[#E7EBF0] dark:border-slate-800 pb-[env(safe-area-inset-bottom,0px)]"
        aria-label="Primary navigation"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 items-center h-16 px-1">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onTabChange(item.key)}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors relative ${
                item.active
                  ? 'text-[#172B4D] dark:text-blue-400'
                  : 'text-[#667085] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-200'
              }`}
              aria-current={item.active ? 'page' : undefined}
            >
              <div className="relative">
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#D99A32] text-[10px] font-mono-numbers font-bold text-white flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] mt-1 whitespace-nowrap ${
                  item.active ? 'font-semibold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
};
