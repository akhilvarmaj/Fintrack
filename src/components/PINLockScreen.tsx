import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Delete, KeyRound, AlertCircle, Eye, EyeOff, Lock } from 'lucide-react';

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
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#F6F8FB] dark:bg-[#0B1120] text-[#172033] dark:text-slate-100 px-6 py-10 select-none overflow-hidden">
      <div className="w-full max-w-sm flex flex-col items-center pt-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#172B4D] dark:bg-blue-600 text-white flex items-center justify-center mb-5">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#172033] dark:text-white">
          FinTrack Locked
        </h1>
        <p className="text-sm text-[#667085] dark:text-slate-400 mt-1">
          Enter your 4-digit PIN to continue
        </p>

        <div className="flex items-center gap-5 mt-8">
          {[0, 1, 2, 3].map((index) => {
            const isFilled = pin.length > index;
            return (
              <div
                key={index}
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                  isError
                    ? 'bg-[#DC5555]'
                    : isFilled
                    ? 'bg-[#172B4D] dark:bg-blue-400 scale-110'
                    : 'bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700'
                }`}
              />
            );
          })}
        </div>

        {isError && (
          <p className="text-xs sm:text-sm font-medium text-[#DC5555] mt-4 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" />
            <span>Incorrect PIN. Please try again.</span>
          </p>
        )}
      </div>

      <div className="w-full max-w-xs pb-6">
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleKeyPress(digit)}
              className="ft-btn ft-card h-15 rounded-2xl flex items-center justify-center text-xl font-semibold font-mono-numbers hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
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
            className="h-15 rounded-2xl flex flex-col items-center justify-center text-[11px] font-medium text-[#667085] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-200 transition-colors"
            title="Unlock with Master Password"
          >
            <KeyRound className="w-4 h-4 mb-1" />
            <span>Master Key</span>
          </button>

          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            className="ft-btn ft-card h-15 rounded-2xl flex items-center justify-center text-xl font-semibold font-mono-numbers hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleDelete}
            className="ft-btn ft-card h-15 rounded-2xl flex items-center justify-center text-[#667085] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
            aria-label="Delete digit"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>

      {showMasterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-5">
          <div className="w-full max-w-sm ft-card rounded-2xl p-6 shadow-xl text-left">
            <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-[#172B4D] dark:text-blue-400 flex items-center justify-center mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-[#172033] dark:text-white mb-1">
              Unlock with Master Password
            </h3>
            <p className="text-xs text-[#667085] dark:text-slate-400 mb-4 leading-relaxed">
              Enter your configured Master Recovery Password to unlock FinTrack.
            </p>

            <form onSubmit={handleMasterSubmit} className="space-y-4">
              {masterError && (
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-500/10 text-[#DC5555] border border-red-200 dark:border-red-500/30 text-xs flex items-center gap-1.5">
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
                  className="w-full h-11 pl-3.5 pr-11 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
                  autoFocus
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPasswordText(!showPasswordText)}
                  className="absolute right-3 text-[#667085] hover:text-[#172033] dark:hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowMasterModal(false)}
                  className="flex-1 min-h-[44px] text-xs sm:text-sm font-semibold text-[#667085] dark:text-slate-300 rounded-xl border border-[#E7EBF0] dark:border-slate-700 hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ft-btn ft-btn-primary flex-1 min-h-[44px] text-xs sm:text-sm font-semibold rounded-xl"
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
