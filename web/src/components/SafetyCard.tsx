import React from 'react';
import { HeartHandshake, PhoneCall } from 'lucide-react';
import { UI_STRINGS } from '../i18n/strings';
import type { CrisisResource, Language } from '../types/api';

interface SafetyCardProps {
  language: Language;
  resources: CrisisResource[];
  highRisk: boolean;
}

const DEFAULT_RESOURCES: Record<Language, CrisisResource[]> = {
  en: [
    {
      id: 'india_emergency',
      name: 'India Emergency Services',
      number: '112',
      tel_uri: 'tel:112',
      description: '24/7 national emergency response.',
      hours: '24/7',
    },
    {
      id: 'tele_manas',
      name: 'Tele-MANAS Mental Health Helpline',
      number: '14416',
      tel_uri: 'tel:14416',
      description: 'Free 24/7 government tele-mental health support (EN / TE).',
      hours: '24/7',
    },
  ],
  te: [
    {
      id: 'india_emergency',
      name: 'భారత అత్యవసర సేవలు',
      number: '112',
      tel_uri: 'tel:112',
      description: '24/7 జాతీయ అత్యవసర సహాయం.',
      hours: '24/7',
    },
    {
      id: 'tele_manas',
      name: 'టెలి-మానస్ మానసిక ఆరోగ్య సహాయ వాణి',
      number: '14416',
      tel_uri: 'tel:14416',
      description: 'తెలుగులో 24/7 ఉచిత ప్రభుత్వ సహాయం.',
      hours: '24/7',
    },
  ],
};

export const SafetyCard: React.FC<SafetyCardProps> = ({
  language,
  resources,
  highRisk,
}) => {
  const t = UI_STRINGS[language];
  const items = resources.length > 0 ? resources : DEFAULT_RESOURCES[language];

  return (
    <section
      aria-label={t.safetyTitle}
      className={`w-full rounded-3xl border p-4 sm:p-5 shadow-glass ${
        highRisk
          ? 'border-burgundy/45 bg-mocha/90'
          : 'border-rose/60 bg-white/85'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-burgundy text-ivory">
          <HeartHandshake className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-espresso">{t.safetyTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-espresso/85">
            {t.safetySubtitle}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {items.map((item) => (
          <a
            key={item.id}
            href={item.tel_uri}
            className="flex items-center justify-between gap-3 rounded-2xl bg-burgundy px-4 py-3 text-ivory shadow-sm transition hover:bg-taupe focus:outline-none focus-visible:ring-2 focus-visible:ring-espresso"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{item.name}</div>
              <div className="text-xs text-ivory/85">{item.description}</div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ivory px-3 py-1.5 text-sm font-bold text-burgundy">
              <PhoneCall className="h-4 w-4" />
              {item.number}
            </span>
          </a>
        ))}
      </div>

      <p className="mt-3 text-xs font-medium text-espresso/75">
        {t.trustedPersonHint}
      </p>
    </section>
  );
};
