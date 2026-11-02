import React from 'react';
import {
  LayoutDashboard,
  Receipt,
  CalendarDays,
  HandCoins,
  ShieldAlert,
  StickyNote,
  Plus,
} from 'lucide-react';

export type TabKey = 'dashboard' | 'bills' | 'calendar' | 'loans' | 'vault' | 'notes';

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
    <>
      {/* Floating 3D Context-Adaptive Quick Add Button */}
      <div className="fixed bottom-20 right-4 sm:right-6 z-40 flex items-center gap-2">
        <button
          onClick={onOpenQuickAdd}
          className={`btn-3d w-13 h-13 rounded-2xl flex items-center justify-center text-white shadow-2xl hover:scale-105 active:scale-95 transition-all ${
            activeTab === 'bills'
              ? 'btn-3d-amber'
              : activeTab === 'loans'
              ? 'btn-3d-cyan'
              : activeTab === 'notes'
              ? 'btn-3d-violet'
              : 'btn-3d-emerald'
          }`}
          aria-label={
            activeTab === 'bills'
              ? 'Add Bill'
              : activeTab === 'loans'
              ? 'Add Loan'
              : activeTab === 'vault'
              ? 'Upload Document'
              : activeTab === 'notes'
              ? 'Add Task'
              : 'Log Transaction'
          }
          title={
            activeTab === 'bills'
              ? 'Add Recurring Bill or Salary'
              : activeTab === 'loans'
              ? 'Add Loan, Borrowed Debt, or Dividend'
              : activeTab === 'vault'
              ? 'Upload Emergency Document'
              : activeTab === 'notes'
              ? 'Create Daily Task or To-Do Checklist'
              : 'Log Income or Expense'
          }
        >
          <Plus className="w-7 h-7 stroke-[2.5]" />
        </button>
      </div>

      {/* 6-Column Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-xl border-t border-slate-200 dark:border-white/[0.08] pb-[env(safe-area-inset-bottom,0px)] shadow-lg transition-colors">
        <div className="max-w-lg mx-auto grid grid-cols-6 items-center h-16 px-1 relative">
          {/* Tab 1: Dashboard */}
          <button
            onClick={() => onTabChange('dashboard')}
            className="flex flex-col items-center justify-center h-full min-h-[48px] transition-colors relative"
            aria-label="Dashboard"
          >
            <div
              className={`transition-all duration-200 ${
                activeTab === 'dashboard'
                  ? 'text-emerald-600 dark:text-emerald-400 scale-110'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-semibold tracking-tight mt-1 transition-colors truncate max-w-full px-0.5 ${
                activeTab === 'dashboard'
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Overview
            </span>
            {activeTab === 'dashboard' && (
              <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#34D399]" />
            )}
          </button>

          {/* Tab 2: Recurring Bills & Salary */}
          <button
            onClick={() => onTabChange('bills')}
            className="flex flex-col items-center justify-center h-full min-h-[48px] transition-colors relative"
            aria-label="Bills & Salary"
          >
            <div
              className={`relative transition-all duration-200 ${
                activeTab === 'bills'
                  ? 'text-amber-600 dark:text-amber-400 scale-110'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Receipt className="w-5 h-5" />
              {urgentDueCount > 0 && (
                <span className="absolute -top-1 -right-2 w-3.5 h-3.5 rounded-full bg-amber-500 text-[9px] font-bold text-white flex items-center justify-center shadow-md animate-pulse">
                  {urgentDueCount}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] sm:text-xs font-semibold tracking-tight mt-1 transition-colors truncate max-w-full px-0.5 ${
                activeTab === 'bills'
                  ? 'text-amber-600 dark:text-amber-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Bills
            </span>
            {activeTab === 'bills' && (
              <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_#F59E0B]" />
            )}
          </button>

          {/* Tab 3: Financial Calendar */}
          <button
            onClick={() => onTabChange('calendar')}
            className="flex flex-col items-center justify-center h-full min-h-[48px] transition-colors relative"
            aria-label="Financial Calendar"
          >
            <div
              className={`transition-all duration-200 ${
                activeTab === 'calendar'
                  ? 'text-blue-600 dark:text-blue-400 scale-110'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <CalendarDays className="w-5 h-5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-semibold tracking-tight mt-1 transition-colors truncate max-w-full px-0.5 ${
                activeTab === 'calendar'
                  ? 'text-blue-600 dark:text-blue-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Calendar
            </span>
            {activeTab === 'calendar' && (
              <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_#3B82F6]" />
            )}
          </button>

          {/* Tab 4: Loans & Dividends */}
          <button
            onClick={() => onTabChange('loans')}
            className="flex flex-col items-center justify-center h-full min-h-[48px] transition-colors relative"
            aria-label="Loans and Dividends"
          >
            <div
              className={`transition-all duration-200 ${
                activeTab === 'loans'
                  ? 'text-cyan-600 dark:text-cyan-400 scale-110'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <HandCoins className="w-5 h-5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-semibold tracking-tight mt-1 transition-colors truncate max-w-full px-0.5 ${
                activeTab === 'loans'
                  ? 'text-cyan-600 dark:text-cyan-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Lend & Debt
            </span>
            {activeTab === 'loans' && (
              <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-cyan-500 shadow-[0_0_8px_#06B6D4]" />
            )}
          </button>

          {/* Tab 5: Emergency Document Vault */}
          <button
            onClick={() => onTabChange('vault')}
            className="flex flex-col items-center justify-center h-full min-h-[48px] transition-colors relative"
            aria-label="Document Vault"
          >
            <div
              className={`transition-all duration-200 ${
                activeTab === 'vault'
                  ? 'text-emerald-600 dark:text-emerald-400 scale-110'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-semibold tracking-tight mt-1 transition-colors truncate max-w-full px-0.5 ${
                activeTab === 'vault'
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Vault
            </span>
            {activeTab === 'vault' && (
              <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10B981]" />
            )}
          </button>

          {/* Tab 6: Action Notes Pad */}
          <button
            onClick={() => onTabChange('notes')}
            className="flex flex-col items-center justify-center h-full min-h-[48px] transition-colors relative"
            aria-label="Notes Pad"
          >
            <div
              className={`transition-all duration-200 ${
                activeTab === 'notes'
                  ? 'text-violet-600 dark:text-violet-400 scale-110'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <StickyNote className="w-5 h-5" />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-semibold tracking-tight mt-1 transition-colors truncate max-w-full px-0.5 ${
                activeTab === 'notes'
                  ? 'text-violet-600 dark:text-violet-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Notes
            </span>
            {activeTab === 'notes' && (
              <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-violet-500 shadow-[0_0_8px_#8B5CF6]" />
            )}
          </button>
        </div>
      </nav>
    </>
  );
};
