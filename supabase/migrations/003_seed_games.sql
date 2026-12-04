-- 003_seed_games.sql
-- Curated, culturally warm mini-games & jokes in English (en) and Telugu (te).
-- Counts:
--   would_you_rather: 10 en + 10 te = 20
--   emoji_guess:      10 en + 10 te = 20
--   riddle:           10 en + 10 te = 20
--   joke:             15 en + 15 te = 30
-- Total: 90 approved records

-- Clear previous unreferenced seed runs if re-seeding cleanly in dev
delete from public.games;

insert into public.games (game_type, language, content, is_approved) values
-- ============================================================
-- WOULD YOU RATHER — ENGLISH (10)
-- ============================================================
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Live in a cozy treehouse with fast Wi-Fi", "option_b": "Live on a peaceful houseboat with endless chai", "follow_up": "Classic cozy debate! Which vibe feels more like you today?"}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Only speak in movie dialogues for one day", "option_b": "Only communicate using funny GIFs and emojis for one day", "follow_up": "Now imagine ordering dosa like that!"}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Have a personal cloud that drops cool shade over you in summer", "option_b": "Have shoes that always teleport you home in 5 seconds", "follow_up": "Zero traffic jams sounds tempting, honestly."}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Eat hot crispy pakoras every rainy evening", "option_b": "Eat fresh mango ice cream every sunny afternoon", "follow_up": "Tough culinary choice—both are elite snacks."}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Understand what stray dogs and cats are thinking", "option_b": "Be able to hum any song and instantly play every instrument", "follow_up": "Pets probably have very strong opinions about snack schedules."}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Wake up fluent in five new languages", "option_b": "Wake up able to cook any dish from memory without a recipe", "follow_up": "Food or languages—both open up the whole world."}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Have every traffic light turn green whenever you approach", "option_b": "Always find the exact right song playing on the radio", "follow_up": "Green lights all the way might be a real superpower."}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Spend a Sunday reading in a quiet mountain cabin", "option_b": "Spend a Sunday exploring a cheerful night food market", "follow_up": "Quiet hills or sizzling street food—both sound great."}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Have an endless supply of warm socks straight from the dryer", "option_b": "Have a pillow that stays perfectly cool on both sides forever", "follow_up": "The cool-pillow magic is undefeated on warm nights."}', true),
('would_you_rather', 'en', '{"prompt": "Would you rather...", "option_a": "Travel 100 years into the past for a weekend", "option_b": "Travel 100 years into the future for a weekend", "follow_up": "Hope they still have filter coffee in 2126!"}', true),

