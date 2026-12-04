import type { Language, ModeType } from '../types/api';

export const UI_STRINGS: Record<
  Language,
  {
    brand: string;
    tagline: string;
    aiNotice: string;
    greetingTitle: string;
    greetingSubtitle: string;
    publicCtaHint: string;
    signInBtn: string;
    createAccountBtn: string;
    signOutBtn: string;
    recentSessionsTitle: string;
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
    tasksBtn: string;
    tasksTitle: string;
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
    profileSectionTitle: string;
    fullNameLabel: string;
    emailLabel: string;
    saveProfileBtn: string;
    languageLabel: string;
    voiceOutputLabel: string;
    humorLabel: string;
    privacyTitle: string;
    privacyPoints: string[];
    deleteSessionBtn: string;
    deleteAllBtn: string;
    confirmDeleteAll: string;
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
    publicCtaHint: 'Sign in or create a verified account to start your private wellness space.',
    signInBtn: 'Sign In',
    createAccountBtn: 'Create Account',
    signOutBtn: 'Sign Out',
    recentSessionsTitle: 'Your recent conversations',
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
      ENGAGEMENT: 'Engagement',
      GUIDANCE: 'Guidance',
      QUIET: 'Quiet',
      SAFETY: 'Safety Support',
      NORMAL: 'Companion',
    },
    modeDescriptions: {
      LISTENING: 'Reflective listening with zero unsolicited advice.',
      COMFORT: 'Warm validation when things feel heavy.',
      PLAYFUL: 'Light jokes and warm humour when welcomed.',
      ENGAGEMENT: 'Interactive riddles, emoji puzzles, and brain breathers.',
      GUIDANCE: 'Practical, low-pressure ideas and clear answers when you ask.',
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
    tasksBtn: 'Wellness Tasks',
    tasksTitle: 'Gentle Wellness Activities',
    gamesTitle: 'Interactive Mind Breathers',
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
    settingsTitle: 'Profile, Settings & Privacy',
    profileSectionTitle: 'Your Profile',
    fullNameLabel: 'Full name',
    emailLabel: 'Email address',
    saveProfileBtn: 'Save profile',
    languageLabel: 'Language (Voice & Replies)',
    voiceOutputLabel: 'Speak AI replies aloud',
    humorLabel: 'Allow light jokes & mini-games',
    privacyTitle: 'What we store & your privacy',
    privacyPoints: [
      'Raw microphone audio is NEVER recorded or stored.',
      'Inferred mood cues are used only per turn and NEVER saved permanently.',
      'Passwords and conversation messages are NEVER stored in browser localStorage.',
      'Your conversations, profile, and preferences are protected by Supabase Auth and Row Level Security.',
    ],
    deleteSessionBtn: 'Delete current session',
    deleteAllBtn: 'Delete all chat history',
    confirmDeleteAll: 'Permanently delete all your conversation sessions and messages?',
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
    publicCtaHint: 'మీ వ్యక్తిగత సహచరుడిని ఉపయోగించడానికి సైన్ ఇన్ చేయండి లేదా కొత్త ఖాతా తెరవండి.',
    signInBtn: 'సైన్ ఇన్',
    createAccountBtn: 'కొత్త ఖాతా',
    signOutBtn: 'సైన్ అవుట్',
    recentSessionsTitle: 'మీ ఇటీవలి సంభాషణలు',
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
      ENGAGEMENT: 'సరదా ఆటలు',
      GUIDANCE: 'సలహా',
      QUIET: 'నిశ్శబ్దం',
      SAFETY: 'భద్రతా సహాయం',
      NORMAL: 'సహచరుడు',
    },
    modeDescriptions: {
      LISTENING: 'సలహాలు లేకుండా శ్రద్ధగా వింటుంది.',
      COMFORT: 'కష్టమైన సమయంలో ఆప్యాయంగా అర్థం చేసుకుంటుంది.',
      PLAYFUL: 'మీరు కోరుకున్నప్పుడు తేలికపాటి జోకులు.',
      ENGAGEMENT: 'సరదా పొడుపుకథలు, ఎమోజీ పజిల్స్ మరియు ఆటలు.',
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
    tasksBtn: 'చిన్న పనులు',
    tasksTitle: 'ప్రశాంతమైన చిన్న పనులు',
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
    settingsTitle: 'ప్రొఫైల్, సెట్టింగ్స్ & గోప్యత',
    profileSectionTitle: 'మీ ప్రొఫైల్',
    fullNameLabel: 'పూర్తి పేరు',
    emailLabel: 'ఈమెయిల్',
    saveProfileBtn: 'ప్రొఫైల్ సేవ్ చేయండి',
    languageLabel: 'భాష (వాయిస్ & సమాధానాలు)',
    voiceOutputLabel: 'AI సమాధానాలను బిగ్గరగా చదవండి',
    humorLabel: 'సరదా జోకులు & చిన్న ఆటలను అనుమతించండి',
    privacyTitle: 'మేము ఏమి సేవ్ చేస్తాము & గోప్యత',
    privacyPoints: [
      'మైక్రోఫోన్ ఆడియో ఎప్పుడూ రికార్డ్ లేదా సేవ్ చేయబడదు.',
      'భావోద్వేగ అంచనాలు శాశ్వతంగా డేటాబేస్‌లో సేవ్ చేయబడవు.',
      'పాస్‌వర్డ్‌లు మరియు సంభాషణ మెసేజ్‌లు localStorage లో సేవ్ చేయబడవు.',
      'మీ మెసేజ్‌లు Supabase Auth మరియు Row Level Security ద్వారా రక్షించబడతాయి.',
    ],
    deleteSessionBtn: 'ప్రస్తుత సెషన్‌ను తొలగించు',
    deleteAllBtn: 'సంభాషణలన్నీ తొలగించు',
    confirmDeleteAll: 'మీ అన్ని సెషన్లు మరియు మెసేజ్‌లను శాశ్వతంగా తొలగించాలా?',
    offlineBanner: 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. చాట్ చేయడానికి ఇంటర్నెట్ కనెక్ట్ చేయండి.',
    backHome: 'హోమ్',
  },
};
