from __future__ import annotations

import random
from typing import Dict, List, Optional

from app.db.repositories import GameRecord, Repository

SUPPORTED_GAME_TYPES = (
    "would_you_rather",
    "emoji_guess",
    "riddle",
    "joke",
    "word_game",
    "word_chain",
    "guess_the_word",
    "memory_challenge",
    "trivia",
    "quick_quiz",
)

# Local curated fallback catalog mirroring supabase/migrations/003_seed_games.sql
# Ensures PLAYFUL mode works cleanly in tests or when DB has not been seeded yet.
FALLBACK_GAMES: List[GameRecord] = [
    # Would You Rather - EN
    GameRecord(
        id="wyr-en-1",
        game_type="would_you_rather",
        language="en",
        content={
            "prompt": "Would you rather...",
            "option_a": "Live in a cozy treehouse with fast Wi-Fi",
            "option_b": "Live on a peaceful houseboat with endless chai",
            "follow_up": "Classic cozy debate! Which vibe feels more like you today?",
        },
    ),
    GameRecord(
        id="wyr-en-2",
        game_type="would_you_rather",
        language="en",
        content={
            "prompt": "Would you rather...",
            "option_a": "Eat hot crispy pakoras every rainy evening",
            "option_b": "Eat fresh mango ice cream every sunny afternoon",
            "follow_up": "Tough culinary choice—both are elite snacks.",
        },
    ),
    GameRecord(
        id="wyr-en-3",
        game_type="would_you_rather",
        language="en",
        content={
            "prompt": "Would you rather...",
            "option_a": "Have every traffic light turn green whenever you approach",
            "option_b": "Always find the exact right song playing on the radio",
            "follow_up": "Green lights all the way might be a real superpower.",
        },
    ),
    # Would You Rather - TE
    GameRecord(
        id="wyr-te-1",
        game_type="would_you_rather",
        language="te",
        content={
            "prompt": "మీరు ఏది ఎంచుకుంటారు?",
            "option_a": "వర్షం పడుతున్నప్పుడు వేడివేడి మిరపకాయ బజ్జీలు తినడం",
            "option_b": "సాయంత్రం చల్లని గాలిలో మంచి ఫిల్టర్ కాఫీ తాగడం",
            "follow_up": "రెండూ భలే మజాగా ఉంటాయి కదా!",
        },
    ),
    GameRecord(
        id="wyr-te-2",
        game_type="would_you_rather",
        language="te",
        content={
            "prompt": "మీరు ఏది ఎంచుకుంటారు?",
            "option_a": "ట్రాఫిక్ లేకుండా ఎక్కడికైనా 5 నిమిషాల్లో వెళ్ళే శక్తి",
            "option_b": "ఎప్పుడు కావాలంటే అప్పుడు రుచికరమైన దోసె ప్రత్యక్షమయ్యే శక్తి",
            "follow_up": "రెండూ సూపర్ పవర్సే! ఏది ముందు కావాలి?",
        },
    ),
    # Emoji Guess - EN
    GameRecord(
        id="emoji-en-1",
        game_type="emoji_guess",
        language="en",
        content={
            "emojis": "🌧️☕🎶",
            "hint": "A cozy evening ritual",
            "options": [
                "Rainy day chai & music",
                "Morning gym workout",
                "Beach volleyball",
            ],
            "answer": "Rainy day chai & music",
            "explanation": "Rain + hot cup + music = instant cozy mood.",
        },
    ),
    GameRecord(
        id="emoji-en-2",
        game_type="emoji_guess",
        language="en",
        content={
            "emojis": "🦁👑🌅",
            "hint": "Classic animated movie",
            "options": ["The Lion King", "Finding Nemo", "Toy Story"],
            "answer": "The Lion King",
            "explanation": "Lion + Crown + Sunrise = Hakuna Matata!",
        },
    ),
    GameRecord(
        id="emoji-en-3",
        game_type="emoji_guess",
        language="en",
        content={
            "emojis": "🐼🥋🥟",
            "hint": "Funny martial-arts animated movie",
            "options": ["Kung Fu Panda", "Frozen", "Cars"],
            "answer": "Kung Fu Panda",
            "explanation": "Panda + martial arts + dumplings!",
        },
    ),
    # Emoji Guess - TE
    GameRecord(
        id="emoji-te-1",
        game_type="emoji_guess",
        language="te",
        content={
            "emojis": "🌧️🌶️☕",
            "hint": "వర్షాకాలంలో మనందరికీ ఇష్టమైనది",
            "options": [
                "వర్షంలో వేడి బజ్జీ & చాయ్",
                "ఎండాకాలం ఐస్ క్రీమ్",
                "ఉదయం వ్యాయామం",
            ],
            "answer": "వర్షంలో వేడి బజ్జీ & చాయ్",
            "explanation": "వాన, మిర్చి బజ్జీ, వేడి చాయ్ — తిరుగులేని కాంబినేషన్!",
        },
    ),
    GameRecord(
        id="emoji-te-2",
        game_type="emoji_guess",
        language="te",
        content={
            "emojis": "🏏🏆🎉",
            "hint": "ఆటలో గెలుపు ఆనందం",
            "options": ["క్రికెట్ కప్ గెలుపు", "పరీక్షల సమయం", "ట్రాఫిక్ జామ్"],
            "answer": "క్రికెట్ కప్ గెలుపు",
            "explanation": "బ్యాట్ + ట్రోఫీ + సంబరాలు = క్రికెట్ విజయం!",
        },
    ),
    # Riddles - EN
    GameRecord(
        id="riddle-en-1",
        game_type="riddle",
        language="en",
        content={
            "question": "What has keys that open no locks?",
            "hint": "It makes music!",
            "options": ["A piano", "A suitcase", "A padlock"],
            "answer": "A piano",
            "explanation": "A piano has 88 keys, yet opens zero doors.",
        },
    ),
    GameRecord(
        id="riddle-en-2",
        game_type="riddle",
        language="en",
        content={
            "question": "What gets wetter the more it dries?",
            "hint": "You use it after a shower.",
            "options": ["A towel", "A sponge", "A cloud"],
            "answer": "A towel",
            "explanation": "As a towel dries you off, it gets wet itself!",
        },
    ),
    # Riddles - TE
    GameRecord(
        id="riddle-te-1",
        game_type="riddle",
        language="te",
        content={
            "question": "తల లేని రాజుకు కిరీటం ఉంది — ఏమిటది?",
            "hint": "ఇది ఒక తీయని పండు!",
            "options": ["అనాసపండు (పైనాపిల్)", "మామిడి", "కొబ్బరికాయ"],
            "answer": "అనాసపండు (పైనాపిల్)",
            "explanation": "పైనాపిల్ పైన ఆకులు కిరీటంలా ఉంటాయి!",
        },
    ),
    GameRecord(
        id="riddle-te-2",
        game_type="riddle",
        language="te",
        content={
            "question": "చేతులు ఉంటాయి కానీ చప్పట్లు కొట్టలేదు — ఏమిటది?",
            "hint": "సమయం చెబుతుంది.",
            "options": ["గడియారం", "బొమ్మ", "టేబుల్"],
            "answer": "గడియారం",
            "explanation": "గడియారానికి ముళ్ళు (చేతులు) ఉంటాయి కానీ చప్పట్లు కొట్టలేదు!",
        },
    ),
    # Jokes - EN
    GameRecord(
        id="joke-en-1",
        game_type="joke",
        language="en",
        content={
            "setup": "Why did the tomato turn red?",
            "punchline": "Because it saw the salad dressing!",
        },
    ),
    GameRecord(
        id="joke-en-2",
        game_type="joke",
        language="en",
        content={
            "setup": "Why did the coffee file a report?",
            "punchline": "Because it got mugged!",
        },
    ),
    GameRecord(
        id="joke-en-3",
        game_type="joke",
        language="en",
        content={
            "setup": "How do ocean waves say hello?",
            "punchline": "They just wave!",
        },
    ),
    # Jokes - TE
    GameRecord(
        id="joke-te-1",
        game_type="joke",
        language="te",
        content={
            "setup": "టమోటా ఎందుకు ఎర్రగా మారింది?",
            "punchline": "సలాడ్ డ్రెస్సింగ్ చూసి సిగ్గుపడిందట!",
        },
    ),
    GameRecord(
        id="joke-te-2",
        game_type="joke",
        language="te",
        content={
            "setup": "సైకిల్ ఎందుకు పడిపోయింది?",
            "punchline": "ఎందుకంటే దానికి టూ-టైర్డ్ (Two-tyred) అయిందట!",
        },
    ),
    GameRecord(
        id="joke-te-3",
        game_type="joke",
        language="te",
        content={
            "setup": "గడియారం ఆకలి వేసినప్పుడు ఏం చేస్తుంది?",
            "punchline": "మళ్ళీ సెకండ్స్ (Seconds) తీసుకుంటుందట!",
        },
    ),
    # Word Games - EN & TE
    GameRecord(
        id="word-en-1",
        game_type="word_game",
        language="en",
        content={
            "title": "Word Association",
            "prompt": "Pick or type a calm word connected to OCEAN",
            "seed_word": "OCEAN",
            "hint": "Think blue skies, gentle waves, or quiet beaches",
            "options": ["Waves", "Breeze", "Horizon", "Keyboard"],
            "answer": "Waves",
            "accepted_words": ["waves", "breeze", "horizon", "water", "sea", "tide", "calm", "sand"],
            "explanation": "Ocean effortlessly evokes rhythm, breeze, and open space.",
        },
    ),
    GameRecord(
        id="word-en-2",
        game_type="word_game",
        language="en",
        content={
            "title": "Unscramble the Word",
            "prompt": "Unscramble these letters into a cozy warm drink: H C A I",
            "seed_word": "CHAI",
            "hint": "Best paired with rain or pakoras",
            "options": ["Chai", "Chip", "Chair"],
            "answer": "Chai",
            "accepted_words": ["chai"],
            "explanation": "C-H-A-I — cozy comfort in a cup!",
        },
    ),
    GameRecord(
        id="word-te-1",
        game_type="word_game",
        language="te",
        content={
            "title": "పదబంధం (Word Link)",
            "prompt": "వర్షం అన్న పదానికి సరిపోయే అందమైన పదాన్ని ఎంచుకోండి",
            "seed_word": "వర్షం",
            "hint": "ఆకాశం, చల్లని గాలి లేదా ఇంద్రధనుస్సు గురించి ఆలోచించండి",
            "options": ["చినుకు", "మట్టి వాసన", "ఇంద్రధనుస్సు", "కంప్యూటర్"],
            "answer": "చినుకు",
            "accepted_words": ["చినుకు", "మట్టి వాసన", "ఇంద్రధనుస్సు", "మేఘం"],
            "explanation": "వర్షపు చినుకులు మరియు మట్టి వాసన మనసుకు హాయినిస్తాయి.",
        },
    ),
    # Memory Challenge - EN & TE
    GameRecord(
        id="memory-en-1",
        game_type="memory_challenge",
        language="en",
        content={
            "title": "3-Item Calm Recall",
            "prompt": "Picture these 3 items for a few seconds, then tap Ready!",
            "items": ["Warm Lantern", "Mango Leaf", "Paper Boat"],
            "reveal_seconds": 5,
            "question": "Which item was NOT in the list?",
            "options": ["Silver Spoon", "Warm Lantern", "Paper Boat"],
            "answer": "Silver Spoon",
            "explanation": "The 3 items were Warm Lantern, Mango Leaf, and Paper Boat.",
        },
    ),
    GameRecord(
        id="memory-en-2",
        game_type="memory_challenge",
        language="en",
        content={
            "title": "Cozy Sequence Recall",
            "prompt": "Remember these 4 comforting sights before tapping Ready!",
            "items": ["Teacup", "Notebook", "Raindrop", "Starlight"],
            "reveal_seconds": 6,
            "question": "Which item was second in the sequence?",
            "options": ["Notebook", "Raindrop", "Starlight"],
            "answer": "Notebook",
            "explanation": "Teacup -> Notebook -> Raindrop -> Starlight!",
        },
    ),
    GameRecord(
        id="memory-te-1",
        game_type="memory_challenge",
        language="te",
        content={
            "title": "జ్ఞాపకశక్తి ఆట",
            "prompt": "ఈ 3 వస్తువులను కొన్ని సెకన్లు గుర్తుంచుకుని Ready నొక్కండి!",
            "items": ["మల్లెపూవు", "కాగితపు పడవ", "వేడి కాఫీ"],
            "reveal_seconds": 5,
            "question": "వీటిలో పై జాబితాలో లేనిది ఏది?",
            "options": ["సైకిల్", "మల్లెపూవు", "కాగితపు పడవ"],
            "answer": "సైకిల్",
            "explanation": "జాబితాలో మల్లెపూవు, కాగితపు పడవ, వేడి కాఫీ ఉన్నాయి.",
        },
    ),
    # Trivia - EN & TE
    GameRecord(
        id="trivia-en-1",
        game_type="trivia",
        language="en",
        content={
            "question": "Which spice gives masala chai its signature warm, sweet aroma?",
            "hint": "Often green pods crushed fresh",
            "options": ["Cardamom", "Turmeric", "Mustard seed"],
            "answer": "Cardamom",
            "explanation": "Green cardamom pods add that unmistakable comforting chai fragrance.",
        },
    ),
    GameRecord(
        id="trivia-en-2",
        game_type="trivia",
        language="en",
        content={
            "question": "About how long does light from the Sun take to reach Earth?",
            "hint": "Less than ten minutes",
            "options": ["About 8 minutes", "About 2 hours", "About 5 seconds"],
            "answer": "About 8 minutes",
            "explanation": "Sunlight travels 150 million km in roughly 8 minutes and 20 seconds.",
        },
    ),
    GameRecord(
        id="trivia-te-1",
        game_type="trivia",
        language="te",
        content={
            "question": "మన సౌరమండలంలో అతిపెద్ద గ్రహం ఏది?",
            "hint": "బృహస్పతి అని కూడా పిలుస్తారు",
            "options": ["గురు గ్రహం (Jupiter)", "శుక్ర గ్రహం (Venus)", "బుధ గ్రహం (Mercury)"],
            "answer": "గురు గ్రహం (Jupiter)",
            "explanation": "గురు గ్రహం మన సౌరమండలంలో అన్నింటికంటే పెద్దది!",
        },
    ),
    # Quick Quiz - EN & TE
    GameRecord(
        id="quiz-en-1",
        game_type="quick_quiz",
        language="en",
        content={
            "title": "2-Question Cozy Check-In Quiz",
            "questions": [
                {
                    "q": "What is one simple way people reset their eyes after staring at screens?",
                    "options": [
                        "Look 20 feet away for 20 seconds",
                        "Turn brightness to 100%",
                        "Skip blinking",
                    ],
                    "answer": "Look 20 feet away for 20 seconds",
                },
                {
                    "q": "Which animal famously sleeps peacefully up to 20 hours a day?",
                    "options": ["Koala", "Cheetah", "Dolphin"],
                    "answer": "Koala",
                },
            ],
        },
    ),
    GameRecord(
        id="quiz-te-1",
        game_type="quick_quiz",
        language="te",
        content={
            "title": "చిన్న సరదా క్విజ్",
            "questions": [
                {
                    "q": "ఇంద్రధనుస్సులో మొత్తం ఎన్ని రంగులు ఉంటాయి?",
                    "options": ["7 రంగులు", "5 రంగులు", "9 రంగులు"],
                    "answer": "7 రంగులు",
                },
                {
                    "q": "భూమికి అతి దగ్గరగా ఉన్న నక్షత్రం ఏది?",
                    "options": ["సూర్యుడు", "చంద్రుడు", "ధ్రువ నక్షత్రం"],
                    "answer": "సూర్యుడు",
                },
            ],
        },
    ),
    # Extra Riddles - EN
    GameRecord(
        id="riddle-en-3",
        game_type="riddle",
        language="en",
        content={
            "question": "I speak without a mouth and hear without ears. I have no body, yet I come alive with wind. What am I?",
            "hint": "Call into a quiet canyon and listen.",
            "options": ["An echo", "A shadow", "A breeze"],
            "answer": "An echo",
            "accepted_words": ["echo", "an echo"],
            "explanation": "Sound waves bounce back as an echo when carried through the air!",
        },
    ),
    GameRecord(
        id="riddle-en-4",
        game_type="riddle",
        language="en",
        content={
            "question": "The more of this there is, the less you see. What is it?",
            "hint": "Think of nighttime before switching on a lamp.",
            "options": ["Darkness", "Fog", "Smoke"],
            "answer": "Darkness",
            "accepted_words": ["darkness", "dark"],
            "explanation": "Complete darkness hides everything until light arrives!",
        },
    ),
    # Guess the Word - EN & TE
    GameRecord(
        id="guess-en-1",
        game_type="guess_the_word",
        language="en",
        content={
            "title": "Guess the Word",
            "seed_word": "S _ N _ I _ E",
            "question": "Clue: Warm golden colors arriving gently every morning in the eastern sky (7 letters).",
            "hint": "Starts with S and rhymes with 'surprise' (opposite of sunset).",
            "options": ["Sunrise", "Silence", "Sandbox"],
            "answer": "Sunrise",
            "accepted_words": ["sunrise"],
            "explanation": "S-U-N-R-I-S-E — every morning starts fresh!",
        },
    ),
    GameRecord(
        id="guess-en-2",
        game_type="guess_the_word",
        language="en",
        content={
            "title": "Guess the Word",
            "seed_word": "L _ N _ E _ N",
            "question": "Clue: A gentle portable lamp carried outside in the evening (7 letters).",
            "hint": "Starts with L and rhymes with 'pattern'.",
            "options": ["Lantern", "Blanket", "Feather"],
            "answer": "Lantern",
            "accepted_words": ["lantern"],
            "explanation": "L-A-N-T-E-R-N — a warm glow through the dark!",
        },
    ),
    GameRecord(
        id="guess-te-1",
        game_type="guess_the_word",
        language="te",
        content={
            "title": "పదాన్ని ఊహించండి (Guess the Word)",
            "seed_word": "ఇం _ ధ _ స్సు",
            "question": "ఆధారం: వర్షం తర్వాత ఎండ వచ్చినప్పుడు ఆకాశంలో కనిపించే 7 రంగుల విల్లు!",
            "hint": "Rainbow ను తెలుగులో ఏమంటారు?",
            "options": ["ఇంద్రధనుస్సు", "చంద్రబింబం", "మేఘమాల"],
            "answer": "ఇంద్రధనుస్సు",
            "accepted_words": ["ఇంద్రధనుస్సు", "rainbow"],
            "explanation": "వాన తర్వాత ఆకాశంలో మెరిసే ఏడు రంగుల అందం — ఇంద్రధనుస్సు!",
        },
    ),
    # Word Chain - EN & TE
    GameRecord(
        id="chain-en-1",
        game_type="word_chain",
        language="en",
        content={
            "title": "Word Chain",
            "seed_word": "Calm",
            "question": "Let's play Word Chain! My word is 'Calm' — reply with any word starting with the letter 'M'.",
            "hint": "Examples: Mango, Mountain, Morning, Music.",
            "explanation": "Each valid word picks up from the last letter of the previous word!",
        },
    ),
    GameRecord(
        id="chain-en-2",
        game_type="word_chain",
        language="en",
        content={
            "title": "Word Chain",
            "seed_word": "Ocean",
            "question": "Let's play Word Chain! My word is 'Ocean' — reply with a word starting with the letter 'N'.",
            "hint": "Examples: Nature, Notebook, Night, Breeze -> oops starts with N like Cloud? No: Nectar, Nest!",
            "explanation": "Great mental focus—connect each new word to the final letter!",
        },
    ),
    GameRecord(
        id="chain-te-1",
        game_type="word_chain",
        language="te",
        content={
            "title": "పదాల గొలుసు (Word Chain)",
            "seed_word": "Star",
            "question": "సరదా పదాల ఆట! నా మొదటి పదం 'Star' — చివరి అక్షరం 'R' తో మొదలయ్యే ఆంగ్ల పదం చెప్పండి!",
            "hint": "ఉదాహరణకు: Rain, River, Rainbow, Rose.",
            "explanation": "ప్రతి పదం చివరి అక్షరంతో కొత్త పదం కలపడం భలే సరదాగా ఉంటుంది!",
        },
    ),
    # Extra Trivia - EN
    GameRecord(
        id="trivia-en-3",
        game_type="trivia",
        language="en",
        content={
            "question": "Which planet in our solar system is famous for its bright icy rings?",
            "hint": "It's the sixth planet from the Sun.",
            "options": ["Saturn", "Mars", "Venus"],
            "answer": "Saturn",
            "accepted_words": ["saturn"],
            "explanation": "Saturn's rings are made of billions of shimmering ice and rock particles!",
        },
    ),
]


def game_to_dict(game: GameRecord) -> Dict[str, object]:
    return {
        "id": game.id,
        "game_type": game.game_type,
        "language": game.language,
        "content": game.content,
    }


async def get_random_approved_game(
    repo: Repository,
    language: str = "en",
    game_type: Optional[str] = None,
    access_token: Optional[str] = None,
) -> Optional[GameRecord]:
    """Fetch a random pre-approved joke or mini-game from DB (with safe fallback catalog)."""
    lang = "te" if language == "te" else "en"
    normalized_type = game_type if game_type in SUPPORTED_GAME_TYPES else None

    try:
        candidates = await repo.list_approved_games(
            game_type=normalized_type,
            language=lang,
            access_token=access_token,
        )
    except Exception:
        candidates = []

    if not candidates:
        candidates = [
            g
            for g in FALLBACK_GAMES
            if g.is_approved
            and g.language == lang
            and (normalized_type is None or g.game_type == normalized_type)
        ]

    if not candidates:
        candidates = [g for g in FALLBACK_GAMES if g.language == lang]

    return random.choice(candidates) if candidates else None
