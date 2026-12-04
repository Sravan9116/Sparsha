import React, { useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { UI_STRINGS } from '../i18n/strings';
import type { Language } from '../types/api';

interface SettingsScreenProps {
  language: Language;
  voiceMuted: boolean;
  humorEnabled: boolean;
  hasActiveSession: boolean;
  isAnonymous: boolean;
  onChangeLanguage: (lang: Language) => void;
  onToggleVoiceMuted: () => void;
  onToggleHumor: () => void;
  onDeleteSession: () => Promise<void>;
  onDeleteAllData: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  language,
  voiceMuted,
  humorEnabled,
  hasActiveSession,
  isAnonymous,
  onChangeLanguage,
  onToggleVoiceMuted,
  onToggleHumor,
  onDeleteSession,
  onDeleteAllData,
  onEmailSignIn,
  onBack,
}) => {
  const t = UI_STRINGS[language];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleDeleteSession = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await onDeleteSession();
      setStatusMsg('Session deleted.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not delete session');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm(t.confirmDeleteAll)) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await onDeleteAllData();
      setStatusMsg('All your sessions and data have been permanently deleted.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not delete all data');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await onEmailSignIn(email.trim(), password);
      setStatusMsg('Signed in successfully.');
      setPassword('');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl px-4 py-5">
      <header className="glass-panel flex items-center justify-between rounded-3xl px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-espresso hover:text-burgundy"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <h1 className="text-base font-bold text-espresso">{t.settingsTitle}</h1>
        <span className="w-10" />
      </header>

      <div className="mt-4 space-y-4 pb-10">
        {statusMsg && (
          <div className="rounded-2xl border border-sage bg-sage/25 px-4 py-2.5 text-sm font-medium text-espresso">
            {statusMsg}
          </div>
        )}

        {/* Preferences */}
        <section className="glass-panel space-y-4 rounded-3xl p-5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-espresso">
              {t.languageLabel}
            </span>
            <div className="inline-flex rounded-full border border-latte bg-ivory p-1">
              {(['en', 'te'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onChangeLanguage(lang)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
                    language === lang
                      ? 'bg-burgundy text-ivory'
                      : 'text-espresso/75'
                  }`}
                >
                  {lang === 'en' ? 'English' : 'తెలుగు'}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4">
            <span className="text-sm font-semibold text-espresso">
              {t.voiceOutputLabel}
            </span>
            <input
              type="checkbox"
              checked={!voiceMuted}
              onChange={onToggleVoiceMuted}
              className="h-5 w-5 accent-burgundy"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4">
            <span className="text-sm font-semibold text-espresso">
              {t.humorLabel}
            </span>
            <input
              type="checkbox"
              checked={humorEnabled}
              onChange={onToggleHumor}
              className="h-5 w-5 accent-burgundy"
            />
          </label>
        </section>

        {/* Privacy Info */}
        <section className="glass-cream space-y-3 rounded-3xl p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-burgundy" />
            <h2 className="text-sm font-bold text-espresso">{t.privacyTitle}</h2>
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed text-espresso/85">
            {t.privacyPoints.map((pt) => (
              <li key={pt} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-burgundy" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={!hasActiveSession || busy}
              onClick={handleDeleteSession}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-latte bg-white/85 px-4 py-2 text-xs font-semibold text-espresso hover:bg-white disabled:opacity-45"
            >
              <Trash2 className="h-4 w-4 text-burgundy" />
              {t.deleteSessionBtn}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteAll}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe disabled:opacity-45"
            >
              <Trash2 className="h-4 w-4" />
              {t.deleteAllBtn}
            </button>
          </div>
        </section>

        {/* Guest & Optional Email */}
        <section className="glass-panel space-y-3 rounded-3xl p-5">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-burgundy" />
            <h2 className="text-sm font-bold text-espresso">{t.accountTitle}</h2>
          </div>
          {isAnonymous && (
            <p className="rounded-2xl bg-sage/25 px-3.5 py-2 text-xs font-medium text-espresso">
              {t.guestBadge}
            </p>
          )}
          <form onSubmit={handleEmailSubmit} className="grid gap-2.5 sm:grid-cols-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.emailPlaceholder}
              className="rounded-xl border border-latte bg-white/80 px-3 py-2 text-xs text-espresso focus:outline-none focus:ring-2 focus:ring-burgundy"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.passwordPlaceholder}
              className="rounded-xl border border-latte bg-white/80 px-3 py-2 text-xs text-espresso focus:outline-none focus:ring-2 focus:ring-burgundy"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe disabled:opacity-50"
            >
              {t.signInEmail}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
