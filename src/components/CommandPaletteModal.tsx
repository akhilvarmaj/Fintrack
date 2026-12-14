import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  LayoutDashboard,
  ArrowLeftRight,
  Calendar,
  BarChart3,
  CalendarClock,
  HandCoins,
  Landmark,
  Briefcase,
  StickyNote,
  FolderLock,
  ShieldAlert,
  Plus,
  Settings,
  Download,
  Eye,
  Sun,
  Moon,
  Bug,
  ScanSearch,
  CornerDownLeft,
  X,
} from 'lucide-react';
import { AppTab } from './BottomNavBar';

interface CommandItem {
  id: string;
  label: string;
  subtitle: string;
  group: 'Navigation' | 'Quick Actions';
  keywords: string;
  shortcut?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  onOpenSettings: () => void;
  onOpenReportIssue: () => void;
  onExportBackup: () => void;
  onTogglePrivacy: () => void;
  onToggleTheme: () => void;
  onRunDiagnosticsScan: () => void;
  currentTheme: 'light' | 'dark';
  isPrivacyMode: boolean;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onOpenQuickAdd,
  onOpenSettings,
  onOpenReportIssue,
  onExportBackup,
  onTogglePrivacy,
  onToggleTheme,
  onRunDiagnosticsScan,
  currentTheme,
  isPrivacyMode,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: 'act-add',
        label: 'New Transaction',
        subtitle: 'Record income, expense, or transfer',
        group: 'Quick Actions',
        keywords: 'add entry income expense transaction log',
        shortcut: 'N',
        icon: <Plus className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />,
        onSelect: () => {
          onClose();
          onOpenQuickAdd();
        },
      },
      {
        id: 'act-privacy',
        label: isPrivacyMode ? 'Disable Privacy Mode' : 'Enable Privacy Mode',
        subtitle: 'Mask or reveal cash and ledger figures',
        group: 'Quick Actions',
        keywords: 'hide mask blur balances privacy eye',
        icon: <Eye className="w-4 h-4" />,
        onSelect: () => {
          onTogglePrivacy();
          onClose();
        },
      },
      {
        id: 'act-theme',
        label: currentTheme === 'light' ? 'Switch to Midnight Dark' : 'Switch to Porcelain Light',
        subtitle: 'Toggle display surface appearance',
        group: 'Quick Actions',
        keywords: 'dark light mode theme appearance',
        icon: currentTheme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'act-backup',
        label: 'Export JSON Backup',
        subtitle: 'Download full portable FinTrack ledger backup',
        group: 'Quick Actions',
        keywords: 'export json backup save download',
        icon: <Download className="w-4 h-4" />,
        onSelect: () => {
          onExportBackup();
          onClose();
        },
      },
      {
        id: 'act-scan',
        label: 'Run Diagnostics Scan',
        subtitle: 'Verify cash, loan, and calculation consistency',
        group: 'Quick Actions',
        keywords: 'diagnostics audit check reconcile scan',
        icon: <ScanSearch className="w-4 h-4" />,
        onSelect: () => {
          onRunDiagnosticsScan();
          onNavigate('issues');
          onClose();
        },
      },
      {
        id: 'act-report',
        label: 'Report an Issue',
        subtitle: 'Log a problem or calculation discrepancy',
        group: 'Quick Actions',
        keywords: 'bug report issue support error',
        icon: <Bug className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" />,
        onSelect: () => {
          onClose();
          onOpenReportIssue();
        },
      },
      {
        id: 'act-settings',
        label: 'Settings & Opening Balance',
        subtitle: 'Manage PIN lock, currency, working days, and imports',
        group: 'Quick Actions',
        keywords: 'settings config opening balance import pin',
        icon: <Settings className="w-4 h-4" />,
        onSelect: () => {
          onClose();
          onOpenSettings();
        },
      },
      {
        id: 'nav-overview',
        label: 'Home',
        subtitle: 'Executive cash position and period trajectory',
        group: 'Navigation',
        keywords: 'dashboard home overview treasury cash',
        icon: <LayoutDashboard className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('overview');
          onClose();
        },
      },
      {
        id: 'nav-transactions',
        label: 'Transactions',
        subtitle: 'Chronological ledger entries and running balance',
        group: 'Navigation',
        keywords: 'ledger activity history entries transactions',
        icon: <ArrowLeftRight className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('transactions');
          onClose();
        },
      },
      {
        id: 'nav-calendar',
        label: 'Calendar',
        subtitle: 'Daily closing cash balances and bill schedules',
        group: 'Navigation',
        keywords: 'calendar schedule daily dates',
        icon: <Calendar className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('calendar');
          onClose();
        },
      },
      {
        id: 'nav-reports',
        label: 'Analytics & Reports',
        subtitle: 'Monthly cash flow trends and cash reconciliation',
        group: 'Navigation',
        keywords: 'reports charts analytics reconciliation',
        icon: <BarChart3 className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('reports');
          onClose();
        },
      },
      {
        id: 'nav-bills',
        label: 'Recurring & Salary',
        subtitle: 'Recurring income schedules and fixed obligations',
        group: 'Navigation',
        keywords: 'salary recurring bills rent emi subscriptions',
        icon: <CalendarClock className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('bills');
          onClose();
        },
      },
      {
        id: 'nav-lending',
        label: 'Lending & Interest',
        subtitle: 'Peer loans given, receivables, and interest logs',
        group: 'Navigation',
        keywords: 'lending loans receivable interest',
        icon: <HandCoins className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('lending');
          onClose();
        },
      },
      {
        id: 'nav-debts',
        label: 'Borrowed Money',
        subtitle: 'Active credit lines, loans taken, and principal paydowns',
        group: 'Navigation',
        keywords: 'borrowed debt liability credit line',
        icon: <Landmark className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('debts');
          onClose();
        },
      },
      {
        id: 'nav-business',
        label: 'Business & Dividends',
        subtitle: 'Equity stakes, deployed capital, and payouts',
        group: 'Navigation',
        keywords: 'business equity investment dividend payouts',
        icon: <Briefcase className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('business');
          onClose();
        },
      },
      {
        id: 'nav-notes',
        label: 'Financial Notes',
        subtitle: 'Follow-up checklists and action trackers',
        group: 'Navigation',
        keywords: 'notes memo tasks checklist',
        icon: <StickyNote className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('notes');
          onClose();
        },
      },
      {
        id: 'nav-vault',
        label: 'Document Vault',
        subtitle: 'Local IndexedDB storage for policies and tax docs',
        group: 'Navigation',
        keywords: 'vault documents files pdf storage',
        icon: <FolderLock className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('vault');
          onClose();
        },
      },
      {
        id: 'nav-issues',
        label: 'Issue Centre',
        subtitle: 'Diagnostics log history and Google Gemini analysis',
        group: 'Navigation',
        keywords: 'issue centre diagnostics logs gemini',
        icon: <ShieldAlert className="w-4 h-4" />,
        onSelect: () => {
          onNavigate('issues');
          onClose();
        },
      },
    ],
    [
      currentTheme,
      isPrivacyMode,
      onClose,
      onExportBackup,
      onNavigate,
      onOpenQuickAdd,
      onOpenReportIssue,
      onOpenSettings,
      onRunDiagnosticsScan,
      onTogglePrivacy,
      onToggleTheme,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.subtitle.toLowerCase().includes(q) ||
        it.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => clearTimeout(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((idx) => (filtered.length > 0 ? (idx + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((idx) =>
        filtered.length > 0 ? (idx - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].onSelect();
    }
  };

  const quickActions = filtered.filter((i) => i.group === 'Quick Actions');
  const navigationItems = filtered.filter((i) => i.group === 'Navigation');

  const renderGroup = (title: string, groupItems: CommandItem[]) => {
    if (groupItems.length === 0) return null;
    return (
      <div className="py-1.5">
        <div className="px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
          {title}
        </div>
        <div className="space-y-1 px-2">
          {groupItems.map((item) => {
            const globalIdx = filtered.indexOf(item);
            const active = globalIdx === selectedIndex;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(globalIdx)}
                onClick={item.onSelect}
                className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left transition-all border cursor-pointer ${
                  active
                    ? 'bg-[#0B1F3B] dark:bg-[#C9A24E] text-white dark:text-[#0B1F3B] border-[#0B1F3B] dark:border-[#C9A24E] shadow-[0_3px_10px_rgba(11,31,59,0.22)]'
                    : 'border-transparent text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#EDF1F7] dark:hover:bg-[#16233B]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-white/15 border-white/20 text-white dark:bg-[#0B1F3B]/15 dark:border-[#0B1F3B]/20 dark:text-[#0B1F3B]'
                        : 'bg-[#FFFFFF] dark:bg-[#0D1626] border-[#0B1F3B]/12 dark:border-white/10 text-[#111827] dark:text-[#F8FAFC]'
                    }`}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-xs sm:text-sm font-bold truncate ${
                        active ? 'text-white dark:text-[#0B1F3B]' : 'text-[#111827] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {item.label}
                    </div>
                    <div
                      className={`text-xs truncate ${
                        active ? 'text-white/75 dark:text-[#0B1F3B]/75' : 'text-[#6B7280] dark:text-[#94A3B8]'
                      }`}
                    >
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                {active && (
                  <CornerDownLeft className="w-3.5 h-3.5 text-[#C9A24E] dark:text-[#0B1F3B] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-start justify-center pt-[10vh] bg-[#0B1F3B]/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <motion.div
        initial={{ opacity: 0.9, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
        className="w-full max-w-xl bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/15 dark:border-white/12 rounded-3xl shadow-[0_24px_48px_-12px_rgba(11,31,59,0.38)] overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 h-13 border-b border-[#0B1F3B]/10 dark:border-white/10 bg-[#F4F6F9] dark:bg-[#0D1626]">
          <Search className="w-4 h-4 text-[#6B7280] dark:text-[#94A3B8] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace or run an action..."
            className="flex-1 bg-transparent text-sm font-medium text-[#111827] dark:text-[#F8FAFC] placeholder:text-[#6B7280] dark:placeholder:text-[#94A3B8] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="ft-btn ft-brutal-press w-9 h-9 rounded-xl bg-[#FFFFFF] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center"
          >
            <X className="w-4 h-4 stroke-[2.25]" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto no-scrollbar divide-y divide-[#0B1F3B]/10 dark:divide-white/10">
          {filtered.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs sm:text-sm text-[#6B7280] dark:text-[#94A3B8]">
              No matching workspaces or actions found.
            </div>
          ) : (
            <>
              {renderGroup('Quick Actions', quickActions)}
              {renderGroup('Navigation', navigationItems)}
            </>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#0B1F3B]/10 dark:border-white/10 bg-[#F4F6F9] dark:bg-[#0D1626] flex items-center justify-between text-xs font-medium text-[#4B5563] dark:text-[#CBD5E1]">
          <span>Arrow keys to navigate · Enter to run</span>
          <span className="font-mono-numbers font-bold">Esc</span>
        </div>
      </motion.div>
    </div>
  );
};
