import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  MailCheck,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { evaluatePassword, isValidEmail } from '../auth/passwordPolicy';
import { useAuth } from '../auth/supabase';
import { PasswordInputWithStrength } from '../components/PasswordInputWithStrength';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const AuthShell: React.FC<AuthShellProps> = ({ title, subtitle, children }) => (
  <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
    <div className="mb-5 flex items-center justify-between">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso/80 hover:text-burgundy"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Sparsha
      </Link>
      <span className="inline-flex items-center gap-1 text-sm font-bold text-espresso">
        <Sparkles className="h-4 w-4 text-burgundy" />
        Sparsha
      </span>
    </div>

    <div className="glass-panel rounded-3xl border border-latte/75 bg-ivory/90 p-6 shadow-glass sm:p-7">
      <h1 className="text-xl font-bold text-espresso">{title}</h1>
      <p className="mt-1 text-xs leading-relaxed text-espresso/75">{subtitle}</p>
      <div className="mt-5">{children}</div>
    </div>

    <p className="mt-4 text-center text-[11px] text-espresso/60">
      Secured by Supabase Auth • No passwords or chat history stored in localStorage
    </p>
  </div>
);

function mapAuthErrorMessage(err: unknown): { message: string; isUnverified: boolean } {
  const raw = err instanceof Error ? err.message : String(err || 'Authentication failed.');
  const lower = raw.toLowerCase();
  if (lower.includes('email not confirmed')) {
    return {
      message:
        'Please verify your email address before signing in. Check your inbox or resend the verification email below.',
      isUnverified: true,
    };
  }
  if (lower.includes('invalid login credentials')) {
    return {
      message: 'Incorrect email or password. Please check your credentials and try again.',
      isUnverified: false,
    };
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return {
      message: 'Too many requests right now. Please wait a minute and try again.',
      isUnverified: false,
    };
  }
  return { message: raw, isUnverified: false };
}

