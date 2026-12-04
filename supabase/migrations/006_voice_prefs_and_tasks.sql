-- 006_voice_prefs_and_tasks.sql
-- Adds personal voice/speech preferences, concise response & auto-language preferences,
-- expanded interactive mini-game types (word_game, memory_challenge, trivia, quick_quiz),
-- and Wellness Tasks & Activity completion logs with strict RLS.

-- 1. Extend public.profiles with personalization columns
alter table public.profiles
    add column if not exists preferred_voice_id text not null default 'en-IN-NeerjaExpressiveNeural',
    add column if not exists speech_rate numeric(3,2) not null default 1.00,
    add column if not exists language_mode text not null default 'auto',
    add column if not exists response_length text not null default 'short',
    add column if not exists sound_enabled boolean not null default true,
    add column if not exists games_enabled boolean not null default true,
    add column if not exists tasks_enabled boolean not null default true;

do $$
begin
    if not exists (
        select 1 from pg_constraint where conname = 'profiles_speech_rate_check'
    ) then
        alter table public.profiles
            add constraint profiles_speech_rate_check
            check (speech_rate >= 0.70 and speech_rate <= 1.40);
    end if;

    if not exists (
        select 1 from pg_constraint where conname = 'profiles_language_mode_check'
    ) then
        alter table public.profiles
            add constraint profiles_language_mode_check
            check (language_mode in ('en', 'te', 'auto'));
    end if;

    if not exists (
        select 1 from pg_constraint where conname = 'profiles_response_length_check'
    ) then
        alter table public.profiles
            add constraint profiles_response_length_check
            check (response_length in ('short', 'balanced', 'detailed'));
    end if;
end $$;

-- 2. Expand games catalog types to support all 6 interactive mini-games
alter table public.games
    drop constraint if exists games_game_type_check;

alter table public.games
    add constraint games_game_type_check check (
        game_type in (
            'would_you_rather',
            'emoji_guess',
            'riddle',
            'joke',
            'word_game',
            'memory_challenge',
            'trivia',
            'quick_quiz'
        )
    );

