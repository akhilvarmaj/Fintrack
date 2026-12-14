import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { X, AlertTriangle, Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'gold' | 'emerald' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'ft-btn-primary',
  gold: 'ft-btn-gold',
  emerald: 'ft-btn-emerald',
  secondary:
    'ft-brutal-press bg-[#EDF1F7] dark:bg-[#16233B] text-[#111827] dark:text-[#F8FAFC] border border-[#0B1F3B]/15 dark:border-white/12 hover:bg-[#E2E8F0] dark:hover:bg-[#1D2D4A]',
  outline:
    'ft-brutal-press bg-[#FFFFFF] dark:bg-[#111B2E] text-[#111827] dark:text-[#F8FAFC] border border-[#0B1F3B]/16 dark:border-white/14 hover:bg-[#F4F6F9] dark:hover:bg-[#16233B]',
  ghost:
    'bg-transparent text-[#4B5563] dark:text-[#CBD5E1] border border-transparent hover:text-[#0B1F3B] dark:hover:text-[#F8FAFC] hover:bg-[#E8EDF4]/70 dark:hover:bg-[#16233B]',
  destructive:
    'ft-brutal-press bg-[#DC2626] text-white border border-[#991B1B] hover:bg-[#B91C1C]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'min-h-[42px] px-4 py-2 text-xs sm:text-sm rounded-xl gap-2',
  lg: 'min-h-[48px] px-5 py-2.5 text-sm rounded-2xl gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    disabled={disabled || isLoading}
    className={`ft-btn inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    {...rest}
  >
    {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
    {children}
  </button>
);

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
      <h2 className="text-base sm:text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC] truncate">
        {title}
      </h2>
      {subtitle && (
        <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] mt-0.5 truncate">{subtitle}</p>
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
  <div className="ft-card rounded-3xl p-8 sm:p-10 text-center space-y-4">
    <div className="w-12 h-12 rounded-2xl ft-well text-[#0B1F3B] dark:text-[#C9A24E] flex items-center justify-center mx-auto">
      {icon}
    </div>
    <div className="max-w-sm mx-auto space-y-1.5">
      <h3 className="text-base sm:text-lg font-display font-bold text-[#111827] dark:text-[#F8FAFC]">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1] leading-relaxed">
        {description}
      </p>
    </div>
    {actionLabel && onAction && (
      <Button variant="primary" size="md" onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </div>
);

export const ModalSheet: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  headerArtwork?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  headerArtwork,
  children,
}) => {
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3B]/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0.85, y: 24, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 460, damping: 28, mass: 0.72 }}
        className={`w-full ${maxWidthClass} bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/15 dark:border-white/12 rounded-t-3xl sm:rounded-3xl shadow-[0_24px_48px_-12px_rgba(11,31,59,0.35)] flex flex-col max-h-[92vh] overflow-hidden`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-[#0B1F3B]/15 dark:bg-white/20" />
        </div>

        <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#0B1F3B]/10 dark:border-white/10 flex items-center justify-between gap-3 bg-[#F4F6F9]/85 dark:bg-[#0D1626]">
          <div className="min-w-0 flex items-center gap-3">
            {headerArtwork && <div className="shrink-0">{headerArtwork}</div>}
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-display font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="ft-btn ft-brutal-press min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#FFFFFF] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto no-scrollbar flex-1">{children}</div>
      </motion.div>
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
      className="fixed inset-0 z-60 flex items-center justify-center bg-[#0B1F3B]/60 backdrop-blur-sm p-4"
      role="alertdialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <motion.div
        initial={{ opacity: 0.85, y: 12, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 460, damping: 28, mass: 0.65 }}
        className="w-full max-w-sm bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/15 dark:border-white/12 rounded-3xl p-5 shadow-[0_24px_48px_-12px_rgba(11,31,59,0.38)] space-y-4"
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              destructive
                ? 'bg-[#FEE2E2] text-[#DC2626] dark:bg-[#DC2626]/20 dark:text-[#FB7185]'
                : 'bg-[#FEF3C7] text-[#B45309] dark:bg-[#C9A24E]/20 dark:text-[#D4AF5A]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-base font-display font-bold text-[#111827] dark:text-[#F8FAFC]">
              {title}
            </h4>
            <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1] mt-1 leading-relaxed">
              {message}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 pt-1">
          <Button variant="outline" size="md" onClick={onCancel} className="flex-1">
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            size="md"
            onClick={onConfirm}
            className="flex-1"
          >
            {confirmLabel}
          </Button>
        </div>
      </motion.div>
    </div>
  );
};
