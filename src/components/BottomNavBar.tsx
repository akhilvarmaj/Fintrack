import React from 'react';
import { motion } from 'motion/react';
import {
  Home,
  ArrowLeftRight,
  CalendarClock,
  LayoutGrid,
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
  | 'vault'
  | 'issues';

interface BottomNavBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onOpenQuickAdd?: () => void;
  urgentDueCount?: number;
}

const MORE_CHILD_TABS: AppTab[] = [
  'reports',
  'lending',
  'business',
  'debts',
  'calendar',
  'notes',
  'vault',
  'issues',
];

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  urgentDueCount = 0,
}) => {
  const isMoreActive = activeTab === 'more' || MORE_CHILD_TABS.includes(activeTab);

  const items: Array<{
    key: AppTab;
    label: string;
    active: boolean;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      key: 'overview',
      label: 'Home',
      active: activeTab === 'overview',
      icon: <Home className="w-[18px] h-[18px]" />,
    },
    {
      key: 'transactions',
      label: 'Transactions',
      active: activeTab === 'transactions',
      icon: <ArrowLeftRight className="w-[18px] h-[18px]" />,
    },
    {
      key: 'bills',
      label: 'Recurring',
      active: activeTab === 'bills',
      icon: <CalendarClock className="w-[18px] h-[18px]" />,
      badge: urgentDueCount > 0 ? urgentDueCount : undefined,
    },
    {
      key: 'more',
      label: 'More',
      active: isMoreActive,
      icon: <LayoutGrid className="w-[18px] h-[18px]" />,
    },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFFFF]/96 dark:bg-[#111B2E]/96 backdrop-blur-md border-t border-[#0B1F3B]/10 dark:border-white/10 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-6px_22px_rgba(11,31,59,0.07)]"
      aria-label="Primary navigation"
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 items-center gap-1.5 px-2.5 py-1.5">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onTabChange(item.key)}
            aria-current={item.active ? 'page' : undefined}
            className={`ft-btn relative flex flex-col items-center justify-center min-h-[48px] py-1.5 px-2 rounded-2xl transition-colors ${
              item.active
                ? 'text-white dark:text-[#0B1F3B]'
                : 'text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#0B1F3B] dark:hover:text-[#F8FAFC]'
            }`}
          >
            {item.active && (
              <motion.span
                layoutId="bottom-nav-navy-pill"
                transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                className="absolute inset-0 rounded-2xl bg-[#0B1F3B] dark:bg-[#C9A24E] shadow-[0_3px_10px_rgba(11,31,59,0.28)]"
                aria-hidden="true"
              />
            )}
            <div className="relative z-10 flex items-center justify-center">
              {item.icon}
              {item.badge !== undefined && (
                <span
                  className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono-numbers font-bold flex items-center justify-center ${
                    item.active
                      ? 'bg-[#C9A24E] text-[#0B1F3B]'
                      : 'bg-[#0B1F3B] text-white dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </div>
            <span
              className={`relative z-10 text-[11px] mt-1 whitespace-nowrap leading-none ${
                item.active ? 'font-bold' : 'font-medium'
              }`}
            >
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
};
