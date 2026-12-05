import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import {
  getApiBaseOverride,
  getApiBaseUrl,
  probeServerHealth,
  setApiBaseOverride,
  sparshaApi,
} from '../api/client';
import { UI_STRINGS } from '../i18n/strings';
import type {
  Language,
  LanguageMode,
  ProfileResponse,
  ResponseLength,
  VoiceOption,
} from '../types/api';

interface SettingsScreenProps {
  language: Language;
  languageMode: LanguageMode;
  responseLength: ResponseLength;
  selectedVoiceId: string;
  speechRate: number;
  voices: VoiceOption[];
  previewingVoiceId: string | null;
  ttsNotice: string | null;
  voiceMuted: boolean;
  humorEnabled: boolean;
  gamesEnabled: boolean;
  tasksEnabled: boolean;
  hasActiveSession: boolean;
  profile: ProfileResponse | null;
  userEmail: string | null;
  onUpdateProfile: (
    patch: Partial<
      Pick<
        ProfileResponse,
        | 'full_name'
        | 'preferred_voice_id'
        | 'speech_rate'
        | 'language_mode'
        | 'preferred_language'
        | 'response_length'
        | 'sound_enabled'
        | 'humor_enabled'
        | 'games_enabled'
        | 'tasks_enabled'
      >
    >
  ) => Promise<void>;
  onPreviewVoice: (voiceId: string, previewLang: Language, rate: number) => void;
  onStopPreview: () => void;
  onToggleVoiceMuted: () => void;
  onDeleteSession: () => Promise<void>;
  onDeleteAllData: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  language,
  languageMode,
  responseLength,
  selectedVoiceId,
  speechRate,
  voices,
  previewingVoiceId,
  ttsNotice,
  voiceMuted,
  humorEnabled,
  gamesEnabled,
  tasksEnabled,
  hasActiveSession,
  profile,
  userEmail,
  onUpdateProfile,
  onPreviewVoice,
  onStopPreview,
  onToggleVoiceMuted,
  onDeleteSession,
  onDeleteAllData,
  onSignOut,
}) => {
  const t = UI_STRINGS[language];
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [voiceFilter, setVoiceFilter] = useState<'all' | 'female' | 'male'>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverInput, setServerInput] = useState<string>(() => getApiBaseOverride() || getApiBaseUrl());
  const [activeServerUrl, setActiveServerUrl] = useState<string>(() => getApiBaseUrl());
  const [connCheckStatus, setConnCheckStatus] = useState<string | null>(null);
  const [connChecking, setConnChecking] = useState(false);

  const handleTestServer = async (overrideUrl?: string | null) => {
    setConnChecking(true);
    setConnCheckStatus(null);
    try {
      if (overrideUrl !== undefined) {
        const applied = setApiBaseOverride(overrideUrl);
        setActiveServerUrl(applied);
        setServerInput(overrideUrl || applied);
      }
      const health = await probeServerHealth(undefined, 4500);
      if (!health.ok) {
        setConnCheckStatus(`Unreachable: ${health.error || 'timeout'} (${health.url})`);
        return;
      }
      let llmNote = health.llmConfigured ? `LLM configured (${health.llmModel})` : 'LLM key missing';
      try {
        const llm = await sparshaApi.checkLlmHealth();
        llmNote = `${llm.provider}/${llm.model} connected`;
      } catch (err) {
        llmNote = err instanceof Error ? err.message : llmNote;
      }
      setConnCheckStatus(
        `Connected to ${health.url} in ${health.latencyMs}ms — ${llmNote}`
      );
    } finally {
      setConnChecking(false);
    }
  };

  useEffect(() => {
    setFullName(profile?.full_name || '');
  }, [profile?.full_name]);

  const activeVoiceObj = voices.find((v) => v.id === selectedVoiceId) || voices[0];
  const showTeluguWarning =
    activeVoiceObj &&
    !activeVoiceObj.supports_telugu &&
    (languageMode === 'te' || languageMode === 'auto');

  const savePatch = async (
    patch: Parameters<SettingsScreenProps['onUpdateProfile']>[0],
    confirmLabel?: string
  ) => {
    setErrMsg(null);
    setBusy(true);
    try {
      await onUpdateProfile(patch);
      if (confirmLabel) setStatusMsg(confirmLabel);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    await savePatch({ full_name: fullName.trim() }, 'Profile name updated.');
  };

  const handleDeleteSession = async () => {
    setBusy(true);
    setStatusMsg(null);
    setErrMsg(null);
    try {
      await onDeleteSession();
      setStatusMsg('Current conversation session deleted.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not delete session.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm(t.confirmDeleteAll)) return;
    setBusy(true);
    setStatusMsg(null);
    setErrMsg(null);
    try {
      await onDeleteAllData();
      setStatusMsg('All sessions and messages permanently deleted.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not delete all data.');
    } finally {
      setBusy(false);
    }
  };

  const filteredVoices = voices.filter((v) =>
    voiceFilter === 'all' ? true : v.gender === voiceFilter
  );

  const displayEmail = profile?.email || userEmail || 'Verified account';

  return (
    <div className="space-y-5">
      {statusMsg && (
        <div className="rounded-xl border border-sage bg-sage/25 px-4 py-2.5 text-sm font-medium text-espresso">
          {statusMsg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-xl border border-rose bg-white px-4 py-2.5 text-xs font-semibold text-burgundy">
          {errMsg}
        </div>
      )}
      {ttsNotice && (
        <div className="rounded-xl border border-latte bg-mocha/60 px-4 py-2 text-xs font-medium text-espresso">
          {ttsNotice}
        </div>
      )}

      {/* Full-Width 2-Column Dashboard Settings Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Column: Voice & Speech Studio */}
        <div className="xl:col-span-7">
          <section className="surface-card space-y-5 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-latte/35 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mocha/75 text-burgundy">
                  <Volume2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-espresso">Voice & Speech</h2>
                  <p className="text-xs text-taupe">
                    Choose Female, Male, or Native Telugu neural voices and preview before saving.
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-xl border border-latte/55 bg-ivory p-0.5">
                {(['all', 'female', 'male'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setVoiceFilter(tab)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize ${
                      voiceFilter === tab ? 'bg-burgundy text-ivory' : 'text-espresso/75'
                    }`}
                  >
                    {tab === 'all' ? 'All Voices' : `${tab}`}
                  </button>
                ))}
              </div>
            </div>

            {showTeluguWarning && (
              <div className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-espresso sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>{activeVoiceObj.limitation_note}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void savePatch(
                      { preferred_voice_id: activeVoiceObj.paired_telugu_voice_id },
                      `Switched voice to ${
                        activeVoiceObj.paired_telugu_voice_id.includes('Mohan')
                          ? 'Mohan (Native Telugu)'
                          : 'Shruti (Native Telugu)'
                      }.`
                    )
                  }
                  className="shrink-0 rounded-lg bg-burgundy px-3 py-1.5 text-[11px] font-semibold text-ivory hover:bg-taupe"
                >
                  Use {activeVoiceObj.gender === 'male' ? 'Mohan (Telugu)' : 'Shruti (Telugu)'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredVoices.map((voice) => {
                const selected = voice.id === selectedVoiceId;
                const isPreviewing = previewingVoiceId === voice.id;
                return (
                  <div
                    key={voice.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                      selected
                        ? 'border-burgundy bg-mocha/50 shadow-sm'
                        : 'border-latte/45 bg-ivory/75'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-espresso">{voice.name}</h3>
                          <p className="text-[11px] font-semibold text-burgundy">
                            {voice.voice_type} • {voice.language}
                          </p>
                        </div>
                        {voice.supports_telugu ? (
                          <span className="rounded-full bg-sage/45 px-2 py-0.5 text-[10px] font-bold text-espresso">
                            TE + EN
                          </span>
                        ) : (
                          <span className="rounded-full bg-latte/35 px-2 py-0.5 text-[10px] font-semibold text-espresso/75">
                            EN only
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-taupe">
                        {voice.description}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          isPreviewing
                            ? onStopPreview()
                            : onPreviewVoice(voice.id, voice.language_code, speechRate)
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-latte bg-white px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-ivory"
                      >
                        {isPreviewing ? (
                          <>
                            <Square className="h-3 w-3 fill-burgundy text-burgundy" />
                            Stop
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 text-burgundy" />
                            Preview
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busy || selected}
                        onClick={() =>
                          void savePatch(
                            { preferred_voice_id: voice.id },
                            `Voice updated to ${voice.name}.`
                          )
                        }
                        className={`inline-flex flex-1 items-center justify-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'bg-burgundy text-ivory'
                            : 'border border-burgundy/40 bg-white text-burgundy hover:bg-burgundy hover:text-ivory'
                        }`}
                      >
                        {selected && <CheckCircle2 className="h-3.5 w-3.5" />}
                        {selected ? 'Selected' : 'Select Voice'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-latte/40 bg-ivory p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-espresso">
                <span>Speech Speed</span>
                <span className="font-bold text-burgundy">{speechRate.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.3}
                step={0.05}
                value={speechRate}
                onChange={(e) =>
                  void savePatch({ speech_rate: Number(e.target.value) })
                }
                className="mt-2 w-full accent-burgundy"
              />
              <div className="mt-1 flex justify-between text-[10px] text-taupe">
                <span>Calm Slow (0.75x)</span>
                <span>Natural (1.0x)</span>
                <span>Brisk (1.30x)</span>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Account Profile, Preferences & Privacy */}
        <div className="space-y-6 xl:col-span-5">
          {/* Profile Card */}
          <section className="surface-card space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose/45 font-bold text-burgundy">
                  {(fullName.trim()[0] || displayEmail[0] || 'S').toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-espresso">{t.profileSectionTitle}</h2>
                  <p className="truncate text-xs text-taupe">{displayEmail}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-latte bg-ivory px-3 py-1.5 text-xs font-semibold text-burgundy hover:bg-rose/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t.signOutBtn}
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveProfile(e)} className="grid gap-2.5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="profile-fullname"
                  className="mb-1 block text-xs font-semibold text-espresso"
                >
                  {t.fullNameLabel}
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
                  <input
                    id="profile-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-latte/65 bg-ivory py-2 pl-9 pr-3 text-sm text-espresso focus:border-burgundy focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy || !fullName.trim()}
                  className="w-full rounded-xl bg-burgundy px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-taupe disabled:opacity-50"
                >
                  {t.saveProfileBtn}
                </button>
              </div>
            </form>
          </section>

          {/* Language, Response Length & Feature Controls */}
          <section className="surface-card space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2 border-b border-latte/35 pb-3">
              <SlidersHorizontal className="h-4 w-4 text-burgundy" />
              <h2 className="text-sm font-bold text-espresso">
                Language & Companion Behaviour
              </h2>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-espresso">
                {t.languageLabel}
              </span>
              <div className="inline-flex rounded-xl border border-latte/60 bg-ivory p-1">
                {(['auto', 'en', 'te'] as LanguageMode[]).map((modeOpt) => (
                  <button
                    key={modeOpt}
                    type="button"
                    onClick={() =>
                      void savePatch(
                        {
                          language_mode: modeOpt,
                          ...(modeOpt === 'en' || modeOpt === 'te'
                            ? { preferred_language: modeOpt }
                            : {}),
                        },
                        `Language mode set to ${modeOpt.toUpperCase()}.`
                      )
                    }
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                      languageMode === modeOpt ? 'bg-burgundy text-ivory' : 'text-espresso/75'
                    }`}
                  >
                    {modeOpt === 'auto' ? 'Auto' : modeOpt === 'en' ? 'English' : 'తెలుగు'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-latte/30 pt-3">
              <span className="block text-xs font-semibold text-espresso">
                Response Length
              </span>
              <div className="inline-flex rounded-xl border border-latte/60 bg-ivory p-1">
                {(['short', 'balanced', 'detailed'] as ResponseLength[]).map((lenOpt) => (
                  <button
                    key={lenOpt}
                    type="button"
                    onClick={() =>
                      void savePatch(
                        { response_length: lenOpt },
                        `Reply length set to ${lenOpt}.`
                      )
                    }
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize ${
                      responseLength === lenOpt ? 'bg-burgundy text-ivory' : 'text-espresso/75'
                    }`}
                  >
                    {lenOpt}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-taupe">
                Short replies (~4–6 words) expand automatically when explanations or guidance are requested.
              </p>
            </div>

            <div className="space-y-3 border-t border-latte/30 pt-3">
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <span className="text-xs font-semibold text-espresso">
                  {t.voiceOutputLabel}
                </span>
                <input
                  type="checkbox"
                  checked={!voiceMuted}
                  onChange={() => {
                    onToggleVoiceMuted();
                    void savePatch({ sound_enabled: voiceMuted });
                  }}
                  className="h-4 w-4 accent-burgundy"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4">
                <span className="text-xs font-semibold text-espresso">
                  {t.humorLabel}
                </span>
                <input
                  type="checkbox"
                  checked={humorEnabled}
                  onChange={() => void savePatch({ humor_enabled: !humorEnabled })}
                  className="h-4 w-4 accent-burgundy"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4">
                <span className="text-xs font-semibold text-espresso">
                  Enable Interactive Mini-Games
                </span>
                <input
                  type="checkbox"
                  checked={gamesEnabled}
                  onChange={() => void savePatch({ games_enabled: !gamesEnabled })}
                  className="h-4 w-4 accent-burgundy"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4">
                <span className="text-xs font-semibold text-espresso">
                  Enable Wellness Activity Suggestions
                </span>
                <input
                  type="checkbox"
                  checked={tasksEnabled}
                  onChange={() => void savePatch({ tasks_enabled: !tasksEnabled })}
                  className="h-4 w-4 accent-burgundy"
                />
              </label>
            </div>
          </section>

          {/* Privacy & Deletion */}
          <section className="surface-cream space-y-3 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-burgundy" />
              <h2 className="text-sm font-bold text-espresso">{t.privacyTitle}</h2>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-espresso/85">
              {t.privacyPoints.map((pt) => (
                <li key={pt} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-burgundy" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={!hasActiveSession || busy}
                onClick={() => void handleDeleteSession()}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-latte bg-white px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5 text-burgundy" />
                {t.deleteSessionBtn}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteAll()}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-burgundy px-3.5 py-2 text-xs font-semibold text-ivory hover:bg-taupe disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.deleteAllBtn}
              </button>
            </div>
          </section>

          {/* Mobile & Backend Connectivity Diagnostics */}
          <section className="surface-card space-y-3 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-burgundy" />
              <h2 className="text-sm font-bold text-espresso">Server & Mobile Connectivity</h2>
            </div>
            <p className="text-xs text-taupe">
              Active endpoint:{' '}
              <code className="rounded bg-ivory px-1.5 py-0.5 font-mono text-espresso">
                {activeServerUrl}
              </code>
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="url"
                value={serverInput}
                onChange={(e) => setServerInput(e.target.value)}
                placeholder="http://172.22.4.70:8000"
                className="min-w-0 flex-1 rounded-xl border border-latte/70 bg-ivory px-3 py-2 text-xs font-mono text-espresso focus:border-burgundy focus:outline-none"
              />
              <button
                type="button"
                disabled={connChecking}
                onClick={() => void handleTestServer(serverInput.trim() || null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-3.5 py-2 text-xs font-semibold text-ivory hover:bg-taupe disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${connChecking ? 'animate-spin' : ''}`} />
                Save & Test
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => void handleTestServer('http://172.22.4.70:8000')}
                className="rounded-lg border border-latte bg-ivory px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-mocha/40"
              >
                Wi-Fi LAN (172.22.4.70)
              </button>
              <button
                type="button"
                onClick={() => void handleTestServer('http://10.0.2.2:8000')}
                className="rounded-lg border border-latte bg-ivory px-2.5 py-1 text-[11px] font-semibold text-espresso hover:bg-mocha/40"
              >
                Android Emulator (10.0.2.2)
              </button>
              <button
                type="button"
                onClick={() => void handleTestServer(null)}
                className="rounded-lg border border-latte bg-ivory px-2.5 py-1 text-[11px] font-semibold text-taupe hover:bg-mocha/40"
              >
                Reset Default
              </button>
            </div>
            {connCheckStatus && (
              <p className="rounded-xl border border-latte/50 bg-ivory px-3 py-2 text-xs font-medium text-espresso">
                {connCheckStatus}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
