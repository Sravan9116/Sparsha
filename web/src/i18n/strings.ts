import type { Language, ModeType } from '../types/api';

export const UI_STRINGS: Record<
  Language,
  {
    brand: string;
    tagline: string;
    aiNotice: string;
    greetingTitle: string;
    greetingSubtitle: string;
    tapOrbSpeak: string;
    listeningHint: string;
    typeInstead: string;
    speechUnsupported: string;
    chips: { label: string; prompt: string; preferredMode?: ModeType }[];
    modes: Record<ModeType, string>;
    modeDescriptions: Record<ModeType, string>;
    switchModeTitle: string;
    safetyLockedNote: string;
    draftLabel: string;
    draftPlaceholder: string;
    send: string;
    clearDraft: string;
    textPlaceholder: string;
    replayAudio: string;
    stopAudio: string;
    mutedLabel: string;
    playGamesBtn: string;
    gamesTitle: string;
    anotherGame: string;
    returnToTopicPrompt: string;
    returnToChat: string;
    revealHint: string;
    revealAnswer: string;
    revealPunchline: string;
    safetyTitle: string;
    safetySubtitle: string;
    callNow: string;
    trustedPersonHint: string;
    settingsTitle: string;
    languageLabel: string;
    voiceOutputLabel: string;
    humorLabel: string;
    privacyTitle: string;
    privacyPoints: string[];
    deleteSessionBtn: string;
    deleteAllBtn: string;
    confirmDeleteAll: string;
    accountTitle: string;
    guestBadge: string;
    emailPlaceholder: string;
    passwordPlaceholder: string;
    signInEmail: string;
    offlineBanner: string;
    backHome: string;
  }