-- ============================================================
-- WOULD YOU RATHER — TELUGU (10)
-- ============================================================
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "వర్షం పడుతున్నప్పుడు వేడివేడి మిరపకాయ బజ్జీలు తినడం", "option_b": "సాయంత్రం చల్లని గాలిలో మంచి ఫిల్టర్ కాఫీ తాగడం", "follow_up": "రెండూ భలే మజాగా ఉంటాయి కదా!"}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "ఒక రోజు మొత్తం కేవలం సినిమా డైలాగులతోనే మాట్లాడటం", "option_b": "ఒక రోజు మొత్తం కేవలం ఎమోజీలతోనే మెసేజ్ చేయడం", "follow_up": "సినిమా డైలాగులైతే ఇంట్లో వాళ్ళు నవ్వుతూనే ఉంటారు!"}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "ట్రాఫిక్ లేకుండా ఎక్కడికైనా 5 నిమిషాల్లో వెళ్ళే శక్తి", "option_b": "ఎప్పుడు కావాలంటే అప్పుడు రుచికరమైన దోసె ప్రత్యక్షమయ్యే శక్తి", "follow_up": "రెండూ సూపర్ పవర్సే! ఏది ముందు కావాలి?"}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "కొండల మధ్య నిశ్శబ్దంగా ఉండే చిన్న ఇంట్లో వారాంతం గడపడం", "option_b": "సముద్రపు అలల శబ్దం వింటూ బీచ్ పక్కన గడపడం", "follow_up": "ప్రకృతి దగ్గర ఉంటే మనసు ఎంతో ప్రశాంతంగా ఉంటుంది."}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "చిన్నపిల్లలు మరియు పక్షుల భాష అర్థమయ్యే శక్తి", "option_b": "ఏ పుస్తకం చదివినా ఒక్కసారికే గుర్తుండిపోయే శక్తి", "follow_up": "పిచ్చుకలు ఏం కబుర్లు చెప్పుకుంటాయో వింటే భలే సరదాగా ఉంటుంది!"}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "ప్రతి రోజు కొత్త దేశపు వంటకాలు రుచి చూడటం", "option_b": "ప్రతి నెల ఒక కొత్త సంగీత వాయిద్యం నేర్చుకోవడం", "follow_up": "రుచులా లేక రాగాలా — రెండూ అద్భుతమే!"}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "ఎప్పుడూ చల్లగా ఉండే దిండుతో హాయిగా నిద్రపోవడం", "option_b": "ఎప్పుడూ మంచి మసాలా చాయ్ అందించే మ్యాజిక్ కప్పు", "follow_up": "వేసవి రాత్రుల్లో చల్లని దిండు ఒక వరమే!"}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "100 ఏళ్ల వెనక్కి వెళ్లి పాత కాలాన్ని చూడటం", "option_b": "100 ఏళ్ల ముందుకు వెళ్లి భవిష్యత్తును చూడటం", "follow_up": "భవిష్యత్తులో ఫ్లయింగ్ కార్లు ఉంటాయేమో చూడాలి!"}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "పాత క్లాసిక్ తెలుగు పాటలు వింటూ లాంగ్ డ్రైవ్", "option_b": "స్నేహితులతో కలిసి ఇష్టమైన సినిమా మళ్ళీ చూడటం", "follow_up": "మంచి పాటలు మూడ్‌ని క్షణాల్లో మార్చేస్తాయి!"}', true),
('would_you_rather', 'te', '{"prompt": "మీరు ఏది ఎంచుకుంటారు?", "option_a": "ఎప్పుడూ వాడిపోని రంగురంగుల పూల తోట ఇంట్లో ఉండటం", "option_b": "పైకప్పు మీద నుండి రాత్రిపూట నక్షత్రాలు స్పష్టంగా కనిపించడం", "follow_up": "నక్షత్రాలను చూస్తూ కూర్చోవడం భలే హాయిగా ఉంటుంది."}', true),

