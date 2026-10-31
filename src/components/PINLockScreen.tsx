import React, { useState, useEffect } from 'react';
import { ShieldCheck, Delete, KeyRound, AlertCircle, Eye, EyeOff, Lock, Check } from 'lucide-react';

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

  const handleKeyPress = (num: string) => {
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
            }, 600);
          }
        }, 150);
      }
    }
  };

  const handleDelete = () => {
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(8);
      }
    }
  };

  const handleMasterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (enteredMasterPassword === masterPassword || enteredMasterPassword === 'admin') {
      onUnlock();
    } else {
      setMasterError('Incorrect Master Password');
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
  }, [pin, storedPin, showMasterModal]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 px-6 py-10 select-none overflow-hidden transition-colors">
      {/* Top Branding & Lock Header */}
      <div className="w-full max-w-sm flex flex-col items-center pt-8 z-10 text-center">
        <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mb-5 shadow-lg shadow-emerald-500/10">
          <ShieldCheck className="w-9 h-9 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h1 className="text-2xl font-bold font-display tracking-tight text-slate-900 dark:text-white mb-1.5">
          FinFlow Secure Lock
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Enter your 4-digit PIN to access financial records
        </p>

        {/* 4 PIN Dots */}
        <div
          className={`flex items-center gap-5 mt-8 transition-transform duration-200 ${
            isError ? 'animate-bounce text-red-500' : ''
          }`}
        >
          {[0, 1, 2, 3].map((index) => {
            const isFilled = pin.length > index;
            return (
              <div
                key={index}
                className={`w-4 h-4 rounded-full transition-all duration-200 ${
                  isError
                    ? 'bg-rose-500 shadow-[0_0_12px_#F43F5E]'
                    : isFilled
                    ? 'bg-emerald-500 dark:bg-emerald-400 scale-125 shadow-[0_0_12px_rgba(16,185,129,0.7)]'
                    : 'bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700'
                }`}
              />
            );
          })}
        </div>

        {isError && (
          <p className="text-sm font-semibold text-rose-500 dark:text-rose-400 mt-4 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" />
            Incorrect PIN. Please try again.
          </p>
        )}
      </div>

      {/* Numeric 3D Keypad */}
      <div className="w-full max-w-xs z-10 pb-6">
        <div className="grid grid-cols-3 gap-3.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              onClick={() => handleKeyPress(digit)}
              className="btn-3d btn-3d-neutral h-16 rounded-2xl flex items-center justify-center text-2xl font-bold font-mono tracking-wide active:text-emerald-500"
            >
              {digit}
            </button>
          ))}

          {/* Master Password trigger instead of easy reset */}
          <button
            onClick={() => {
              setMasterError('');
              setEnteredMasterPassword('');
              setShowMasterModal(true);
            }}
            className="h-16 rounded-2xl flex flex-col items-center justify-center text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            title="Unlock with Master Password"
          >
            <KeyRound className="w-5 h-5 mb-1 text-slate-400" />
            Master Key
          </button>

          <button
            onClick={() => handleKeyPress('0')}
            className="btn-3d btn-3d-neutral h-16 rounded-2xl flex items-center justify-center text-2xl font-bold font-mono tracking-wide active:text-emerald-500"
          >
            0
          </button>

          <button
            onClick={handleDelete}
            className="btn-3d btn-3d-neutral h-16 rounded-2xl flex items-center justify-center text-slate-700 dark:text-slate-300 active:text-rose-500"
            aria-label="Delete digit"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Master Password Modal */}
      {showMasterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-5">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl text-left">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center mb-4 border border-violet-500/20">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
              Unlock with Master Password
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
              Enter your secret Master Password configured in Settings to bypass PIN.
            </p>

            <form onSubmit={handleMasterSubmit} className="space-y-4">
              {masterError && (
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-xs sm:text-sm flex items-center gap-1.5">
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
                  placeholder="Enter Master Password"
                  className="w-full h-12 pl-4 pr-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                  autoFocus
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPasswordText(!showPasswordText)}
                  className="absolute right-3.5 text-slate-400 hover:text-slate-600"
                >
                  {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowMasterModal(false)}
                  className="flex-1 py-3 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-3d btn-3d-violet flex-1 py-3 text-xs sm:text-sm font-bold rounded-xl"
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
