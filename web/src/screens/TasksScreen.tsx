import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HeartHandshake,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { sparshaApi } from '../api/client';
import type { Language, UserTaskLogItem, WellnessTaskPayload } from '../types/api';

interface TasksScreenProps {
  language: Language;
  accessToken: string | null;
  focusedTaskId?: string | null;
  onTasksSynced?: (tasks: WellnessTaskPayload[], logs: UserTaskLogItem[]) => void;
}

export const TasksScreen: React.FC<TasksScreenProps> = ({
  language,
  accessToken,
  focusedTaskId,
  onTasksSynced,
}) => {
  const [tasks, setTasks] = useState<WellnessTaskPayload[]>([]);
  const [logs, setLogs] = useState<UserTaskLogItem[]>([]);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(focusedTaskId || null);
  const [activeLogId, setActiveLogId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [startedDuration, setStartedDuration] = useState<number>(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [ambientPlaying, setAmbientPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseNodeRef = useRef<AudioNode | null>(null);

  const stopAmbientAudio = () => {
    try {
      noiseNodeRef.current?.disconnect();
      noiseNodeRef.current = null;
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
      audioCtxRef.current = null;
    } catch {
      // ignore Web Audio cleanup errors
    }
    setAmbientPlaying(false);
  };

  const toggleAmbientSound = () => {
    if (ambientPlaying) {
      stopAmbientAudio();
      return;
    }
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 0.12;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;

      source.connect(filter);
      filter.connect(ctx.destination);
      source.start();

      audioCtxRef.current = ctx;
      noiseNodeRef.current = source;
      setAmbientPlaying(true);
    } catch {
      setStatusMsg('Could not play ambient calm audio in this browser.');
    }
  };

  useEffect(() => {
    return () => stopAmbientAudio();
  }, []);

  useEffect(() => {
    setActiveTaskId(focusedTaskId || null);
  }, [focusedTaskId]);

  const loadTasks = async () => {
    if (!accessToken) return;
    setLoading(true);
    setErrMsg(null);
    try {
      const res = await sparshaApi.getWellnessTasks(accessToken, language);
      setTasks(res.tasks);
      setLogs(res.recent_logs);
      onTasksSynced?.(res.tasks, res.recent_logs);
      if (focusedTaskId) {
        const found = res.tasks.find((t) => t.id === focusedTaskId);
        if (found) {
          setSecondsLeft(found.duration_seconds);
          setStartedDuration(found.duration_seconds);
        }
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not load wellness tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTasks();
  }, [accessToken, language]);

  useEffect(() => {
    if (!activeTaskId || secondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [activeTaskId, secondsLeft]);

  const handleStartTask = async (task: WellnessTaskPayload) => {
    setErrMsg(null);
    setStatusMsg(null);
    setActiveTaskId(task.id);
    setSecondsLeft(task.duration_seconds);
    setStartedDuration(task.duration_seconds);
    setNoteDraft('');
    stopAmbientAudio();
    if (!accessToken) return;
    try {
      const entry = await sparshaApi.logTaskAction(accessToken, task.id, { status: 'started' });
      setActiveLogId(entry.id);
      const nextLogs = [entry, ...logs.filter((l) => l.id !== entry.id)];
      setLogs(nextLogs);
      onTasksSynced?.(tasks, nextLogs);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not log activity start.');
    }
  };

  const handleFinishAction = async (
    task: WellnessTaskPayload,
    status: 'completed' | 'skipped' | 'cancelled'
  ) => {
    stopAmbientAudio();
    const spent = startedDuration > 0 ? Math.max(0, startedDuration - secondsLeft) : undefined;
    if (accessToken) {
      try {
        const entry = await sparshaApi.logTaskAction(accessToken, task.id, {
          status,
          log_id: activeLogId || undefined,
          note: noteDraft.trim() || undefined,
          duration_spent_seconds: spent,
        });
        const nextLogs = [entry, ...logs.filter((l) => l.id !== entry.id)];
        setLogs(nextLogs);
        onTasksSynced?.(tasks, nextLogs);
        setStatusMsg(
          status === 'completed'
            ? language === 'te'
              ? `"${task.title}" పూర్తయింది!`
              : `Completed "${task.title}". Gentle progress!`
            : status === 'skipped'
              ? `Skipped "${task.title}" — zero pressure.`
              : `Cancelled "${task.title}".`
        );
      } catch (err) {
        setErrMsg(err instanceof Error ? err.message : 'Could not update activity history.');
      }
    }
    setActiveTaskId(null);
    setActiveLogId(null);
    setSecondsLeft(0);
    setNoteDraft('');
  };

  const completedTaskIds = new Set(
    logs.filter((l) => l.status === 'completed').map((l) => l.task_id)
  );
  const progressPct = tasks.length > 0 ? Math.round((completedTaskIds.size / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Progress Overview Banner */}
      <section className="surface-cream rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-espresso sm:text-sm">
            <HeartHandshake className="h-5 w-5 shrink-0 text-burgundy" />
            <span>
              {language === 'te'
                ? 'ఎలాంటి ఒత్తిడి లేని చిన్న విరామ పనులు (వైద్య చికిత్స కాదు)'
                : 'Optional gentle resets — zero reminders, zero pressure (not medical care)'}
            </span>
          </div>
          <span className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-burgundy shadow-sm">
            {completedTaskIds.size} / {tasks.length || 8} completed ({progressPct}%)
          </span>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-latte/40">
          <div
            className="h-full rounded-full bg-burgundy transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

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

      {/* Main 2-Column Dashboard Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          {loading ? (
            <div className="surface-card rounded-2xl p-8 text-center text-sm text-taupe">
              Loading gentle wellness activities…
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {tasks.map((task) => {
                const isActive = activeTaskId === task.id;
                const isDoneEver = completedTaskIds.has(task.id);
                const timerProgress =
                  isActive && startedDuration > 0
                    ? Math.round(((startedDuration - secondsLeft) / startedDuration) * 100)
                    : 0;

                return (
                  <article
                    key={task.id}
                    className={`surface-card flex flex-col justify-between rounded-2xl p-5 transition ${
                      isActive ? 'ring-2 ring-burgundy' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm font-bold text-espresso sm:text-base">
                              {task.title}
                            </h2>
                            {isDoneEver && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-sage/45 px-2.5 py-0.5 text-[11px] font-bold text-espresso">
                                <CheckCircle2 className="h-3 w-3" />
                                Done
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-taupe">
                            {task.description}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mocha/75 px-3 py-1 text-xs font-semibold text-espresso">
                          <Clock className="h-3.5 w-3.5 text-burgundy" />
                          {task.duration_seconds >= 60
                            ? `${Math.round(task.duration_seconds / 60)}m`
                            : `${task.duration_seconds}s`}
                        </span>
                      </div>

                      {isActive && (
                        <div className="mt-4 space-y-3 rounded-xl border border-latte/45 bg-ivory p-3.5">
                          <div className="flex items-center justify-between text-xs font-bold text-burgundy">
                            <span>
                              {secondsLeft > 0
                                ? `Time left: ${secondsLeft}s`
                                : 'Timer complete — mark done when ready'}
                            </span>
                            <span>{timerProgress}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-latte/45">
                            <div
                              className="h-full bg-sage transition-all"
                              style={{ width: `${timerProgress}%` }}
                            />
                          </div>

                          <ol className="space-y-1.5 text-xs text-espresso">
                            {task.steps.map((step, idx) => (
                              <li key={step} className="flex items-start gap-2">
                                <span className="font-bold text-burgundy">{idx + 1}.</span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>

                          {task.id === 'relaxing-sounds' && (
                            <button
                              type="button"
                              onClick={toggleAmbientSound}
                              className="inline-flex items-center gap-2 rounded-xl border border-burgundy/40 bg-white px-3.5 py-1.5 text-xs font-semibold text-burgundy hover:bg-mocha/40"
                            >
                              {ambientPlaying ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5" />
                                  Pause Ambient Rain
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" />
                                  Play Ambient Rain
                                </>
                              )}
                            </button>
                          )}

                          {task.id === 'write-thoughts' && (
                            <textarea
                              rows={2}
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Optional private note (up to 3 short thoughts)…"
                              className="w-full rounded-xl border border-latte bg-white px-3 py-2 text-xs text-espresso focus:border-burgundy focus:outline-none"
                            />
                          )}

                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void handleFinishAction(task, 'completed')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-3.5 py-1.5 text-xs font-semibold text-ivory hover:bg-taupe"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleFinishAction(task, 'skipped')}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-latte bg-white px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-mocha/40"
                            >
                              <SkipForward className="h-3.5 w-3.5" />
                              Skip
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleFinishAction(task, 'cancelled')}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose bg-white px-3 py-1.5 text-xs font-semibold text-burgundy hover:bg-rose/15"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {!isActive && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-latte/25 pt-3">
                        <button
                          type="button"
                          onClick={() => void handleStartTask(task)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-4 py-1.5 text-xs font-semibold text-ivory hover:bg-taupe"
                        >
                          {isDoneEver ? (
                            <>
                              <RotateCcw className="h-3.5 w-3.5" />
                              Restart
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" />
                              Start
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFinishAction(task, 'skipped')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-latte/65 bg-ivory px-3.5 py-1.5 text-xs font-semibold text-espresso hover:bg-mocha/40"
                        >
                          <SkipForward className="h-3.5 w-3.5" />
                          Skip
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Persisted Completion History */}
        <aside className="xl:col-span-4">
          <section className="surface-card sticky top-20 rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 border-b border-latte/35 pb-2.5">
              <Sparkles className="h-4 w-4 text-burgundy" />
              <h2 className="text-sm font-bold text-espresso">Your Activity History</h2>
            </div>
            {logs.length === 0 ? (
              <p className="text-xs text-taupe">
                Completed or skipped activities will appear here once logged.
              </p>
            ) : (
              <ul className="max-h-[540px] space-y-2.5 overflow-y-auto pr-0.5">
                {logs.slice(0, 20).map((entry) => {
                  const match = tasks.find((tk) => tk.id === entry.task_id);
                  return (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-latte/40 bg-ivory/80 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-espresso">
                          {match?.title || entry.task_id}
                        </div>
                        {entry.note && (
                          <p className="mt-0.5 text-[11px] italic text-taupe">
                            “{entry.note}”
                          </p>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          entry.status === 'completed'
                            ? 'bg-sage/50 text-espresso'
                            : entry.status === 'started'
                              ? 'bg-mocha text-burgundy'
                              : 'bg-latte/35 text-taupe'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