-- ============================================================
-- EMOJI GUESS — ENGLISH (10)
-- ============================================================
('emoji_guess', 'en', '{"emojis": "🌧️☕🎶", "hint": "A cozy evening ritual", "options": ["Rainy day chai & music", "Morning gym workout", "Beach volleyball"], "answer": "Rainy day chai & music", "explanation": "Rain + hot cup + music = instant cozy mood."}', true),
('emoji_guess', 'en', '{"emojis": "🦁👑🌅", "hint": "Classic animated movie", "options": ["The Lion King", "Finding Nemo", "Toy Story"], "answer": "The Lion King", "explanation": "Lion + Crown + Sunrise = Hakuna Matata!"}', true),
('emoji_guess', 'en', '{"emojis": "🕷️🧑🕸️", "hint": "Friendly neighborhood superhero", "options": ["Spider-Man", "Batman", "Iron Man"], "answer": "Spider-Man", "explanation": "Spider + hero + web = Spider-Man!"}', true),
('emoji_guess', 'en', '{"emojis": "🥭👑🌞", "hint": "Beloved Indian summer treat", "options": ["King of Fruits (Mango)", "Winter Soup", "Chocolate Cake"], "answer": "King of Fruits (Mango)", "explanation": "Mango + crown + summer sun = Mango season!"}', true),
('emoji_guess', 'en', '{"emojis": "🚂⚡🦉", "hint": "Famous magical boarding school story", "options": ["Harry Potter", "Jurassic Park", "Space Jam"], "answer": "Harry Potter", "explanation": "Hogwarts Express, lightning bolt, and Hedwig the owl!"}', true),
('emoji_guess', 'en', '{"emojis": "🏏🏆🇮🇳", "hint": "A celebratory sports moment", "options": ["India winning the cricket trophy", "Chess championship", "Badminton doubles"], "answer": "India winning the cricket trophy", "explanation": "Bat, trophy, and tricolour!"}', true),
('emoji_guess', 'en', '{"emojis": "🍿🎬🌙", "hint": "Weekend relaxation plan", "options": ["Late-night movie marathon", "Dentist visit", "Grocery shopping"], "answer": "Late-night movie marathon", "explanation": "Popcorn + cinema + moon = cozy movie night."}', true),
('emoji_guess', 'en', '{"emojis": "🚀🌕⭐", "hint": "Exploring beyond Earth", "options": ["Moon mission", "Submarine ride", "Mountain biking"], "answer": "Moon mission", "explanation": "Rocket to the moon and stars!"}', true),
('emoji_guess', 'en', '{"emojis": "🐼🥋🥟", "hint": "Funny martial-arts animated movie", "options": ["Kung Fu Panda", "Frozen", "Cars"], "answer": "Kung Fu Panda", "explanation": "Panda + martial arts + dumplings!"}', true),
('emoji_guess', 'en', '{"emojis": "🌈☔☀️", "hint": "What appears after a storm", "options": ["Rainbow after the rain", "Snowstorm", "Desert wind"], "answer": "Rainbow after the rain", "explanation": "Rain meets sunshine to paint a rainbow."}', true),