-- Seed interactive word_game, memory_challenge, trivia, and quick_quiz entries idempotently
insert into public.games (game_type, language, content, is_approved)
select v.game_type, v.language, v.content::jsonb, true
from (
    values
    -- WORD GAMES (EN)
    ('word_game', 'en', '{"title": "Word Association", "prompt": "Say or pick a calm word connected to OCEAN", "seed_word": "OCEAN", "hint": "Think blue skies, gentle waves, or quiet beaches", "options": ["Waves", "Breeze", "Horizon", "Keyboard"], "accepted_words": ["waves", "breeze", "horizon", "water", "sea", "tide", "calm", "sand"], "explanation": "Ocean effortlessly evokes rhythm, breeze, and open space."}'),
    ('word_game', 'en', '{"title": "Unscramble the Word", "prompt": "Unscramble these letters into a cozy warm drink: H C A I", "seed_word": "CHAI", "hint": "Best paired with rain or pakoras", "options": ["Chai", "Chip", "Chair"], "answer": "Chai", "accepted_words": ["chai"], "explanation": "C-H-A-I — cozy comfort in a cup!"}'),
    -- WORD GAMES (TE)
    ('word_game', 'te', '{"title": "పదబంధం (Word Link)", "prompt": "వర్షం అన్న పదానికి సరిపోయే అందమైన పదాన్ని ఎంచుకోండి", "seed_word": "వర్షం", "hint": "ఆకాశం, చల్లని గాలి లేదా ఇంద్రధనుస్సు గురించి ఆలోచించండి", "options": ["చినుకు", "మట్టి వాసన", "ఇంద్రధనుస్సు", "కంప్యూటర్"], "accepted_words": ["చినుకు", "మట్టి వాసన", "ఇంద్రధనుస్సు", "మేఘం"], "explanation": "వర్షపు చినుకులు మరియు మట్టి వాసన మనసుకు హాయినిస్తాయి."}'),
    -- MEMORY CHALLENGE (EN)
    ('memory_challenge', 'en', '{"title": "3-Item Calm Recall", "prompt": "Take 5 seconds to picture these 3 items, then recall them!", "items": ["Warm Lantern", "Mango Leaf", "Paper Boat"], "reveal_seconds": 5, "question": "Which item was NOT in the list?", "options": ["Silver Spoon", "Warm Lantern", "Paper Boat"], "answer": "Silver Spoon", "explanation": "Great focus! The 3 items were Warm Lantern, Mango Leaf, and Paper Boat."}'),
    ('memory_challenge', 'en', '{"title": "Cozy Sequence Recall", "prompt": "Remember these 4 comforting sights before clicking Ready!", "items": ["Teacup", "Notebook", "Raindrop", "Starlight"], "reveal_seconds": 6, "question": "Which item was second in the sequence?", "options": ["Notebook", "Raindrop", "Starlight"], "answer": "Notebook", "explanation": "Sharp memory! Teacup -> Notebook -> Raindrop -> Starlight."}'),
    -- MEMORY CHALLENGE (TE)
    ('memory_challenge', 'te', '{"title": "జ్ఞాపకశక్తి ఆట", "prompt": "ఈ 3 వస్తువులను 5 సెకన్ల పాటు గుర్తుంచుకోండి!", "items": ["మల్లెపూవు", "కాగితపు పడవ", "వేడి కాఫీ"], "reveal_seconds": 5, "question": "వీటిలో పై జాబితాలో లేనిది ఏది?", "options": ["సైకిల్", "మల్లెపూవు", "కాగితపు పడవ"], "answer": "సైకిల్", "explanation": "అద్భుతం! జాబితాలో మల్లెపూవు, కాగితపు పడవ, వేడి కాఫీ ఉన్నాయి."}'),
    -- TRIVIA (EN)
    ('trivia', 'en', '{"question": "Which spice gives masala chai its signature warm, sweet aroma?", "hint": "Often green pods crushed fresh", "options": ["Cardamom", "Turmeric", "Mustard seed"], "answer": "Cardamom", "explanation": "Green cardamom pods add that unmistakable comforting chai fragrance."}'),
    ('trivia', 'en', '{"question": "Approximately how long does light from the Sun take to reach Earth?", "hint": "Less than ten minutes", "options": ["About 8 minutes", "About 2 hours", "About 5 seconds"], "answer": "About 8 minutes", "explanation": "Sunlight travels across 150 million km in roughly 8 minutes and 20 seconds."}'),
    -- TRIVIA (TE)
    ('trivia', 'te', '{"question": "మన సౌరమండలంలో అతిపెద్ద గ్రహం ఏది?", "hint": "బృహస్పతి అని కూడా పిలుస్తారు", "options": ["గురు గ్రహం (Jupiter)", "శుక్ర గ్రహం (Venus)", "బుధ గ్రహం (Mercury)"], "answer": "గురు గ్రహం (Jupiter)", "explanation": "గురు గ్రహం మన సౌరమండలంలో అన్నింటికంటే పెద్దది!"}'),
    -- QUICK QUIZ (EN)
    ('quick_quiz', 'en', '{"title": "2-Question Cozy Check-In Quiz", "questions": [{"q": "What is one simple way people reset after staring at screens?", "options": ["Look 20 feet away for 20 seconds", "Turn brightness to 100%", "Skip drinking water"], "answer": "Look 20 feet away for 20 seconds"}, {"q": "Which animal is famous for sleeping up to 20 hours a day peacefully?", "options": ["Koala", "Cheetah", "Dolphin"], "answer": "Koala"}]}'),
    -- QUICK QUIZ (TE)
    ('quick_quiz', 'te', '{"title": "చిన్న సరదా క్విజ్", "questions": [{"q": "ఇంద్రధనుస్సులో మొత్తం ఎన్ని రంగులు ఉంటాయి?", "options": ["7 రంగులు", "5 రంగులు", "9 రంగులు"], "answer": "7 రంగులు"}, {"q": "భూమికి అతి దగ్గరగా ఉన్న నక్షత్రం ఏది?", "options": ["సూర్యుడు", "చంద్రుడు", "ధ్రువ నక్షత్రం"], "answer": "సూర్యుడు"}]}')
) as v(game_type, language, content)
where not exists (
    select 1 from public.games g
    where g.game_type = v.game_type
      and g.language = v.language
      and g.content = v.content::jsonb
);

-- 3. Curated Wellness Tasks catalog (non-clinical, gentle optional activities)
create table if not exists public.wellness_tasks (
    id text primary key,
    category text not null check (category in ('breathing', 'hydration', 'movement', 'reflection', 'calm', 'rest')),
    duration_seconds integer not null check (duration_seconds > 0),
    title_en text not null,
    title_te text not null,
    description_en text not null,
    description_te text not null,
    steps_en jsonb not null,
    steps_te jsonb not null,
    is_active boolean not null default true,
    sort_order integer not null default 0,
    created_at timestamptz not null default now()
);

-- 4. User wellness activity completion history
create table if not exists public.user_task_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    task_id text not null references public.wellness_tasks(id) on delete restrict,
    status text not null check (status in ('started', 'completed', 'skipped', 'cancelled')),
    note text null,
    duration_spent_seconds integer null,
    started_at timestamptz not null default now(),
    completed_at timestamptz null,
    updated_at timestamptz not null default now()
);

create index if not exists idx_wellness_tasks_active_order
    on public.wellness_tasks(sort_order asc)
    where is_active = true;

create index if not exists idx_user_task_logs_user_started
    on public.user_task_logs(user_id, started_at desc);

