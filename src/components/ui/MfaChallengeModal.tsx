import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { inputCls, labelCls, Modal, primaryBtnCls, secondaryBtnCls } from './ERPPrimitives';

interface MfaChallengeModalProps {
  open: boolean;
  actionTitle: string;
  amountLabel?: string;
  onCancel: () => void;
  onVerified: (verifiedAt: string) => void;
}

function generateOneTimeCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

export function MfaChallengeModal({
  open,
  actionTitle,
  amountLabel,
  onCancel,
  onVerified,
}: MfaChallengeModalProps) {
  const [challengeCode, setChallengeCode] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setChallengeCode(generateOneTimeCode());
      setEnteredCode('');
      setConfirmed(false);
      setError('');
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (enteredCode.trim() !== challengeCode) {
      setError('Verification code does not match. Please enter the 6-digit code shown above.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm that you have reviewed and authorized this action.');
      return;
    }
    const ts = new Date().toISOString().replace('T', ' ').slice(0, 16);
    onVerified(ts);
  };

  return (
    <Modal open={open} title="MFA Step-Up Verification" onClose={onCancel} maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/40 p-3 text-xs text-sky-900 dark:text-sky-100">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-sky-700 dark:text-sky-400" />
          <div>
            <div className="font-semibold">{actionTitle}</div>
            {amountLabel && (
              <div className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                {amountLabel}
              </div>
            )}
            <p className="mt-1 opacity-85">
              Sensitive payroll and bank disbursements require step-up verification.
              For full authenticator/SMS MFA in production, enroll factors in Firebase Authentication.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 text-center">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
            Session One-Time Verification Code
          </div>
          <div className="font-mono text-2xl font-bold tracking-[0.28em] text-navy-900 dark:text-sky-300">
            {challengeCode}
          </div>
        </div>

        <div>
          <label className={labelCls} htmlFor="mfa-code-input">
            Enter 6-Digit Verification Code *
          </label>
          <input
            id="mfa-code-input"
            type="text"
            inputMode="numeric"
            maxLength={6}
            className={`${inputCls} font-mono tracking-widest`}
            placeholder="000000"
            value={enteredCode}
            onChange={(e) => {
              setEnteredCode(e.target.value.replace(/\D/g, ''));
              setError('');
            }}
            required
          />
        </div>

        <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => {
              setConfirmed(e.target.checked);
              setError('');
            }}
            className="mt-0.5 rounded border-slate-300"
          />
          <span>
            I confirm this authorization is accurate and will be recorded permanently in the immutable audit trail.
          </span>
        </label>

        {error && (
          <div className="rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button type="button" className={secondaryBtnCls} onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className={primaryBtnCls}>
            Verify &amp; Authorize
          </button>
        </div>
      </form>
    </Modal>
  );
}