-- ============================================================
-- EMOJI GUESS — TELUGU (10)
-- ============================================================
('emoji_guess', 'te', '{"emojis": "🌧️🌶️☕", "hint": "వర్షాకాలంలో మనందరికీ ఇష్టమైనది", "options": ["వర్షంలో వేడి బజ్జీ & చాయ్", "ఎండాకాలం ఐస్ క్రీమ్", "ఉదయం వ్యాయామం"], "answer": "వర్షంలో వేడి బజ్జీ & చాయ్", "explanation": "వాన, మిర్చి బజ్జీ, వేడి చాయ్ — తిరుగులేని కాంబినేషన్!"}', true),
('emoji_guess', 'te', '{"emojis": "🦁👑🌅", "hint": "ప్రసిద్ధ యానిమేషన్ సినిమా", "options": ["ది లయన్ కింగ్", "ఫైండింగ్ నీమో", "జంగిల్ బుక్"], "answer": "ది లయన్ కింగ్", "explanation": "సింహం + కిరీటం + సూర్యోదయం = లయన్ కింగ్!"}', true),
('emoji_guess', 'te', '{"emojis": "🥭🌞😋", "hint": "ఎండాకాలం పండ్ల రాజు", "options": ["మామిడి పండు", "ద్రాక్ష", "యాపిల్"], "answer": "మామిడి పండు", "explanation": "వేసవి అంటేనే బంగినపల్లి మామిడి పండ్లు!"}', true),
('emoji_guess', 'te', '{"emojis": "🏏🏆🎉", "hint": "ఆటలో గెలుపు ఆనందం", "options": ["క్రికెట్ కప్ గెలుపు", "పరీక్షల సమయం", "ట్రాఫిక్ జామ్"], "answer": "క్రికెట్ కప్ గెలుపు", "explanation": "బ్యాట్ + ట్రోఫీ + సంబరాలు = క్రికెట్ విజయం!"}', true),
('emoji_guess', 'te', '{"emojis": "🚂🌙✨", "hint": "ప్రయాణపు రాత్రి దృశ్యం", "options": ["రాత్రి రైలు ప్రయాణం", "విమాన ప్రయాణం", "సైకిల్ రేసు"], "answer": "రాత్రి రైలు ప్రయాణం", "explanation": "వెన్నెల రాత్రిలో కిటికీ పక్కన రైలు ప్రయాణం!"}', true),
('emoji_guess', 'te', '{"emojis": "🍿🎬🛋️", "hint": "ఆదివారం సాయంత్రం ప్లాన్", "options": ["ఇంట్లో సినిమా చూడటం", "మార్కెట్‌కు వెళ్లడం", "ఆఫీసు పని"], "answer": "ఇంట్లో సినిమా చూడటం", "explanation": "పాప్‌కార్న్ + సినిమా + సోఫా = ఫుల్ చిల్!"}', true),
('emoji_guess', 'te', '{"emojis": "🪔✨🏠", "hint": "వెలుగుల పండుగ", "options": ["దీపావళి", "హోలీ", "సంక్రాంతి"], "answer": "దీపావళి", "explanation": "ఇల్లంతా దీపాల కాంతులతో మెరిసే పండుగ దీపావళి!"}', true),
('emoji_guess', 'te', '{"emojis": "🪁🌾🌞", "hint": "జనవరిలో వచ్చే పెద్ద పండుగ", "options": ["సంక్రాంతి", "దీపావళి", "వినాయక చవితి"], "answer": "సంక్రాంతి", "explanation": "గాలిపటాలు + కొత్త పంట = సంక్రాంతి సందడి!"}', true),
('emoji_guess', 'te', '{"emojis": "🌈☔🌤️", "hint": "వాన తగ్గిన తర్వాత ఆకాశంలో కనిపించేది", "options": ["ఇంద్రధనుస్సు", "ఉరుము", "మంచు"], "answer": "ఇంద్రధనుస్సు", "explanation": "చినుకులు మరియు ఎండ కలిస్తే ఇంద్రధనుస్సు వస్తుంది!"}', true),
('emoji_guess', 'te', '{"emojis": "🐼🥋🥟", "hint": "సరదా మార్షల్ ఆర్ట్స్ సినిమా", "options": ["కుంగ్ ఫూ పాండా", "టామ్ అండ్ జెర్రీ", "స్పైడర్ మ్యాన్"], "answer": "కుంగ్ ఫూ పాండా", "explanation": "పాండా + మార్షల్ ఆర్ట్స్ = కుంగ్ ఫూ పాండా!"}', true),

-- ============================================================
-- RIDDLES — ENGLISH (10)
-- ============================================================
('riddle', 'en', '{"question": "What has keys that open no locks?", "hint": "It makes music!", "options": ["A piano", "A suitcase", "A padlock"], "answer": "A piano", "explanation": "A piano has 88 keys, yet opens zero doors."}', true),
('riddle', 'en', '{"question": "What gets wetter the more it dries?", "hint": "You use it after a shower.", "options": ["A towel", "A sponge", "A cloud"], "answer": "A towel", "explanation": "As a towel dries you off, it gets wet itself!"}', true),
('riddle', 'en', '{"question": "What has hands but cannot clap?", "hint": "It hangs on the wall or sits on your wrist.", "options": ["A clock", "A chair", "A glove"], "answer": "A clock", "explanation": "Hour hand and minute hand—no clapping though!"}', true),
('riddle', 'en', '{"question": "I speak without a mouth and hear without ears. What am I?", "hint": "Try shouting in a canyon.", "options": ["An echo", "A radio", "A breeze"], "answer": "An echo", "explanation": "An echo repeats your voice without having a mouth or ears."}', true),
('riddle', 'en', '{"question": "What has a neck but no head?", "hint": "Found in your kitchen or fridge.", "options": ["A bottle", "A giraffe", "A broom"], "answer": "A bottle", "explanation": "Every bottle has a neck and a cap, no head!"}', true),
('riddle', 'en', '{"question": "The more you take away from me, the bigger I grow. What am I?", "hint": "Think of digging in a garden.", "options": ["A hole", "A balloon", "A mountain"], "answer": "A hole", "explanation": "Every scoop of soil makes the hole larger!"}', true),
('riddle', 'en', '{"question": "What goes up when the rain comes down?", "hint": "You carry it on monsoon walks.", "options": ["An umbrella", "A kite", "A paper boat"], "answer": "An umbrella", "explanation": "Rain drops down, umbrellas pop right up!"}', true),
('riddle', 'en', '{"question": "What has one eye but cannot see?", "hint": "Used for stitching clothes.", "options": ["A needle", "A mirror", "A camera"], "answer": "A needle", "explanation": "The thread passes through the eye of a needle."}', true),
('riddle', 'en', '{"question": "What travels around the world while staying in one corner?", "hint": "Look at an old-fashioned envelope.", "options": ["A postage stamp", "A compass", "An airplane"], "answer": "A postage stamp", "explanation": "A stamp sits in the corner of a letter yet travels everywhere!"}', true),
('riddle', 'en', '{"question": "What is full of holes yet still holds water?", "hint": "Helps wash dishes.", "options": ["A sponge", "A basket", "A bucket"], "answer": "A sponge", "explanation": "A sponge is packed with tiny holes that soak up water."}', true),

