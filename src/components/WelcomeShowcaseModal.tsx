import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import { FinTrackLogo } from './ui/FinTrackLogo';
import { AnimatedGoldCard } from './ui/MotionPrimitives';

interface WelcomeShowcaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SLIDES = [
  {
    title: 'Simplify Your Finances',
    body: 'Track income, expenses, bills, loans and investments — all in one place.',
    holderLabel: 'PRIVATE LEDGER',
    subtitle: 'FinTrack',
  },
  {
    title: 'Reconcile Every Rupee',
    body: 'Verify opening cash, salary periods, peer lending interest, and business equity effortlessly.',
    holderLabel: 'CASH & CAPITAL',
    subtitle: 'Verified Balance',
  },
  {
    title: 'Private, Offline & Yours',
    body: 'Encrypted local storage, PIN protection, and one-click JSON backup with zero cloud lock-in.',
    holderLabel: 'VAULT PROTECTION',
    subtitle: 'FinTrack Shield',
  },
];

export const WelcomeShowcaseModal: React.FC<WelcomeShowcaseModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [slideIndex, setSlideIndex] = useState(0);

  if (!isOpen) return null;

  const slide = SLIDES[slideIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3B]/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="FinTrack Welcome Showcase"
    >
      <motion.div
        initial={{ opacity: 0.9, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className="relative w-full h-full sm:h-auto sm:max-w-[400px] sm:rounded-[30px] overflow-hidden bg-[#FFFFFF] dark:bg-[#111B2E] shadow-[0_24px_48px_-12px_rgba(11,31,59,0.4)] border border-[#0B1F3B]/15 dark:border-white/12 flex flex-col justify-between"
      >
        {/* Top Midnight Navy Panel */}
        <div className="relative pt-10 pb-14 px-6 text-center bg-[#0B1F3B] border-b border-white/10">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close showcase"
            className="ft-btn ft-brutal-press absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/10 border border-white/15 text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-col items-center">
            <FinTrackLogo tone="light" className="w-11 h-11" />
            <span className="mt-2 font-display text-xl font-bold text-white tracking-tight">
              FinTrack
            </span>
          </div>

          <div className="mt-6">
            <AnimatedGoldCard
              holderLabel={slide.holderLabel}
              subtitle={slide.subtitle}
            />
          </div>
        </div>

        {/* Bottom Clean Card Copy + Tactile Controls */}
        <div className="px-7 py-7 relative z-10 flex flex-col items-center text-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={slideIndex}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-3 min-h-[118px]"
            >
              <h2 className="font-display text-3xl leading-[1.12] font-bold text-[#111827] dark:text-[#F8FAFC]">
                {slide.title}
              </h2>
              <p className="text-sm text-[#4B5563] dark:text-[#CBD5E1] leading-relaxed max-w-[290px] mx-auto">
                {slide.body}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Interactive Pagination Dots */}
          <div className="flex items-center gap-2 my-5" role="tablist" aria-label="Welcome slides">
            {SLIDES.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Slide ${idx + 1}: ${s.title}`}
                aria-selected={idx === slideIndex}
                className={`ft-btn h-2.5 rounded-full transition-all ${
                  idx === slideIndex
                    ? 'w-7 bg-[#C9A24E]'
                    : 'w-2.5 bg-[#E8EDF4] dark:bg-[#16233B]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (slideIndex < SLIDES.length - 1) {
                setSlideIndex((i) => i + 1);
              } else {
                onClose();
              }
            }}
            className="ft-btn ft-btn-gold w-full h-13 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <span>{slideIndex < SLIDES.length - 1 ? 'Next' : 'Get Started'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
