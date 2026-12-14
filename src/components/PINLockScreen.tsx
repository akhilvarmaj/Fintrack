import React, { useState, useEffect, useCallback } from 'react';
import { Delete, KeyRound, AlertCircle, Eye, EyeOff, Lock } from 'lucide-react';
import { FinTrackLogo } from './ui/FinTrackLogo';
import { AnimatedGoldCard } from './ui/MotionPrimitives';

interface PINLockScreenProps {
  storedPin: string;
  masterPassword: string;
  onUnlock: () => void;
}

export const PINLockScreen: React.FC<PINLockScreenProps> = ({
  storedPin,
  masterPassword,
  onUnlock,
}) => {
  const [pin, setPin] = useState<string>('');
  const [isError, setIsError] = useState(false);
  const [showMasterModal, setShowMasterModal] = useState(false);
  const [enteredMasterPassword, setEnteredMasterPassword] = useState('');
  const [showPasswordText, setShowPasswordText] = useState(false);
  const [masterError, setMasterError] = useState('');

  const handleKeyPress = useCallback(
    (num: string) => {
      if (pin.length < 4) {
        const nextPin = pin + num;
        setPin(nextPin);
        if (typeof window !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(10);
        }

        if (nextPin.length === 4) {
          setTimeout(() => {
            if (nextPin === storedPin) {
              onUnlock();
            } else {
              setIsError(true);
              if (typeof window !== 'undefined' && 'vibrate' in navigator) {
                navigator.vibrate([40, 60, 40]);
              }
              setTimeout(() => {
                setPin('');
                setIsError(false);
              }, 550);
            }
          }, 120);
        }
      }
    },
    [pin, storedPin, onUnlock]
  );

  const handleDelete = useCallback(() => {
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(8);
      }
    }
  }, [pin]);

  const handleMasterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = masterPassword || 'admin';
    if (enteredMasterPassword === expected) {
      onUnlock();
    } else {
      setMasterError('Incorrect master password.');
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([40, 60, 40]);
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showMasterModal) return;
      if (/^[0-9]$/.test(e.key)) {
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        handleDelete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyPress, handleDelete, showMasterModal]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#F4F6F9] dark:bg-[#0A111F] text-[#111827] dark:text-[#F8FAFC] select-none overflow-y-auto">
      {/* Top Midnight Navy Banner */}
      <div className="w-full pt-8 pb-6 px-6 flex flex-col items-center text-center bg-[#0B1F3B] border-b border-white/10">
        <div className="flex items-center gap-2.5 mb-4">
          <FinTrackLogo tone="light" className="w-9 h-9" />
          <span className="font-display text-xl font-bold text-white">FinTrack</span>
        </div>

        <div className="w-full max-w-[270px] hidden sm:block mb-4">
          <AnimatedGoldCard compact subtitle="FinTrack" holderLabel="VAULT LOCKED" />
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight text-white">
          Unlock Your Ledger
        </h1>
        <p className="text-xs sm:text-sm text-[#C9A24E] font-medium mt-1">
          Enter your 4-digit security PIN
        </p>

        {/* Recessed PIN Slots */}
        <div className="flex items-center gap-4 mt-5 px-5 py-2.5 rounded-2xl bg-[#071427] border border-white/15 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.65)]">
          {[0, 1, 2, 3].map((index) => {
            const isFilled = pin.length > index;
            return (
              <div
                key={index}
                className={`w-4 h-4 rounded-md border transition-all duration-150 ${
                  isError
                    ? 'bg-[#FB7185] border-[#DC2626] scale-110'
                    : isFilled
                    ? 'bg-[#C9A24E] border-[#E2C37B] scale-110'
                    : 'bg-[#111B2E] border-white/25'
                }`}
              />
            );
          })}
        </div>

        {isError && (
          <p className="text-xs sm:text-sm font-bold text-[#FB7185] mt-3 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" />
            <span>Incorrect PIN. Try again.</span>
          </p>
        )}
      </div>

      {/* Tactile Mechanical Key Pad */}
      <div className="w-full max-w-xs px-6 py-8">
        <div className="grid grid-cols-3 gap-3.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleKeyPress(digit)}
              className="ft-btn ft-card ft-brutal-press h-14 rounded-2xl flex items-center justify-center text-xl font-extrabold font-mono-numbers hover:bg-[#0B1F3B] hover:text-white dark:hover:bg-[#C9A24E] dark:hover:text-[#0B1F3B]"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setMasterError('');
              setEnteredMasterPassword('');
              setShowMasterModal(true);
            }}
            className="ft-btn ft-well h-14 rounded-2xl flex flex-col items-center justify-center text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#0B1F3B] dark:hover:text-[#D4AF5A]"
            title="Unlock with Master Password"
          >
            <KeyRound className="w-4 h-4 mb-0.5" />
            <span>Master Key</span>
          </button>

          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            className="ft-btn ft-card ft-brutal-press h-14 rounded-2xl flex items-center justify-center text-xl font-extrabold font-mono-numbers hover:bg-[#0B1F3B] hover:text-white dark:hover:bg-[#C9A24E] dark:hover:text-[#0B1F3B]"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleDelete}
            className="ft-btn ft-card ft-brutal-press h-14 rounded-2xl flex items-center justify-center text-[#4B5563] dark:text-[#CBD5E1] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:hover:bg-[#DC2626]/20 dark:hover:text-[#FB7185]"
            aria-label="Delete digit"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>

      {showMasterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3B]/65 backdrop-blur-xs p-5">
          <div className="w-full max-w-sm bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/15 dark:border-white/12 rounded-3xl p-6 shadow-[0_24px_48px_-12px_rgba(11,31,59,0.35)] text-left">
            <div className="w-10 h-10 rounded-xl bg-[#C9A24E] text-[#0B1F3B] flex items-center justify-center mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-display font-bold text-[#111827] dark:text-[#F8FAFC] mb-1">
              Unlock with Master Password
            </h3>
            <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mb-4 leading-relaxed">
              Enter your Master Recovery Password to unlock FinTrack.
            </p>

            <form onSubmit={handleMasterSubmit} className="space-y-4">
              {masterError && (
                <div className="p-2.5 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#FB7185] border border-[#DC2626] text-xs font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{masterError}</span>
                </div>
              )}

              <div className="relative flex items-center">
                <input
                  type={showPasswordText ? 'text' : 'password'}
                  value={enteredMasterPassword}
                  onChange={(e) => {
                    setEnteredMasterPassword(e.target.value);
                    setMasterError('');
                  }}
                  placeholder="Enter master password"
                  className="ft-input w-full h-11 pl-3.5 pr-11 rounded-xl text-sm"
                  autoFocus
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPasswordText(!showPasswordText)}
                  className="absolute right-3 text-[#4B5563] hover:text-[#111827] dark:hover:text-[#F8FAFC]"
                  aria-label="Toggle password visibility"
                >
                  {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowMasterModal(false)}
                  className="ft-btn ft-brutal-press flex-1 min-h-[42px] text-xs sm:text-sm font-bold text-[#111827] dark:text-[#F8FAFC] bg-[#EDF1F7] dark:bg-[#16233B] rounded-xl border border-[#0B1F3B]/14 dark:border-white/12"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ft-btn ft-btn-gold flex-1 min-h-[42px] text-xs sm:text-sm font-bold rounded-xl"
                >
                  Unlock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