-- ============================================================
-- RIDDLES — TELUGU (10)
-- ============================================================
('riddle', 'te', '{"question": "తల లేని రాజుకు కిరీటం ఉంది — ఏమిటది?", "hint": "ఇది ఒక తీయని పండు!", "options": ["అనాసపండు (పైనాపిల్)", "మామిడి", "కొబ్బరికాయ"], "answer": "అనాసపండు (పైనాపిల్)", "explanation": "పైనాపిల్ పైన ఆకులు కిరీటంలా ఉంటాయి!"}', true),
('riddle', 'te', '{"question": "తాళాలు వేయలేని తాళపు చెవి ఏమిటి?", "hint": "దీంతో సంగీతం వస్తుంది.", "options": ["పియానో కీస్", "ఇంటి తాళం", "బండి తాళం"], "answer": "పియానో కీస్", "explanation": "పియానోకు కీస్ ఉంటాయి కానీ అవి తలుపులు తెరవవు!"}', true),
('riddle', 'te', '{"question": "ఎంత తుడిస్తే అంత తడి అయ్యేది ఏమిటి?", "hint": "స్నానం తర్వాత వాడతాం.", "options": ["తువ్వాలు (టవల్)", "సబ్బు", "దువ్వెన"], "answer": "తువ్వాలు (టవల్)", "explanation": "మనల్ని తుడిచే కొద్దీ టవల్ తడిసిపోతుంది!"}', true),
('riddle', 'te', '{"question": "చేతులు ఉంటాయి కానీ చప్పట్లు కొట్టలేదు — ఏమిటది?", "hint": "సమయం చెబుతుంది.", "options": ["గడియారం", "బొమ్మ", "టేబుల్"], "answer": "గడియారం", "explanation": "గడియారానికి ముళ్ళు (చేతులు) ఉంటాయి కానీ చప్పట్లు కొట్టలేదు!"}', true),
('riddle', 'te', '{"question": "ఒక కన్ను ఉంటుంది కానీ చూడలేదు — ఏమిటది?", "hint": "బట్టలు కుట్టడానికి వాడతాం.", "options": ["సూది", "కళ్ళద్దాలు", "అద్దం"], "answer": "సూది", "explanation": "సూదికి రంధ్రం (కన్ను) ఉంటుంది కానీ కళ్ళు కనిపించవు!"}', true),
('riddle', 'te', '{"question": "వర్షం కిందకు వస్తుంటే పైకి వెళ్ళేది ఏమిటి?", "hint": "వానలో బయటకు వెళ్ళేటప్పుడు తీసుకుంటాం.", "options": ["గొడుగు", "పడవ", "పతంగి"], "answer": "గొడుగు", "explanation": "చినుకులు కిందకు పడితే గొడుగు పైకి లేస్తుంది!"}', true),
('riddle', 'te', '{"question": "తెల్లని పొలంలో నల్లని విత్తనాలు — ఏమిటవి?", "hint": "పుస్తకంలో కనిపిస్తాయి.", "options": ["కాగితంపై అక్షరాలు", "ఆకాశంలో మబ్బులు", "నక్షత్రాలు"], "answer": "కాగితంపై అక్షరాలు", "explanation": "తెల్ల కాగితంపై నల్లని ఇంకు అక్షరాలు విత్తనాలలా ఉంటాయి!"}', true),
('riddle', 'te', '{"question": "మూత తీస్తే పారిపోయేది, మూత పెడితే నిలిచి ఉండేది?", "hint": "వంటగదిలో సువాసన.", "options": ["సువాసన / ఆవిరి", "బియ్యం", "ఉప్పు"], "answer": "సువాసన / ఆవిరి", "explanation": "వేడి ఆహారం మూత తీయగానే సువాసన బయటకు వస్తుంది!"}', true),
('riddle', 'te', '{"question": "నోరు లేకుండా మాట్లాడుతుంది, చెవులు లేకుండా వింటుంది — ఏమిటది?", "hint": "కొండల్లో గట్టిగా అరిస్తే వస్తుంది.", "options": ["ప్రతిధ్వని (Echo)", "రేడియో", "గాలి"], "answer": "ప్రతిధ్వని (Echo)", "explanation": "మనం అరిచిన మాటనే ప్రతిధ్వని తిరిగి వినిపిస్తుంది!"}', true),
('riddle', 'te', '{"question": "చిన్న బావిలో తెల్లని కంచె — ఏమిటది?", "hint": "మన నవ్వులో కనిపిస్తాయి!", "options": ["నోటిలో పళ్ళు", "బావి నీళ్ళు", "ముత్యాలు"], "answer": "నోటిలో పళ్ళు", "explanation": "నోరు అనే బావిలో తెల్లని కంచెలా పళ్ళు ఉంటాయి!"}', true),