export const SignInScreen: React.FC = () => {
  const { signIn, resendVerificationEmail, session, urlAuthError, clearUrlAuthError } =
    useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const state = location.state as {
    from?: string;
    authNotice?: string;
    pendingPrompt?: string;
  } | null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const verifiedFlag = searchParams.get('verified') === '1';
  const resetFlag = searchParams.get('reset') === '1';

  useEffect(() => {
    if (session && !state?.from) {
      navigate('/chat', { replace: true });
    }
  }, [session, state?.from, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearUrlAuthError();
    setErrorMsg(null);
    setResendMessage(null);
    setNeedsVerification(false);

    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password, rememberSession);
      const target = state?.from || '/chat';
      navigate(target, {
        replace: true,
        state: state?.pendingPrompt ? { pendingPrompt: state.pendingPrompt } : undefined,
      });
    } catch (err) {
      const mapped = mapAuthErrorMessage(err);
      setErrorMsg(mapped.message);
      setNeedsVerification(mapped.isUnverified);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!isValidEmail(email) || resendCooldown > 0) return;
    setResendMessage(null);
    try {
      await resendVerificationEmail(email);
      setResendCooldown(60);
      setResendMessage(`Verification link sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resend verification email.');
    }
  };

  return (
    <AuthShell
      title="Welcome back to Sparsha"
      subtitle="Sign in to access your private companion space, conversation history, and wellness activities."
    >
      <div className="space-y-4">
        {state?.authNotice && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose bg-rose/25 px-3.5 py-2.5 text-xs font-semibold text-espresso">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-burgundy" />
            <span>{state.authNotice}</span>
          </div>
        )}

        {verifiedFlag && (
          <div className="flex items-start gap-2 rounded-2xl border border-sage bg-sage/30 px-3.5 py-2.5 text-xs font-semibold text-espresso">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-burgundy" />
            <span>Your email is confirmed! Sign in to continue.</span>
          </div>
        )}

        {resetFlag && (
          <div className="flex items-start gap-2 rounded-2xl border border-sage bg-sage/30 px-3.5 py-2.5 text-xs font-semibold text-espresso">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-burgundy" />
            <span>Password updated! Please sign in with your new password.</span>
          </div>
        )}

        {(errorMsg || urlAuthError) && (
          <div className="space-y-2 rounded-2xl border border-burgundy/40 bg-rose/25 px-3.5 py-2.5 text-xs font-medium text-burgundy">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg || urlAuthError}</span>
            </div>
            {needsVerification && (
              <button
                type="button"
                disabled={resendCooldown > 0}
                onClick={() => void handleResend()}
                className="rounded-xl bg-burgundy px-3 py-1.5 text-[11px] font-semibold text-ivory hover:bg-taupe disabled:opacity-50"
              >
                {resendCooldown > 0
                  ? `Resend available in ${resendCooldown}s`
                  : 'Resend verification email'}
              </button>
            )}
          </div>
        )}

        {resendMessage && (
          <div className="rounded-2xl border border-sage bg-sage/25 px-3.5 py-2 text-xs font-medium text-espresso">
            {resendMessage}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
          <div>
            <label htmlFor="signin-email" className="mb-1.5 block text-xs font-semibold text-espresso">
              Email address
            </label>
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-latte bg-white/90 px-4 py-2.5 text-sm text-espresso placeholder:text-espresso/45 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/25"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="signin-password" className="text-xs font-semibold text-espresso">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-burgundy hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-2xl border border-latte bg-white/90 py-2.5 pl-4 pr-11 text-sm text-espresso placeholder:text-espresso/45 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/25"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-espresso/70 hover:bg-mocha/60"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-espresso/85">
            <input
              type="checkbox"
              checked={rememberSession}
              onChange={(e) => setRememberSession(e.target.checked)}
              className="h-4 w-4 rounded accent-burgundy"
            />
            Remember my session on this browser
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-burgundy py-3 text-sm font-semibold text-ivory shadow-sm transition hover:bg-taupe disabled:opacity-60"
          >
            {submitting ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="pt-1 text-center text-xs text-espresso/80">
          Don&apos;t have an account?{' '}
          <Link
            to="/signup"
            state={state}
            className="font-bold text-burgundy hover:underline"
          >
            Create one.
          </Link>
        </p>
      </div>
    </AuthShell>
  );
};

export const SignUpScreen: React.FC = () => {
  const { signUp, session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string; pendingPrompt?: string } | null;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      navigate(state?.from || '/chat', { replace: true });
    }
  }, [session, state?.from, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    const assessment = evaluatePassword(password);
    if (!assessment.isValid) {
      setErrorMsg(
        'Please meet all password requirements (8+ characters, uppercase, lowercase, number, and special character).'
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await signUp(fullName, email, password);
      if (outcome.requiresEmailVerification) {
        navigate('/verify-email', {
          replace: true,
          state: { email: outcome.email },
        });
      } else {
        navigate(state?.from || '/chat', {
          replace: true,
          state: state?.pendingPrompt ? { pendingPrompt: state.pendingPrompt } : undefined,
        });
      }
    } catch (err) {
      const mapped = mapAuthErrorMessage(err);
      setErrorMsg(mapped.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your Sparsha account"
      subtitle="Your profile and conversations stay private under your verified account."
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="flex items-start gap-2 rounded-2xl border border-burgundy/40 bg-rose/25 px-3.5 py-2.5 text-xs font-medium text-burgundy">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
          <div>
            <label htmlFor="signup-name" className="mb-1.5 block text-xs font-semibold text-espresso">
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full rounded-2xl border border-latte bg-white/90 px-4 py-2.5 text-sm text-espresso placeholder:text-espresso/45 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/25"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="mb-1.5 block text-xs font-semibold text-espresso">
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-latte bg-white/90 px-4 py-2.5 text-sm text-espresso placeholder:text-espresso/45 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/25"
            />
          </div>

          <PasswordInputWithStrength
            id="signup-password"
            label="Password"
            value={password}
            onChange={setPassword}
            confirmValue={confirmPassword}
            onConfirmChange={setConfirmPassword}
            showStrengthAndGenerator
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-burgundy py-3 text-sm font-semibold text-ivory shadow-sm transition hover:bg-taupe disabled:opacity-60"
          >
            {submitting ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p className="pt-1 text-center text-xs text-espresso/80">
          Already have an account?{' '}
          <Link to="/signin" className="font-bold text-burgundy hover:underline">
            Sign in.
          </Link>
        </p>
      </div>
    </AuthShell>
  );
};

export const VerifyEmailScreen: React.FC = () => {
  const { resendVerificationEmail } = useAuth();
  const location = useLocation();
  const state = location.state as { email?: string } | null;

  const [email, setEmail] = useState(state?.email || '');
  const [cooldown, setCooldown] = useState(60);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleResend = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!isValidEmail(email)) {
      setErrorMsg('Please enter the email address you registered with.');
      return;
    }
    try {
      await resendVerificationEmail(email);
      setCooldown(60);
      setStatusMsg(`A fresh verification link was sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resend verification email.');
    }
  };

  return (
    <AuthShell
      title="Check your email"
      subtitle="We sent a verification link through Supabase Auth. Click the link in your inbox to activate your account."
    >
      <div className="space-y-4">
        <div className="flex flex-col items-center rounded-2xl border border-latte bg-mocha/60 p-4 text-center">
          <MailCheck className="h-10 w-10 text-burgundy" />
          <p className="mt-2 text-sm font-bold text-espresso">
            {email ? `Sent to ${email}` : 'Verification link sent'}
          </p>
          <p className="mt-1 text-xs text-espresso/75">
            Once you click the confirmation link, return here and sign in. Check spam if you don&apos;t see it within a minute.
          </p>
        </div>

        {!state?.email && (
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email to resend"
            className="w-full rounded-2xl border border-latte bg-white/90 px-4 py-2.5 text-sm text-espresso"
          />
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-burgundy/40 bg-rose/25 px-3.5 py-2 text-xs font-medium text-burgundy">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-2xl border border-sage bg-sage/25 px-3.5 py-2 text-xs font-medium text-espresso">
            {statusMsg}
          </div>
        )}

        <button
          type="button"
          disabled={cooldown > 0}
          onClick={() => void handleResend()}
          className="w-full rounded-2xl border border-latte bg-white py-2.5 text-xs font-semibold text-burgundy hover:bg-mocha/50 disabled:opacity-55"
        >
          {cooldown > 0
            ? `Resend verification email (${cooldown}s)`
            : 'Resend verification email'}
        </button>

        <Link
          to="/signin"
          className="block w-full rounded-2xl bg-burgundy py-3 text-center text-sm font-semibold text-ivory hover:bg-taupe"
        >
          Go to Sign In
        </Link>
      </div>
    </AuthShell>
  );
};

