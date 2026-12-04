import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ListChecks,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { sparshaApi } from '../api/client';
import { UI_STRINGS } from '../i18n/strings';
import type { InsightsResponse, Language, ModeType } from '../types/api';

interface InsightsScreenProps {
  language: Language;
  accessToken: string | null;
  onOpenChat: () => void;
  onOpenTasks: () => void;
}

const MODE_ORDER: ModeType[] = [
  'LISTENING',
  'COMFORT',
  'GUIDANCE',
  'NORMAL',
  'PLAYFUL',
  'ENGAGEMENT',
  'QUIET',
  'SAFETY',
];

const CATEGORY_LABELS: Record<string, { en: string; te: string }> = {
  breathing: { en: 'Breathing & Calm Pause', te: 'శ్వాస విరామం' },
  hydration: { en: 'Hydration Breaks', te: 'నీళ్ళు & విశ్రాంతి' },
  movement: { en: 'Gentle Movement & Stretching', te: 'చిన్న నడక & స్ట్రెచ్' },
  reflection: { en: 'Journaling & Gratitude', te: 'ఆలోచనలు & కృతజ్ఞత' },
  calm: { en: 'Relaxing Sound Breaks', te: 'ప్రశాంత ధ్వనులు' },
  rest: { en: 'Screen & Eye Rest', te: 'స్క్రీన్ విరామం' },
};