> = {
  en: {
    brand: 'Sparsha',
    tagline: 'Thoughtful AI Wellness Companion',
    aiNotice: 'AI companion • Not a therapist • No audio stored',
    greetingTitle: 'Hey, I’m here to listen.',
    greetingSubtitle:
      'Share how your day feels—no unsolicited advice, no pressure.',
    tapOrbSpeak: 'Tap the orb to speak',
    listeningHint: 'Listening in English (en-IN)… tap orb to stop',
    typeInstead: 'Type instead',
    speechUnsupported:
      'Voice recognition is unavailable in this browser—text input works right below.',
    chips: [
      { label: 'Just listen', prompt: 'I just want to vent', preferredMode: 'LISTENING' },
      { label: 'Make me laugh', prompt: 'Tell me something funny', preferredMode: 'PLAYFUL' },
      { label: 'I need advice', prompt: 'I need advice', preferredMode: 'GUIDANCE' },
    ],
    modes: {
      LISTENING: 'Listening',
      COMFORT: 'Comfort',
      PLAYFUL: 'Playful',
      GUIDANCE: 'Guidance',
      QUIET: 'Quiet',
      SAFETY: 'Safety Support',
      NORMAL: 'Companion',
    },
    modeDescriptions: {
      LISTENING: 'Reflective listening with zero unsolicited advice.',
      COMFORT: 'Warm validation when things feel heavy.',
      PLAYFUL: 'Light mini-games and gentle jokes as a breather.',
      GUIDANCE: 'Practical, low-pressure ideas when you ask.',
      QUIET: 'Respectful space with brief, calm replies.',
      SAFETY: 'Crisis care resources & direct human support links.',
      NORMAL: 'Balanced friendly conversation.',
    },
    switchModeTitle: 'Choose how Sparsha responds',
    safetyLockedNote:
      'Safety mode stays active for this session. Start a new session whenever you are ready.',
    draftLabel: 'Review or edit what you said before sending:',
    draftPlaceholder: 'Edit your spoken message or type here…',
    send: 'Send',
    clearDraft: 'Clear',
    textPlaceholder: 'Type what’s on your mind…',
    replayAudio: 'Listen',
    stopAudio: 'Stop voice',
    mutedLabel: 'Voice muted',
    playGamesBtn: 'Mini-Games',
    gamesTitle: 'Light Brain Breathers',
    anotherGame: 'Try another one',
    returnToTopicPrompt: 'Ready to check back in on how you were feeling?',
    returnToChat: 'Back to conversation',
    revealHint: 'Show hint',
    revealAnswer: 'Reveal answer',
    revealPunchline: 'Show punchline',
    safetyTitle: 'Get help now — you don’t have to carry this alone',
    safetySubtitle:
      'As an AI companion, I cannot contact emergency services for you. Please reach out to someone you trust nearby or tap below to call directly.',
    callNow: 'Call',
    trustedPersonHint: 'Consider texting or calling a trusted friend, family member, or counselor right now.',
    settingsTitle: 'Settings & Privacy',
    languageLabel: 'Language (Voice & Replies)',
    voiceOutputLabel: 'Speak AI replies aloud',
    humorLabel: 'Allow light jokes & mini-games',
    privacyTitle: 'What we store & your privacy',
    privacyPoints: [
      'Raw microphone audio is NEVER recorded or stored.',
      'Inferred mood cues are used only per turn and NEVER saved permanently.',
      'Conversation messages are NOT stored in browser localStorage.',
      'Only your text messages, current mode, and preferences are stored under your private session, protected by Row Level Security.',
    ],
    deleteSessionBtn: 'Delete my session',
    deleteAllBtn: 'Delete all my data',
    confirmDeleteAll: 'Delete all sessions, messages, and preferences permanently?',
    accountTitle: 'Guest & Account Access',
    guestBadge: 'Signed in anonymously (no profile details needed)',
    emailPlaceholder: 'Email (optional)',
    passwordPlaceholder: 'Password',
    signInEmail: 'Sign in with Email',
    offlineBanner: 'You appear to be offline. Reconnect to continue chatting.',
    backHome: 'Home',
  },
  te: {
    brand: 'స్పర్శ',
    tagline: 'మీ ఆలోచనలు వినే AI సహాయకుడు',
    aiNotice: 'AI సహాయకుడు • థెరపిస్ట్ కాదు • ఆడియో సేవ్ చేయబడదు',
    greetingTitle: 'హాయ్, నేను వినడానికి సిద్ధంగా ఉన్నాను.',
    greetingSubtitle:
      'ఈ రోజు మీకు ఎలా అనిపిస్తుందో చెప్పండి—అడగకుండా సలహాలు ఇవ్వను.',
    tapOrbSpeak: 'మాట్లాడటానికి గోళాన్ని నొక్కండి',
    listeningHint: 'తెలుగులో వింటున్నాను (te-IN)… ఆపడానికి నొక్కండి',
    typeInstead: 'టైప్ చేయండి',
    speechUnsupported:
      'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు—కింద టైప్ చేసి మాట్లాడవచ్చు.',
    chips: [
      { label: 'వినండి చాలు', prompt: 'నా బాధ చెప్పుకోవాలి, సలహా వద్దు', preferredMode: 'LISTENING' },
      { label: 'నవ్వించు', prompt: 'ఒక సరదా జోక్ చెప్పు', preferredMode: 'PLAYFUL' },
      { label: 'సలహా కావాలి', prompt: 'నాకు సలహా కావాలి', preferredMode: 'GUIDANCE' },
    ],
    modes: {
      LISTENING: 'శ్రద్ధగా వింటోంది',
      COMFORT: 'ఓదార్పు',
      PLAYFUL: 'సరదా విరామం',
      GUIDANCE: 'సలహా',
      QUIET: 'నిశ్శబ్దం',
      SAFETY: 'భద్రతా సహాయం',
      NORMAL: 'సహచరుడు',
    },
    modeDescriptions: {
      LISTENING: 'సలహాలు లేకుండా శ్రద్ధగా వింటుంది.',
      COMFORT: 'కష్టమైన సమయంలో ఆప్యాయంగా అర్థం చేసుకుంటుంది.',
      PLAYFUL: 'మనసు తేలికపడటానికి చిన్న ఆటలు మరియు జోకులు.',
      GUIDANCE: 'మీరు అడిగినప్పుడు మాత్రమే చిన్న, సులభమైన ఆలోచనలు.',
      QUIET: 'మీ ప్రశాంతతను గౌరవిస్తూ సంక్షిప్త సమాధానాలు.',
      SAFETY: 'అత్యవసర సహాయ నంబర్లు మరియు మద్దతు కార్డు.',
      NORMAL: 'సహజమైన స్నేహపూర్వక సంభాషణ.',
    },
    switchModeTitle: 'స్పర్శ ఎలా స్పందించాలో ఎంచుకోండి',
    safetyLockedNote:
      'ఈ సెషన్‌లో భద్రతా మోడ్ కొనసాగుతుంది. సిద్ధమైనప్పుడు కొత్త సెషన్ ప్రారంభించవచ్చు.',
    draftLabel: 'పంపే ముందు మీరు చెప్పిన టెక్స్ట్ సరిచూసుకోండి:',
    draftPlaceholder: 'వాయిస్ టెక్స్ట్‌ను ఇక్కడ మార్చవచ్చు లేదా టైప్ చేయవచ్చు…',
    send: 'పంపు',
    clearDraft: 'క్లియర్',
    textPlaceholder: 'మీ మనసులో ఉన్నది ఇక్కడ టైప్ చేయండి…',
    replayAudio: 'వినండి',
    stopAudio: 'ఆపండి',
    mutedLabel: 'వాయిస్ మ్యూట్‌లో ఉంది',
    playGamesBtn: 'చిన్న ఆటలు',
    gamesTitle: 'సరదా బ్రెయిన్ బ్రేక్',
    anotherGame: 'మరో ఆట చూడండి',
    returnToTopicPrompt: 'మళ్ళీ మన సంభాషణకు వెళ్దామా?',
    returnToChat: 'చాట్‌కు తిరిగి వెళ్ళండి',
    revealHint: 'హింట్ చూడండి',
    revealAnswer: 'సమాధానం చూడండి',
    revealPunchline: 'పంచ్‌లైన్ చూడండి',
    safetyTitle: 'ఇప్పుడే సహాయం పొందండి — మీరు ఒంటరిగా లేరు',
    safetySubtitle:
      'నేను ఒక AI సహాయకుడిని మాత్రమే — అత్యవసర సేవలకు స్వయంగా కాల్ చేయలేను. దయచేసి మీకు దగ్గరలో ఉన్న నమ్మకమైన వ్యక్తితో మాట్లాడి కింద ఉన్న నంబర్లకు కాల్ చేయండి.',
    callNow: 'కాల్',
    trustedPersonHint: 'మీకు నమ్మకమైన స్నేహితుడు లేదా కుటుంబ సభ్యుడికి వెంటనే ఫోన్ చేయండి.',
    settingsTitle: 'సెట్టింగ్స్ & గోప్యత',
    languageLabel: 'భాష (వాయిస్ & సమాధానాలు)',
    voiceOutputLabel: 'AI సమాధానాలను బిగ్గరగా చదవండి',
    humorLabel: 'సరదా జోకులు & చిన్న ఆటలను అనుమతించండి',
    privacyTitle: 'మేము ఏమి సేవ్ చేస్తాము & గోప్యత',
    privacyPoints: [
      'మైక్రోఫోన్ ఆడియో ఎప్పుడూ రికార్డ్ లేదా సేవ్ చేయబడదు.',
      'భావోద్వేగ అంచనాలు శాశ్వతంగా డేటాబేస్‌లో సేవ్ చేయబడవు.',
      'సంభాషణ మెసేజ్‌లు బ్రౌజర్ localStorage లో సేవ్ చేయబడవు.',
      'మీ టెక్స్ట్ మెసేజ్‌లు మరియు సెట్టింగ్స్ మాత్రమే Row Level Security తో రక్షించబడతాయి.',
    ],
    deleteSessionBtn: 'ఈ సెషన్‌ను తొలగించు',
    deleteAllBtn: 'నా డేటా మొత్తాన్ని తొలగించు',
    confirmDeleteAll: 'మీ సెషన్లు, మెసేజ్‌లు మరియు సెట్టింగ్స్ అన్నీ శాశ్వతంగా తొలగించాలా?',
    accountTitle: 'గెస్ట్ & ఖాతా వివరాలు',
    guestBadge: 'అజ్ఞాత గెస్ట్‌గా లాగిన్ అయ్యారు (వివరాలు అవసరం లేదు)',
    emailPlaceholder: 'ఈమెయిల్ (ఐచ్ఛికం)',
    passwordPlaceholder: 'పాస్‌వర్డ్',
    signInEmail: 'ఈమెయిల్‌తో సైన్ ఇన్',
    offlineBanner: 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. చాట్ చేయడానికి ఇంటర్నెట్ కనెక్ట్ చేయండి.',
    backHome: 'హోమ్',
  },
};
