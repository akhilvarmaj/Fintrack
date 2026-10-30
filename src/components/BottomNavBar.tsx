import React from 'react';
import {
  LayoutDashboard,
  Receipt,
  HandCoins,
  CalendarDays,
  StickyNote,
  Plus,
} from 'lucide-react';

export type TabKey = 'dashboard' | 'bills' | 'loans' | 'calendar' | 'notes';

interface BottomNavBarProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  onOpenQuickAdd: () => void;
  urgentDueCount?: number;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  onOpenQuickAdd,
  urgentDueCount = 0,
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#090D16]/95 backdrop-blur-xl border-t border-white/[0.08] pb-[env(safe-area-inset-bottom,0px)]">
      <div className="max-w-md mx-auto grid grid-cols-5 items-center h-16 px-1 relative">
        {/* Tab 1: Dashboard */}
        <button
          onClick={() => onTabChange('dashboard')}
          className="flex flex-col items-center justify-center h-full min-h-[44px] transition-colors relative"
          aria-label="Dashboard"
        >
          <div
            className={`transition-all duration-200 ${
              activeTab === 'dashboard'
                ? 'text-emerald-400 scale-110'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <span
            className={`text-[10px] font-medium tracking-tight mt-1 transition-colors ${
              activeTab === 'dashboard' ? 'text-emerald-400 font-semibold' : 'text-slate-400'
            }`}
          >
            Overview
          </span>
          {activeTab === 'dashboard' && (
            <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
          )}
        </button>

        {/* Tab 2: Recurring Bills & Dues */}
        <button
          onClick={() => onTabChange('bills')}
          className="flex flex-col items-center justify-center h-full min-h-[44px] transition-colors relative"
          aria-label="Bills"
        >
          <div
            className={`relative transition-all duration-200 ${
              activeTab === 'bills'
                ? 'text-amber-400 scale-110'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Receipt className="w-5 h-5" />
            {urgentDueCount > 0 && (
              <span className="absolute -top-1 -right-1.5 w-4 h-4 rounded-full bg-amber-500 text-[9px] font-bold text-slate-950 flex items-center justify-center shadow-md animate-pulse">
                {urgentDueCount}
              </span>
            )}
          </div>
          <span
            className={`text-[10px] font-medium tracking-tight mt-1 transition-colors ${
              activeTab === 'bills' ? 'text-amber-400 font-semibold' : 'text-slate-400'
            }`}
          >
            Bills
          </span>
          {activeTab === 'bills' && (
            <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_#F59E0B]" />
          )}
        </button>

        {/* Tab 3: Center 3D Glowing Quick Add Action Button */}
        <div className="flex items-center justify-center">
          <button
            onClick={onOpenQuickAdd}
            className="btn-3d btn-3d-emerald -mt-5 w-12 h-12 rounded-2xl flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/30"
            aria-label="Quick Add Transaction"
            title="Log New Income or Expense"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>

        {/* Tab 4: Loans & Dividends */}
        <button
          onClick={() => onTabChange('loans')}
          className="flex flex-col items-center justify-center h-full min-h-[44px] transition-colors relative"
          aria-label="Loans and Dividends"
        >
          <div
            className={`transition-all duration-200 ${
              activeTab === 'loans'
                ? 'text-cyan-400 scale-110'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <HandCoins className="w-5 h-5" />
          </div>
          <span
            className={`text-[10px] font-medium tracking-tight mt-1 transition-colors ${
              activeTab === 'loans' ? 'text-cyan-400 font-semibold' : 'text-slate-400'
            }`}
          >
            Lending
          </span>
          {activeTab === 'loans' && (
            <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#06B6D4]" />
          )}
        </button>

        {/* Tab 5: Calendar / Notes */}
        <button
          onClick={() => onTabChange('calendar')}
          className="flex flex-col items-center justify-center h-full min-h-[44px] transition-colors relative"
          aria-label="Calendar"
        >
          <div
            className={`transition-all duration-200 ${
              activeTab === 'calendar'
                ? 'text-violet-400 scale-110'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CalendarDays className="w-5 h-5" />
          </div>
          <span
            className={`text-[10px] font-medium tracking-tight mt-1 transition-colors ${
              activeTab === 'calendar' ? 'text-violet-400 font-semibold' : 'text-slate-400'
            }`}
          >
            Calendar
          </span>
          {activeTab === 'calendar' && (
            <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-violet-400 shadow-[0_0_8px_#8B5CF6]" />
          )}
        </button>
      </div>
    </nav>
  );
};
