export interface PasswordRuleResult {
  key: 'length' | 'upper' | 'lower' | 'number' | 'special';
  label: string;
  met: boolean;
}

export interface PasswordAssessment {
  rules: PasswordRuleResult[];
  score: number; // 0..5
  strengthLabel: 'Too weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  isValid: boolean;
}

const SPECIAL_CHARS = '!@#$%^&*()-_=+[]{}|;:,.<>?';

export function evaluatePassword(password: string): PasswordAssessment {
  const rules: PasswordRuleResult[] = [
    { key: 'length', label: 'At least 8 characters', met: password.length >= 8 },
    { key: 'upper', label: 'One uppercase letter (A–Z)', met: /[A-Z]/.test(password) },
    { key: 'lower', label: 'One lowercase letter (a–z)', met: /[a-z]/.test(password) },
    { key: 'number', label: 'One number (0–9)', met: /[0-9]/.test(password) },
    {
      key: 'special',
      label: 'One special character (!@#$...)',
      met: /[^A-Za-z0-9\s]/.test(password),
    },
  ];

  const score = rules.filter((r) => r.met).length;
  let strengthLabel: PasswordAssessment['strengthLabel'] = 'Too weak';
  if (score >= 5) strengthLabel = 'Strong';
  else if (score === 4) strengthLabel = 'Good';
  else if (score === 3) strengthLabel = 'Fair';
  else if (score >= 1) strengthLabel = 'Weak';

  return {
    rules,
    score,
    strengthLabel,
    isValid: score === 5,
  };
}

export function generateStrongPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const special = SPECIAL_CHARS;
  const all = upper + lower + digits + special;

  const pick = (charset: string): string => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return charset[arr[0] % charset.length];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(special)];
  while (chars.length < length) {
    chars.push(pick(all));
  }

  // Fisher-Yates shuffle using crypto.getRandomValues
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