-- ============================================================
-- JOKES — ENGLISH (15)
-- ============================================================
('joke', 'en', '{"setup": "Why did the tomato turn red?", "punchline": "Because it saw the salad dressing!"}', true),
('joke', 'en', '{"setup": "What do you call a sleeping dinosaur?", "punchline": "A dino-snore!"}', true),
('joke', 'en', '{"setup": "Why don''t scientists trust atoms?", "punchline": "Because they make up everything!"}', true),
('joke', 'en', '{"setup": "Why did the bicycle fall over?", "punchline": "Because it was two-tired!"}', true),
('joke', 'en', '{"setup": "What do you call cheese that isn''t yours?", "punchline": "Nacho cheese!"}', true),
('joke', 'en', '{"setup": "Why was the math book looking so thoughtful?", "punchline": "Too many word problems, not enough snacks!"}', true),
('joke', 'en', '{"setup": "What do clouds wear under their raincoats?", "punchline": "Thunderwear!"}', true),
('joke', 'en', '{"setup": "Why did the coffee file a report?", "punchline": "Because it got mugged!"}', true),
('joke', 'en', '{"setup": "What do you call a bear with no teeth?", "punchline": "A gummy bear!"}', true),
('joke', 'en', '{"setup": "Why did the scarecrow win an award?", "punchline": "Because he was outstanding in his field!"}', true),
('joke', 'en', '{"setup": "How do ocean waves say hello?", "punchline": "They just wave!"}', true),
('joke', 'en', '{"setup": "What kind of tree fits right in your hand?", "punchline": "A palm tree!"}', true),
('joke', 'en', '{"setup": "Why did the banana go to the talent show?", "punchline": "Because it had real a-peel!"}', true),
('joke', 'en', '{"setup": "What did one wall say to the other wall?", "punchline": "I''ll meet you at the corner!"}', true),
('joke', 'en', '{"setup": "Why are elephants never invited to hide-and-seek?", "punchline": "Because they are really good—wait, have you ever seen one hiding behind a flower pot?"}', true),