create index if not exists idx_user_task_logs_task_id
    on public.user_task_logs(task_id);

-- RLS & grants
alter table public.wellness_tasks enable row level security;
alter table public.user_task_logs enable row level security;

revoke all on public.wellness_tasks, public.user_task_logs from anon;
grant select on public.wellness_tasks to authenticated;
grant select, insert, update, delete on public.user_task_logs to authenticated;

drop policy if exists "wellness_tasks_select_active" on public.wellness_tasks;
create policy "wellness_tasks_select_active"
    on public.wellness_tasks for select
    to authenticated
    using (
        is_active = true
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "user_task_logs_select_own" on public.user_task_logs;
create policy "user_task_logs_select_own"
    on public.user_task_logs for select
    to authenticated
    using (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "user_task_logs_insert_own" on public.user_task_logs;
create policy "user_task_logs_insert_own"
    on public.user_task_logs for insert
    to authenticated
    with check (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "user_task_logs_update_own" on public.user_task_logs;
create policy "user_task_logs_update_own"
    on public.user_task_logs for update
    to authenticated
    using (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    )
    with check (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop policy if exists "user_task_logs_delete_own" on public.user_task_logs;
create policy "user_task_logs_delete_own"
    on public.user_task_logs for delete
    to authenticated
    using (
        (select auth.uid()) = user_id
        and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
    );

drop trigger if exists trg_touch_user_task_logs_updated_at on public.user_task_logs;
create trigger trg_touch_user_task_logs_updated_at
    before update on public.user_task_logs
    for each row execute function private.touch_updated_at();

-- Seed 8 curated wellness activities idempotently
insert into public.wellness_tasks (
    id, category, duration_seconds,
    title_en, title_te,
    description_en, description_te,
    steps_en, steps_te,
    is_active, sort_order
)
values
(
    'breathing-break', 'breathing', 60,
    'Short Breathing Break', 'చిన్న శ్వాస విరామం',
    'A calm one-minute pause with slow inhales and unhurried exhales.',
    'నెమ్మదిగా గాలి పీల్చుకుని వదిలే ఒక నిమిషపు ప్రశాంత విరామం.',
    '["Sit comfortably and drop your shoulders.", "Breathe in gently for 4 seconds.", "Breathe out slowly for 6 seconds.", "Repeat four calm cycles at your own pace."]'::jsonb,
    '["హాయిగా కూర్చుని భుజాలను వదులుగా ఉంచండి.", "4 సెకన్ల పాటు నెమ్మదిగా శ్వాస తీసుకోండి.", "6 సెకన్ల పాటు మెల్లగా శ్వాస వదలండి.", "మీ సౌకర్యాన్ని బట్టి 4 సార్లు ఇలా చేయండి."]'::jsonb,
    true, 1
),
(
    'drink-water', 'hydration', 30,
    'Drink a Glass of Water', 'ఒక గ్లాసు నీళ్ళు తాగండి',
    'Step away for half a minute and hydrate slowly.',
    'కాసేపు ఆగి ఒక గ్లాసు మంచి నీళ్ళు నెమ్మదిగా తాగండి.',
    '["Pour a fresh glass of cool or room-temperature water.", "Take three unhurried sips.", "Notice your shoulders relaxing as you pause."]'::jsonb,
    '["ఒక గ్లాసు మంచి నీళ్ళు తీసుకోండి.", "ఆగకుండా నెమ్మదిగా మూడు గుక్కలు తాగండి.", "చిన్న విరామంతో హాయిగా శ్వాస తీసుకోండి."]'::jsonb,
    true, 2
),
(
    'short-walk', 'movement', 180,
    '3-Minute Fresh Air Walk', '3 నిమిషాల చిన్న నడక',
    'Stretch your legs around your room, balcony, or hallway.',
    'గదిలో లేదా బాల్కనీలో మూడు నిమిషాల పాటు నెమ్మదిగా నడవండి.',
    '["Stand up gently from your chair or bed.", "Walk slowly around your room or step near a window.", "Look at something distant and notice five colors around you."]'::jsonb,
    '["కూర్చున్న చోటు నుండి నెమ్మదిగా లేవండి.", "గదిలో లేదా కిటికీ దగ్గర మెల్లగా నడవండి.", "దూరంగా ఉన్న ఏదైనా చూసి, చుట్టూ ఉన్న ఐదు రంగులను గమనించండి."]'::jsonb,
    true, 3
),
(
    'write-thoughts', 'reflection', 120,
    'Jot Down 3 Thoughts', '3 ఆలోచనలు రాయండి',
    'Untangle your head by noting three small thoughts on paper or here.',
    'మనసులో ఉన్న మూడు చిన్న ఆలోచనలను కాగితంపై లేదా ఇక్కడ రాసుకోండి.',
    '["Pick any 3 things currently sitting on your mind.", "Name them in short honest phrases — no need for neat sentences.", "Look at them and choose just one tiny thing that can wait."]'::jsonb,
    '["ప్రస్తుతం మనసులో ఉన్న ఏవైనా 3 విషయాలను గుర్తించండి.", "చిన్న పదాల్లో వాటిని రాసుకోండి — పెద్ద వాక్యాలు అవసరం లేదు.", "వాటిలో ఇప్పుడే చేయనవసరం లేని ఒక విషయాన్ని పక్కన పెట్టండి."]'::jsonb,
    true, 4
),
(
    'relaxing-sounds', 'calm', 120,
    'Listen to Relaxing Sounds', 'ప్రశాంతమైన శబ్దాలు వినండి',
    'Rest your eyes for two minutes with gentle ambient rain or soft chimes.',
    'వర్షం లేదా మృదువైన ప్రకృతి శబ్దాలను రెండు నిమిషాలు కళ్ళు మూసుకుని వినండి.',
    '["Tap Play Ambient Calm below or look out a quiet window.", "Soften your gaze or close your eyes gently.", "Let ambient sound fill the background for two minutes."]'::jsonb,
    '["క్రింద ఉన్న ప్రశాంత ధ్వనిని ప్లే చేయండి లేదా కిటికీ బయట చూడండి.", "కళ్ళను మెల్లగా మూసి ఉంచండి.", "రెండు నిమిషాల పాటు ఆ ప్రశాంతతను ఆస్వాదించండి."]'::jsonb,
    true, 5
),
(
    'screen-break', 'rest', 60,
    'Quick Screen Break', 'స్క్రీన్ నుండి చిన్న విరామం',
    'Give your eyes a gentle 60-second rest away from bright pixels.',
    'కళ్ళకు విశ్రాంతినిచ్చేలా 60 సెకన్ల పాటు స్క్రీన్ పక్కన పెట్టండి.',
    '["Look away from your phone or laptop toward a soft, distant spot.", "Blink slowly a few times to ease eye dryness.", "Return only when your eyes feel rested."]'::jsonb,
    '["ఫోన్ లేదా లాప్‌టాప్ నుండి చూపు తిప్పి దూరంగా చూడండి.", "కనురెప్పలను నెమ్మదిగా రెండు మూడు సార్లు ఆర్పండి.", "కళ్ళు హాయిగా అనిపించాకే మళ్ళీ చూడండి."]'::jsonb,
    true, 6
),
(
    'gratitude-moment', 'reflection', 90,
    'Small Gratitude Pause', 'చిన్న కృతజ్ఞతా క్షణం',
    'Notice one tiny comforting detail from today, no matter how ordinary.',
    'ఈ రోజు జరిగిన ఏదైనా ఒక చిన్న మంచి విషయాన్ని గుర్తు చేసుకోండి.',
    '["Think of one small thing that was okay or gentle today (a cup of tea, quiet breeze, a kind message).", "Hold onto that small moment for a breath."]'::jsonb,
    '["ఈ రోజు మీకు నచ్చిన ఒక చిన్న విషయాన్ని (వేడి టీ, చల్లని గాలి, ఒక మంచి మాట) గుర్తు చేసుకోండి.", "ఆ మంచి క్షణాన్ని ఒక శ్వాస పాటు మనసులో నిలుపుకోండి."]'::jsonb,
    true, 7
),
(
    'short-stretch', 'movement', 60,
    'Gentle Neck & Shoulder Reset', 'మెడ మరియు భుజాల సడలింపు',
    'Release stiffness from sitting by rolling shoulders gently.',
    'కూర్చుని ఉండటం వల్ల వచ్చిన బిగుతును తగ్గించుకోవడానికి భుజాలను మెల్లగా కదపండి.',
    '["Roll both shoulders slowly backward 4 times.", "Gently tilt your ear toward each shoulder for 5 seconds.", "Wiggle your fingers and shake out any tension."]'::jsonb,
    '["రెండు భుజాలను నెమ్మదిగా వెనుకకు 4 సార్లు తిప్పండి.", "మెడను కుడి, ఎడమ వైపులకు 5 సెకన్ల పాటు మెల్లగా వంచండి.", "చేతి వేళ్ళను కదిలిస్తూ శరీరాన్ని వదులుగా ఉంచండి."]'::jsonb,
    true, 8
)
on conflict (id) do update set
    category = excluded.category,
    duration_seconds = excluded.duration_seconds,
    title_en = excluded.title_en,
    title_te = excluded.title_te,
    description_en = excluded.description_en,
    description_te = excluded.description_te,
    steps_en = excluded.steps_en,
    steps_te = excluded.steps_te,
    is_active = excluded.is_active,
    sort_order = excluded.sort_order;
