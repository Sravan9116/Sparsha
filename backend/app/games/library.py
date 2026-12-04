from __future__ import annotations

import random
from typing import Dict, List, Optional

from app.db.repositories import GameRecord, Repository

SUPPORTED_GAME_TYPES = ("would_you_rather", "emoji_guess", "riddle", "joke")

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