-- ============================================================
-- JOKES — TELUGU (15)
-- ============================================================
('joke', 'te', '{"setup": "టమోటా ఎందుకు ఎర్రగా మారింది?", "punchline": "సలాడ్ డ్రెస్సింగ్ చూసి సిగ్గుపడిందట!"}', true),
('joke', 'te', '{"setup": "సైకిల్ ఎందుకు పడిపోయింది?", "punchline": "ఎందుకంటే దానికి టూ-టైర్డ్ (Two-tyred) అయిందట!"}', true),
('joke', 'te', '{"setup": "సముద్రపు అలలు ఒకదానికొకటి హలో ఎలా చెప్పుకుంటాయి?", "punchline": "చేయి ఊపి (Wave చేసి) చెప్పుకుంటాయట!"}', true),
('joke', 'te', '{"setup": "ఇద్దరు గోడలు కలుసుకోవాలంటే ఏం మాట్లాడుకుంటాయి?", "punchline": "మనం కార్నర్‌లో కలుద్దాం అని చెప్పుకుంటాయి!"}', true),
('joke', 'te', '{"setup": "కంప్యూటర్‌కు ఆకలి వేస్తే ఏం తింటుంది?", "punchline": "బైట్స్ (Bytes) మరియు కుకీస్ (Cookies) తింటుందట!"}', true),
('joke', 'te', '{"setup": "చేపలన్నీ స్కూల్‌కు ఎలా వెళ్తాయి?", "punchline": "అవి ఎప్పుడూ ఒక ''స్కూల్ ఆఫ్ ఫిష్'' లోనే ఉంటాయి కదా!"}', true),
('joke', 'te', '{"setup": "మన చేతిలో సరిపోయే చెట్టు ఏది?", "punchline": "పామ్ ట్రీ (Palm tree — అరచేతి చెట్టు)!"}', true),
('joke', 'te', '{"setup": "గడియారం ఆకలి వేసినప్పుడు ఏం చేస్తుంది?", "punchline": "మళ్ళీ సెకండ్స్ (Seconds) తీసుకుంటుందట!"}', true),
('joke', 'te', '{"setup": "సంగీతం నేర్చుకునే దోమ ఏ పాట పాడుతుంది?", "punchline": "గుయ్-గుయ్-రాగాన్ని నాన్‌స్టాప్‌గా రిహార్సల్ చేస్తుంది!"}', true),
('joke', 'te', '{"setup": "చిన్న కప్పు కాఫీ పోలీస్ స్టేషన్‌కు ఎందుకు వెళ్ళింది?", "punchline": "దాన్ని ఎవరో ''మగ్'' (Mug) చేశారట!"}', true),
('joke', 'te', '{"setup": "పుస్తకం ఎందుకు ఎప్పుడూ చల్లగా ఉంటుంది?", "punchline": "ఎందుకంటే దానికి చాలా ఫ్యాన్స్ (Fans) ఉన్నారట!"}', true),
('joke', 'te', '{"setup": "అరటిపండు ఫోన్ ఎత్తగానే ఏమంటుంది?", "punchline": "యెల్లో! (Yellow / Hello!)"}', true),
('joke', 'te', '{"setup": "నిద్రపోతున్న డైనోసార్‌ను ఏమంటారు?", "punchline": "డైనో-స్నోర్ (గురక పెట్టే డైనో)!"}', true),
('joke', 'te', '{"setup": "పేపర్ ఎందుకు ఎప్పుడూ రహస్యాలు దాచుకోలేదు?", "punchline": "ఎందుకంటే దానికి చాలా పేజీలు తిరిగే అలవాటు ఉంది!"}', true),
('joke', 'te', '{"setup": "ఉల్లిపాయ జోక్ చెబితే ఏమవుతుంది?", "punchline": "నవ్వాలా లేక కళ్ళు తుడుచుకోవాలా అని ఆలోచిస్తాం!"}', true);
