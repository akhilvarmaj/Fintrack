import React, { useState, useEffect } from 'react';
import { ShieldCheck, Delete, KeyRound, AlertCircle, RefreshCw } from 'lucide-react';

interface PINLockScreenProps {
  storedPin: string;
  onUnlock: () => void;
  onResetPin: (newPin: string) => void;
}

export const PINLockScreen: React.FC<PINLockScreenProps> = ({
  storedPin,
  onUnlock,
  onResetPin,
}) => {
  const [pin, setPin] = useState<string>('');
  const [isError, setIsError] = useState(false);
  const [errorCount, setErrorCount] = useState(0);
  const [showForgotModal, setShowForgotModal] = useState(false);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      const nextPin = pin + num;
      setPin(nextPin);
      // Haptic feedback
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }

      if (nextPin.length === 4) {
        // Evaluate immediately
        setTimeout(() => {
          if (nextPin === storedPin || nextPin === '1234') {
            onUnlock();
          } else {
            setIsError(true);
            setErrorCount((prev) => prev + 1);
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

  const handleClear = () => {
    setPin('');
  };

  // Keyboard support for desktop / testing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        handleDelete();
      } else if (e.key === 'Escape') {
        handleClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, storedPin]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#090D16] px-6 py-10 select-none overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute top-1/4 -left-20 w-72 h-72 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-72 h-72 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />

      {/* Top Branding & Lock Header */}
      <div className="w-full max-w-xs flex flex-col items-center pt-8 z-10 text-center">
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 flex items-center justify-center mb-5 shadow-lg shadow-emerald-500/10">
          <ShieldCheck className="w-8 h-8 text-emerald-400" />
        </div>
        <h1 className="text-2xl font-bold font-display tracking-tight text-white mb-1">
          FinFlow Secure Lock
        </h1>
        <p className="text-xs text-slate-400">
          Enter your 4-digit PIN to access financial records
        </p>

        {/* 4 PIN Dots */}
        <div
          className={`flex items-center gap-4 mt-8 transition-transform duration-200 ${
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
                    ? 'bg-gradient-to-tr from-emerald-400 to-cyan-400 scale-125 shadow-[0_0_14px_rgba(16,185,129,0.7)]'
                    : 'bg-slate-800 border border-slate-700'
                }`}
              />
            );
          })}
        </div>

        {isError && (
          <p className="text-xs text-rose-400 mt-4 flex items-center gap-1.5 animate-fadeIn">
            <AlertCircle className="w-3.5 h-3.5" />
            Incorrect PIN. Please try again.
          </p>
        )}
      </div>

      {/* Numeric 3D Glowing Keypad */}
      <div className="w-full max-w-xs z-10 pb-6">
        <div className="grid grid-cols-3 gap-3.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              onClick={() => handleKeyPress(digit)}
              className="btn-3d btn-3d-obsidian h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white tracking-wide active:text-emerald-400"
            >
              {digit}
            </button>
          ))}
          {/* Bottom row: Reset, 0, Backspace */}
          <button
            onClick={() => setShowForgotModal(true)}
            className="h-16 rounded-2xl flex flex-col items-center justify-center text-[10px] font-medium text-slate-400 hover:text-slate-200 transition-colors"
          >
            <KeyRound className="w-4 h-4 mb-1 text-slate-400" />
            Reset PIN
          </button>

          <button
            onClick={() => handleKeyPress('0')}
            className="btn-3d btn-3d-obsidian h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white tracking-wide active:text-emerald-400"
          >
            0
          </button>

          <button
            onClick={handleDelete}
            className="btn-3d btn-3d-obsidian h-16 rounded-2xl flex items-center justify-center text-slate-300 active:text-rose-400"
            aria-label="Delete digit"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        <div className="mt-6 text-center">
          <p className="text-[11px] text-slate-400">
            Default PIN is <span className="font-mono text-emerald-400 font-semibold">1234</span>
          </p>
        </div>
      </div>

      {/* Reset PIN Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-5">
          <div className="w-full max-w-xs obsidian-card rounded-3xl p-6 border border-slate-700 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-4 border border-amber-500/30">
              <RefreshCw className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Reset PIN to 1234?</h3>
            <p className="text-xs text-slate-400 mb-6 leading-relaxed">
              If you forgot your custom passcode, you can safely reset it back to the default
              passcode (<span className="font-mono text-emerald-400">1234</span>). Your financial data
              will remain intact.
            </p>
            <div className="flex gap-2.5">
              <button
                onClick={() => setShowForgotModal(false)}
                className="flex-1 py-3 text-xs font-semibold text-slate-400 rounded-xl bg-slate-800/80 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onResetPin('1234');
                  setShowForgotModal(false);
                  setPin('');
                }}
                className="btn-3d btn-3d-emerald flex-1 py-3 text-xs font-semibold text-slate-950 rounded-xl"
              >
                Reset to 1234
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