export const ForgotPasswordScreen: React.FC = () => {
  const { sendPasswordResetEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(email);
      setSent(true);
      setCooldown(60);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your registered email address and Supabase will send a secure password recovery link."
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="rounded-2xl border border-burgundy/40 bg-rose/25 px-3.5 py-2.5 text-xs font-medium text-burgundy">
            {errorMsg}
          </div>
        )}

        {sent ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-sage bg-sage/25 p-4 text-xs leading-relaxed text-espresso">
              If an account exists for <strong>{email.trim()}</strong>, a password recovery link has been sent. Open the link from your email to choose a new password.
            </div>
            <button
              type="button"
              disabled={cooldown > 0 || submitting}
              onClick={(e) => void handleSubmit(e)}
              className="w-full rounded-2xl border border-latte bg-white py-2.5 text-xs font-semibold text-burgundy disabled:opacity-55"
            >
              {cooldown > 0 ? `Resend reset email (${cooldown}s)` : 'Resend reset email'}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
            <div>
              <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-espresso">
                Registered email
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-2xl border border-latte bg-white/90 px-4 py-2.5 text-sm text-espresso focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/25"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-2xl bg-burgundy py-3 text-sm font-semibold text-ivory hover:bg-taupe disabled:opacity-60"
            >
              {submitting ? 'Sending link…' : 'Send Password Reset Link'}
            </button>
          </form>
        )}

        <p className="text-center text-xs">
          <Link to="/signin" className="font-semibold text-burgundy hover:underline">
            Return to Sign In
          </Link>
        </p>
      </div>
    </AuthShell>
  );
};

export const ResetPasswordScreen: React.FC = () => {
  const { session, isPasswordRecovery, urlAuthError, updatePassword, clearUrlAuthError } =
    useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasValidRecoverySession = Boolean(session) || isPasswordRecovery;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearUrlAuthError();
    setErrorMsg(null);

    const assessment = evaluatePassword(password);
    if (!assessment.isValid) {
      setErrorMsg(
        'Please meet all password requirements (8+ characters, uppercase, lowercase, number, and special character).'
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      navigate('/signin?reset=1', { replace: true });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'This reset link may have expired. Please request a new password reset link.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (urlAuthError || !hasValidRecoverySession) {
    return (
      <AuthShell
        title="Password reset link unavailable"
        subtitle="Your recovery link may be expired, invalid, or already used."
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-burgundy/40 bg-rose/25 px-4 py-3 text-xs font-medium text-burgundy">
            {urlAuthError ||
              'No active recovery session was found. Request a fresh password reset link to continue.'}
          </div>
          <Link
            to="/forgot-password"
            className="block w-full rounded-2xl bg-burgundy py-3 text-center text-sm font-semibold text-ivory hover:bg-taupe"
          >
            Request New Reset Link
          </Link>
          <p className="text-center text-xs">
            <Link to="/signin" className="font-semibold text-burgundy hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Create a strong new password for your Sparsha account."
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="rounded-2xl border border-burgundy/40 bg-rose/25 px-3.5 py-2.5 text-xs font-medium text-burgundy">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
          <PasswordInputWithStrength
            id="reset-password"
            label="New password"
            value={password}
            onChange={setPassword}
            confirmValue={confirmPassword}
            onConfirmChange={setConfirmPassword}
            showStrengthAndGenerator
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-burgundy py-3 text-sm font-semibold text-ivory hover:bg-taupe disabled:opacity-60"
          >
            {submitting ? 'Updating password…' : 'Update Password'}
          </button>
        </form>
      </div>
    </AuthShell>
  );
};
