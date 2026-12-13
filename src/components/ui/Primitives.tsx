import React, { useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';

export const SurfaceCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`ft-card rounded-2xl ${className}`}>{children}</div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex items-center justify-between gap-3">
    <div className="min-w-0">
      <h2 className="text-base sm:text-lg font-semibold text-[#172033] dark:text-slate-100 truncate">
        {title}
      </h2>
      {subtitle && (
        <p className="text-xs text-[#667085] dark:text-slate-400 mt-0.5 truncate">{subtitle}</p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, description, actionLabel, onAction }) => (
  <div className="ft-card rounded-2xl p-8 sm:p-10 text-center space-y-3.5">
    <div className="w-12 h-12 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-[#172B4D] dark:text-blue-400 flex items-center justify-center mx-auto">
      {icon}
    </div>
    <div className="max-w-sm mx-auto space-y-1">
      <h3 className="text-sm sm:text-base font-semibold text-[#172033] dark:text-slate-100">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400 leading-relaxed">
        {description}
      </p>
    </div>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="ft-btn ft-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold min-h-[44px] whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const ModalSheet: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ isOpen, onClose, title, subtitle, maxWidthClass = 'max-w-lg', children }) => {
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidthClass} bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col max-h-[92vh] overflow-hidden`}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E7EBF0] dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-semibold text-[#172033] dark:text-slate-100 truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[#667085] dark:text-slate-400 truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[#667085] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto no-scrollbar flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = true,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="alertdialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              destructive
                ? 'bg-red-50 text-[#DC5555] dark:bg-red-500/15 dark:text-red-400'
                : 'bg-blue-50 text-[#3B82F6] dark:bg-blue-500/15 dark:text-blue-400'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-base font-semibold text-[#172033] dark:text-slate-100">{title}</h4>
            <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400 mt-1 leading-relaxed">
              {message}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs sm:text-sm font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white transition-colors ${
              destructive
                ? 'bg-[#DC5555] hover:bg-red-700'
                : 'bg-[#172B4D] hover:bg-[#1F3864] dark:bg-[#3B82F6]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