export const InsightsScreen: React.FC<InsightsScreenProps> = ({
  language,
  accessToken,
  onOpenChat,
  onOpenTasks,
}) => {
  const t = UI_STRINGS[language];
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadInsights = async () => {
    if (!accessToken) return;
    setLoading(true);
    setErrMsg(null);
    try {
      const data = await sparshaApi.getMyInsights(accessToken);
      setInsights(data);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not load activity insights.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInsights();
  }, [accessToken]);

  const totalModeMessages = insights
    ? Object.values(insights.mode_counts).reduce((sum, n) => sum + n, 0)
    : 0;
  const totalCategoryCompletions = insights
    ? Object.values(insights.completed_by_category).reduce((sum, n) => sum + n, 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Privacy & Refresh Header Card */}
      <section className="surface-cream flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-burgundy text-ivory">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-espresso">
              {language === 'te'
                ? 'గోప్యతకు ప్రాధాన్యత ఇచ్చే వినియోగ అవలోకనం'
                : 'Privacy-Safe Conversation & Activity Overview'}
            </h2>
            <p className="mt-0.5 text-xs text-espresso/80">
              Reflects only your real conversation mode counts and completed wellness tasks. Sparsha never stores emotion labels or clinical assessments.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadInsights()}
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-latte bg-white px-3.5 py-2 text-xs font-semibold text-espresso hover:bg-ivory disabled:opacity-50 sm:self-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-burgundy ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </section>

      {errMsg && (
        <div className="rounded-xl border border-rose bg-white px-4 py-3 text-xs font-semibold text-burgundy">
          {errMsg}
        </div>
      )}

      {/* 4 Summary Metrics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: language === 'te' ? 'మొత్తం సంభాషణలు' : 'Conversations',
            value: insights ? insights.total_sessions : '—',
            sub: 'Saved sessions',
            icon: MessageSquareText,
          },
          {
            label: language === 'te' ? 'మీరు పంచుకున్న మాటలు' : 'Messages Shared',
            value: insights ? insights.total_user_messages : '—',
            sub: 'Your voice/text turns',
            icon: Activity,
          },
          {
            label: language === 'te' ? 'పూర్తయిన పనులు' : 'Tasks Completed',
            value: insights ? insights.tasks_completed : '—',
            sub: insights ? `${insights.tasks_skipped} skipped` : 'Wellness resets',
            icon: CheckCircle2,
          },
          {
            label: language === 'te' ? 'క్రియాశీల రోజులు' : 'Active Days',
            value: insights ? insights.recent_activity_days.length : '—',
            sub: 'Recent 14-day window',
            icon: CalendarDays,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="surface-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-taupe">{card.label}</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-mocha/65 text-burgundy">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold text-espresso">{card.value}</div>
              <div className="mt-0.5 text-[11px] text-taupe">{card.sub}</div>
            </div>
          );
        })}
      </section>

      {/* Main 2-Column Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Conversation Modes Distribution */}
        <section className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-burgundy" />
              <h3 className="text-sm font-bold text-espresso">
                {language === 'te' ? 'సంభాషణ మోడ్‌ల తీరు' : 'Conversation Mode Patterns'}
              </h3>
            </div>
            <span className="text-xs font-medium text-taupe">
              {totalModeMessages} replies
            </span>
          </div>

          {!loading && totalModeMessages === 0 ? (
            <div className="rounded-xl border border-dashed border-latte/60 bg-ivory/75 p-5 text-center">
              <p className="text-xs text-taupe">
                No conversation replies recorded yet. Start chatting to see which support modes you prefer most.
              </p>
              <button
                type="button"
                onClick={onOpenChat}
                className="mt-3 rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
              >
                Start a Conversation
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {MODE_ORDER.map((modeKey) => {
                const count = insights?.mode_counts[modeKey] || 0;
                if (count === 0 && totalModeMessages > 0 && modeKey === 'SAFETY') {
                  return null;
                }
                const pct =
                  totalModeMessages > 0 ? Math.round((count / totalModeMessages) * 100) : 0;
                return (
                  <div key={modeKey} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-espresso">{t.modes[modeKey]}</span>
                      <span className="font-medium text-taupe">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-ivory border border-latte/30">
                      <div
                        className="h-full rounded-full bg-burgundy transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Wellness Categories Breakdown */}
        <section className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-burgundy" />
              <h3 className="text-sm font-bold text-espresso">
                {language === 'te' ? 'పూర్తయిన విరామ వర్గాలు' : 'Wellness Activity Breakdown'}
              </h3>
            </div>
            <span className="text-xs font-medium text-taupe">
              {totalCategoryCompletions} completed
            </span>
          </div>

          {!loading && totalCategoryCompletions === 0 ? (
            <div className="rounded-xl border border-dashed border-latte/60 bg-ivory/75 p-5 text-center">
              <p className="text-xs text-taupe">
                No wellness activities completed yet. Try a 1-minute breathing break or water reset whenever you want.
              </p>
              <button
                type="button"
                onClick={onOpenTasks}
                className="mt-3 rounded-xl bg-burgundy px-4 py-2 text-xs font-semibold text-ivory hover:bg-taupe"
              >
                Explore Wellness Tasks
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {Object.entries(CATEGORY_LABELS).map(([catKey, labels]) => {
                const count = insights?.completed_by_category[catKey] || 0;
                const pct =
                  totalCategoryCompletions > 0
                    ? Math.round((count / totalCategoryCompletions) * 100)
                    : 0;
                return (
                  <div key={catKey} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-espresso">
                        {language === 'te' ? labels.te : labels.en}
                      </span>
                      <span className="font-medium text-taupe">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-ivory border border-latte/30">
                      <div
                        className="h-full rounded-full bg-sage transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Personal Reflection Notes written by user */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-burgundy" />
          <h3 className="text-sm font-bold text-espresso">
            {language === 'te' ? 'మీ వ్యక్తిగత గమనికలు' : 'Your Recent Activity Reflections'}
          </h3>
        </div>
        {!insights || insights.recent_notes.length === 0 ? (
          <p className="text-xs text-taupe">
            Notes you optionally jot down during “Jot Down 3 Thoughts” or other wellness activities will appear privately here.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {insights.recent_notes.map((note) => (
              <div
                key={note.id}
                className="rounded-xl border border-latte/45 bg-ivory/80 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-burgundy">
                  <span>{note.task_id}</span>
                  <span className="text-taupe">{note.created_at.slice(0, 10)}</span>
                </div>
                <p className="mt-1.5 leading-relaxed text-espresso">“{note.note}”</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
