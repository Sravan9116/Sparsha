import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, Sparkles, X } from 'lucide-react';
import {
  evaluatePassword,
  generateStrongPassword,
} from '../auth/passwordPolicy';

interface PasswordInputWithStrengthProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  confirmValue?: string;
  onConfirmChange?: (value: string) => void;
  showStrengthAndGenerator?: boolean;
  autoComplete?: string;
  placeholder?: string;
}

export const PasswordInputWithStrength: React.FC<PasswordInputWithStrengthProps> = ({
  id = 'password',
  label,
  value,
  onChange,
  confirmValue,
  onConfirmChange,
  showStrengthAndGenerator = false,
  autoComplete = 'new-password',
  placeholder = 'Enter a strong password',
}) => {
  const [visible, setVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [generatedSuggestion, setGeneratedSuggestion] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const assessment = evaluatePassword(value);
  const showConfirm = typeof confirmValue === 'string' && Boolean(onConfirmChange);
  const confirmMatches = showConfirm && confirmValue === value && value.length > 0;
  const confirmMismatch = showConfirm && confirmValue.length > 0 && confirmValue !== value;

  const barColor =
    assessment.score >= 5
      ? 'bg-sage'
      : assessment.score >= 3
        ? 'bg-rose'
        : 'bg-burgundy';

  const handleSuggestPassword = () => {
    const next = generateStrongPassword(14);
    setGeneratedSuggestion(next);
    setCopied(false);
    onChange(next);
    if (onConfirmChange) {
      onConfirmChange(next);
    }
    setVisible(true);
  };

  const handleCopySuggestion = async () => {
    if (!generatedSuggestion) return;
    try {
      await navigator.clipboard.writeText(generatedSuggestion);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="text-xs font-semibold text-espresso"
          >
            {label}
          </label>
          {showStrengthAndGenerator && (
            <button
              type="button"
              onClick={handleSuggestPassword}
              className="inline-flex items-center gap-1 rounded-full border border-latte bg-mocha/70 px-2.5 py-0.5 text-[11px] font-semibold text-burgundy transition hover:bg-mocha"
            >
              <Sparkles className="h-3 w-3" />
              Suggest strong password
            </button>
          )}
        </div>

        <div className="relative">
          <input
            id={id}
            type={visible ? 'text' : 'password'}
            value={value}
            autoComplete={autoComplete}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-2xl border border-latte bg-white/90 py-2.5 pl-4 pr-11 text-sm text-espresso placeholder:text-espresso/45 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/25"
          />
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-espresso/70 hover:bg-mocha/60 hover:text-espresso"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {generatedSuggestion && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-latte bg-mocha/75 px-3 py-2 text-xs text-espresso">
            <div className="flex min-w-0 items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-burgundy" />
              <span className="truncate font-mono font-semibold">
                {generatedSuggestion}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopySuggestion()}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-burgundy px-2.5 py-1 text-[11px] font-semibold text-ivory hover:bg-taupe"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}
      </div>

      {showStrengthAndGenerator && (
        <div className="rounded-2xl border border-latte/70 bg-ivory/85 p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-espresso/80">Password strength</span>
            <span className="font-bold text-burgundy">
              {value ? assessment.strengthLabel : 'Required'}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-mocha">
            <div
              className={`h-full transition-all duration-300 ${barColor}`}
              style={{ width: `${(assessment.score / 5) * 100}%` }}
            />
          </div>
          <ul className="mt-2.5 grid gap-1 sm:grid-cols-2">
            {assessment.rules.map((rule) => (
              <li
                key={rule.key}
                className={`flex items-center gap-1.5 text-[11px] font-medium ${
                  rule.met ? 'text-espresso' : 'text-espresso/60'
                }`}
              >
                {rule.met ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-burgundy" />
                ) : (
                  <X className="h-3.5 w-3.5 shrink-0 text-latte" />
                )}
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {showConfirm && (
        <div>
          <label
            htmlFor={`${id}-confirm`}
            className="mb-1.5 block text-xs font-semibold text-espresso"
          >
            Confirm password
          </label>
          <div className="relative">
            <input
              id={`${id}-confirm`}
              type={confirmVisible ? 'text' : 'password'}
              value={confirmValue}
              autoComplete="new-password"
              onChange={(e) => onConfirmChange!(e.target.value)}
              placeholder="Re-enter your password"
              className={`w-full rounded-2xl border bg-white/90 py-2.5 pl-4 pr-11 text-sm text-espresso placeholder:text-espresso/45 focus:outline-none focus:ring-2 ${
                confirmMismatch
                  ? 'border-burgundy focus:ring-burgundy/30'
                  : 'border-latte focus:border-burgundy focus:ring-burgundy/25'
              }`}
            />
            <button
              type="button"
              onClick={() => setConfirmVisible((prev) => !prev)}
              aria-label={confirmVisible ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-espresso/70 hover:bg-mocha/60 hover:text-espresso"
            >
              {confirmVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {confirmMismatch && (
            <p className="mt-1 text-xs font-medium text-burgundy">
              Passwords do not match yet.
            </p>
          )}
          {confirmMatches && (
            <p className="mt-1 text-xs font-medium text-espresso/75">
              Passwords match.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
