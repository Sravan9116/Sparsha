from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Dict, List, Literal, Optional
from uuid import uuid4

from app.db.repositories import GameRecord, Repository
from app.games.library import FALLBACK_GAMES, SUPPORTED_GAME_TYPES, game_to_dict

GameStatus = Literal["active", "completed", "exited"]

# Clean AI response word bank keyed by starting letter so Word Chain always runs reliably offline/instant
WORD_CHAIN_REPLY_BANK: Dict[str, List[str]] = {
    "a": ["Apple", "Aurora", "Acorn", "Amber"],
    "b": ["Breeze", "Bamboo", "Blossom", "Beacon"],
    "c": ["Cloud", "Candle", "Cinnamon", "Canyon"],
    "d": ["Dewdrop", "Dolphin", "Daylight", "Daisy"],
    "e": ["Echo", "Emerald", "Evening", "Eagle"],
    "f": ["Forest", "Feather", "Firefly", "Fountain"],
    "g": ["Garden", "Glacier", "Guitar", "Goldfinch"],
    "h": ["Harbor", "Horizon", "Honey", "Harmony"],
    "i": ["Island", "Ivory", "Iris", "Icicle"],
    "j": ["Jasmine", "Journey", "Juniper", "Jewel"],
    "k": ["Kettle", "Kestrel", "Kindle", "Kayak"],
    "l": ["Lantern", "Lotus", "Lagoon", "Lavender"],
    "m": ["Mango", "Meadow", "Mountain", "Moonlight"],
    "n": ["Nature", "Nectar", "Notebook", "Nebula"],
    "o": ["Ocean", "Orchard", "Olive", "Opal"],
    "p": ["Pebble", "Petal", "Pinecone", "Prairie"],
    "q": ["Quartz", "Quiet", "Quill", "Quest"],
    "r": ["Rainbow", "River", "Ripple", "Rosewood"],
    "s": ["Sunrise", "Starlight", "Stream", "Sparrow"],
    "t": ["Teacup", "Tangerine", "Timber", "Twilight"],
    "u": ["Umbrella", "Unicorn", "Upland", "Unity"],
    "v": ["Valley", "Velvet", "Violet", "Voyage"],
    "w": ["Waterfall", "Willow", "Whisper", "Wildflower"],
    "x": ["Xylophone", "Xenon"],
    "y": ["Yellow", "Yarrow", "Yearling"],
    "z": ["Zephyr", "Zinnia", "Zenith"],
}

GAME_EXIT_RE = re.compile(
    r"("
    r"\b(exit|quit|stop|end|leave|close)\s*(the\s+)?(game|activity|quiz|riddle|puzzle|word\s*chain)?\b|"
    r"\bback\s+to\s+(chat|conversation|talking)\b|"
    r"\breturn\s+to\s+(chat|conversation)\b|"
    r"\bdon'?t\s+want\s+to\s+play\b|"
    r"\bi'?m\s+done\s+playing\b|"
    r"ఆట\s*ఆపు|మామూలుగా\s*మాట్లాడుదాం"
    r")",
    re.IGNORECASE,
)

GAME_HINT_RE = re.compile(
    r"\b(hint|clue|help\s+me\s+guess|give\s+(me\s+)?a\s+clue)\b|హింట్|ఆధారం",
    re.IGNORECASE,
)

GAME_NEXT_RE = re.compile(
    r"\b(next(\s+question|\s+one|\s+riddle)?|skip|another(\s+one)?)\b|తర్వాతి\s*ప్రశ్న",
    re.IGNORECASE,
)

GAME_RESTART_RE = re.compile(
    r"\b(restart|start\s+over|play\s+again|reset\s+game)\b|మళ్ళీ\s*ఆడు",
    re.IGNORECASE,
)

GAME_REVEAL_RE = re.compile(
    r"\b(reveal|give\s+up|show\s+answer|what\s+is\s+the\s+answer|tell\s+me\s+the\s+answer)\b",
    re.IGNORECASE,
)


def _normalize_answer(text: str) -> str:
    cleaned = re.sub(r"[^\w\s\u0C00-\u0C7F]", " ", (text or "").lower())
    cleaned = re.sub(r"\b(a|an|the|it\s+is|i\s+think|my\s+answer\s+is|is)\b", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def detect_game_exit_request(message: str) -> bool:
    return bool(GAME_EXIT_RE.search(message or ""))


@dataclass
class ActiveGameState:
    game_id: str
    session_id: str
    game_type: str
    title: str
    current_question: str
    expected_answer: str = ""
    accepted_answers: List[str] = field(default_factory=list)
    options: List[str] = field(default_factory=list)
    hint: str = ""
    explanation: str = ""
    score: int = 0
    attempts: int = 0
    difficulty: Literal["easy", "medium"] = "easy"
    progress_current: int = 1
    progress_total: int = 3
    status: GameStatus = "active"
    used_words: List[str] = field(default_factory=list)
    current_chain_word: Optional[str] = None
    last_user_response: Optional[str] = None
    last_feedback: Optional[str] = None
    hint_revealed: bool = False
    revealed: bool = False
    quiz_index: int = 0
    seen_record_ids: List[str] = field(default_factory=list)
    game_record: Optional[GameRecord] = None

    def to_payload(self) -> Dict[str, Any]:
        return {
            "game_id": self.game_id,
            "session_id": self.session_id,
            "game_type": self.game_type,
            "title": self.title,
            "current_question": self.current_question,
            "options": list(self.options),
            "hint": self.hint if (self.hint_revealed or self.revealed) else None,
            "hint_revealed": self.hint_revealed,
            "revealed": self.revealed,
            "expected_answer_revealed": self.expected_answer if self.revealed else None,
            "explanation": self.explanation if self.revealed else None,
            "score": self.score,
            "attempts": self.attempts,
            "difficulty": self.difficulty,
            "progress_current": self.progress_current,
            "progress_total": self.progress_total,
            "status": self.status,
            "used_words": list(self.used_words),
            "last_feedback": self.last_feedback,
            "game": game_to_dict(self.game_record) if self.game_record else None,
        }


class GameSessionManager:
    """Deterministic per-session game state machine managing turns, scoring, hints, and exit."""

    def __init__(self) -> None:
        self._sessions: Dict[str, ActiveGameState] = {}

    def get_state(self, session_id: str) -> Optional[ActiveGameState]:
        return self._sessions.get(session_id)

    def clear_session(self, session_id: str) -> None:
        self._sessions.pop(session_id, None)

    async def _pick_record(
        self,
        repo: Repository,
        language: str,
        game_type: Optional[str],
        exclude_ids: List[str],
        access_token: Optional[str] = None,
    ) -> Optional[GameRecord]:
        lang = "te" if language == "te" else "en"
        norm_type = game_type if game_type in SUPPORTED_GAME_TYPES else None
        try:
            pool = await repo.list_approved_games(
                game_type=norm_type, language=lang, access_token=access_token
            )
        except Exception:
            pool = []

        # Include new in-code activity types (word_chain, guess_the_word, extra trivia/riddles) cleanly
        fallback_matches = [
            g
            for g in FALLBACK_GAMES
            if g.is_approved
            and g.language == lang
            and (norm_type is None or g.game_type == norm_type)
        ]
        seen = {g.id for g in pool}
        for fg in fallback_matches:
            if fg.id not in seen:
                pool.append(fg)

        if not pool:
            pool = [g for g in FALLBACK_GAMES if g.language == lang]

        fresh = [g for g in pool if g.id not in exclude_ids]
        return (fresh[0] if fresh else pool[0]) if pool else None

    def _build_state_from_record(
        self,
        session_id: str,
        record: GameRecord,
        difficulty: Literal["easy", "medium"] = "easy",
        score: int = 0,
        progress_current: int = 1,
        progress_total: Optional[int] = None,
        seen_ids: Optional[List[str]] = None,
    ) -> ActiveGameState:
        c = record.content or {}
        seen = list(seen_ids or [])
        if record.id not in seen:
            seen.append(record.id)

        title = str(c.get("title") or record.game_type.replace("_", " ").title())
        hint = str(c.get("hint") or "")
        explanation = str(c.get("explanation") or c.get("follow_up") or "")
        options = [str(o) for o in (c.get("options") or [])]
        used_words: List[str] = []
        current_chain_word: Optional[str] = None
        total = progress_total or (5 if record.game_type == "word_chain" else 3)

        if record.game_type == "quick_quiz" and isinstance(c.get("questions"), list) and c["questions"]:
            q0 = c["questions"][0]
            question = str(q0.get("q", ""))
            options = [str(o) for o in (q0.get("options") or [])]
            expected = str(q0.get("answer", ""))
            total = len(c["questions"])
        elif record.game_type == "would_you_rather":
            question = f"{c.get('prompt', 'Would you rather...')}\nA) {c.get('option_a', '')}\nB) {c.get('option_b', '')}".strip()
            options = [f"A: {c.get('option_a', '')}", f"B: {c.get('option_b', '')}"]
            expected = "A or B"
        elif record.game_type == "emoji_guess":
            question = f"Guess the meaning of {c.get('emojis', '')}".strip()
            expected = str(c.get("answer", ""))
        elif record.game_type == "word_chain":
            seed = str(c.get("seed_word") or "Calm")
            current_chain_word = seed
            used_words = [seed.lower()]
            last_char = seed[-1].upper()
            question = str(
                c.get("question")
                or f"My word is '{seed}'. Reply with a word starting with '{last_char}'!"
            )
            expected = f"word starting with {last_char}"
        elif record.game_type == "joke":
            question = str(c.get("setup") or "")
            expected = str(c.get("punchline") or "")
            total = 2
        else:
            question = str(c.get("question") or c.get("prompt") or "")
            if record.game_type == "guess_the_word" and c.get("seed_word"):
                question = f"{c.get('seed_word')} — {question}".strip()
            expected = str(c.get("answer") or "")

        accepted = [str(w) for w in (c.get("accepted_words") or [])]
        if expected and expected not in accepted and record.game_type not in ("word_chain", "would_you_rather"):
            accepted.append(expected)

        state = ActiveGameState(
            game_id=str(uuid4())[:12],
            session_id=session_id,
            game_type=record.game_type,
            title=title,
            current_question=question,
            expected_answer=expected,
            accepted_answers=accepted,
            options=options,
            hint=hint,
            explanation=explanation,
            score=score,
            difficulty=difficulty,
            progress_current=progress_current,
            progress_total=total,
            status="active",
            used_words=used_words,
            current_chain_word=current_chain_word,
            seen_record_ids=seen,
            game_record=record,
        )
        self._sessions[session_id] = state
        return state

    async def start_game(
        self,
        repo: Repository,
        session_id: str,
        language: str = "en",
        game_type: Optional[str] = None,
        difficulty: Literal["easy", "medium"] = "easy",
        access_token: Optional[str] = None,
    ) -> ActiveGameState:
        target_type = game_type if game_type in SUPPORTED_GAME_TYPES else "riddle"
        existing = self._sessions.get(session_id)
        seen = existing.seen_record_ids if existing and existing.game_type == target_type else []
        record = await self._pick_record(
            repo=repo,
            language=language,
            game_type=target_type,
            exclude_ids=seen,
            access_token=access_token,
        )
        if record is None:
            record = FALLBACK_GAMES[0]
        return self._build_state_from_record(
            session_id=session_id,
            record=record,
            difficulty=difficulty,
            score=0,
            progress_current=1,
            seen_ids=seen,
        )

    def format_intro_message(self, state: ActiveGameState, language: str = "en") -> str:
        if language == "te":
            return f"{state.title}: {state.current_question}"
        if state.options and state.game_type not in ("would_you_rather",):
            opts = ", ".join(state.options)
            return f"Let's play {state.title}! Round {state.progress_current}/{state.progress_total}: {state.current_question} (Options: {opts})"
        return f"Let's play {state.title}! Round {state.progress_current}/{state.progress_total}: {state.current_question}"

    def _validate_user_answer(self, state: ActiveGameState, raw_answer: str) -> tuple[bool, Optional[str], str]:
        """Evaluate user answer deterministically and return (is_correct, ai_followup, feedback)."""
        cleaned_raw = (raw_answer or "").strip()
        if state.game_type == "would_you_rather":
            norm = cleaned_raw.lower()
            if norm.startswith("a") or (state.options and norm in state.options[0].lower()):
                picked = state.options[0] if state.options else "Option A"
            elif norm.startswith("b") or (len(state.options) > 1 and norm in state.options[1].lower()):
                picked = state.options[1]
            else:
                picked = cleaned_raw
            note = state.explanation or "Fun pick!"
            return True, None, f"You picked {picked}. {note}".strip()

        if state.game_type == "joke":
            return True, None, f"Punchline: {state.expected_answer}"

        if state.game_type == "word_chain":
            tokens = re.findall(r"[A-Za-z]{2,}", cleaned_raw)
            if not tokens:
                return False, None, "Please say or type a single English word starting with the target letter."
            candidate = tokens[-1]
            needed_letter = (state.current_chain_word or "m")[-1].lower()
            if not candidate.lower().startswith(needed_letter):
                return (
                    False,
                    None,
                    f"Close! Your word '{candidate}' starts with '{candidate[0].upper()}', but we need a word starting with '{needed_letter.upper()}'.",
                )
            if candidate.lower() in state.used_words:
                return (
                    False,
                    None,
                    f"We already used '{candidate}'! Try another word starting with '{needed_letter.upper()}'.",
                )
            state.used_words.append(candidate.lower())
            reply_letter = candidate[-1].lower()
            bank = [w for w in WORD_CHAIN_REPLY_BANK.get(reply_letter, ["Echo"]) if w.lower() not in state.used_words]
            ai_word = bank[0] if bank else "Star"
            state.used_words.append(ai_word.lower())
            state.current_chain_word = ai_word
            next_letter = ai_word[-1].upper()
            state.current_question = (
                f"Nice: '{candidate}'! My turn: '{ai_word}'. Now give a word starting with '{next_letter}'!"
            )
            state.expected_answer = f"word starting with {next_letter}"
            return True, ai_word, state.current_question

        # Standard answer checking (Riddles, Trivia, Quick Quiz, Emoji Guess, Word Assoc, Guess the Word, Memory)
        user_norm = _normalize_answer(cleaned_raw)
        if not user_norm:
            return False, None, "Say or type your guess — or say 'hint' if you want a clue!"

        # Allow spoken/typed option number ("1", "2", "A", "B")
        if user_norm in ("1", "option 1", "first") and len(state.options) >= 1:
            user_norm = _normalize_answer(state.options[0])
        elif user_norm in ("2", "option 2", "second") and len(state.options) >= 2:
            user_norm = _normalize_answer(state.options[1])
        elif user_norm in ("3", "option 3", "third") and len(state.options) >= 3:
            user_norm = _normalize_answer(state.options[2])

        targets = [_normalize_answer(a) for a in state.accepted_answers if _normalize_answer(a)]
        exp_norm = _normalize_answer(state.expected_answer)
        if exp_norm and exp_norm not in targets:
            targets.append(exp_norm)

        matched = any(
            t == user_norm or (len(t) >= 3 and (t in user_norm or (len(user_norm) >= 3 and user_norm in t)))
            for t in targets
        )
        if matched:
            msg = f"Correct! {state.expected_answer}."
            if state.explanation:
                msg = f"{msg} {state.explanation}"
            return True, None, msg
        return (
            False,
            None,
            "Not quite that one! Try again, say 'hint' for a clue, or 'next' to skip.",
        )

    async def process_action(
        self,
        repo: Repository,
        session_id: str,
        action: str,
        answer_text: Optional[str] = None,
        language: str = "en",
        access_token: Optional[str] = None,
    ) -> tuple[str, ActiveGameState]:
        state = self._sessions.get(session_id)
        if state is None:
            state = await self.start_game(
                repo=repo, session_id=session_id, language=language, access_token=access_token
            )
            return self.format_intro_message(state, language), state

        if action == "exit":
            state.status = "exited"
            state.last_feedback = "Exited game — back to regular conversation."
            reply = (
                "ఆట ఆపేశాం! మనం మామూలుగా మాట్లాడుకుందాం — ఎలా ఉన్నారు?"
                if language == "te"
                else f"No problem — we paused the game (Score: {state.score}). What's on your mind now?"
            )
            return reply, state

        if action == "restart":
            restarted = await self.start_game(
                repo=repo,
                session_id=session_id,
                language=language,
                game_type=state.game_type,
                difficulty=state.difficulty,
                access_token=access_token,
            )
            return self.format_intro_message(restarted, language), restarted

        if action == "hint":
            state.hint_revealed = True
            hint_msg = state.hint or "Look closely at the wording — or feel free to take another guess!"
            state.last_feedback = f"Hint: {hint_msg}"
            return state.last_feedback, state

        if action == "reveal":
            state.revealed = True
            ans = state.expected_answer or "No single right answer"
            exp = f" — {state.explanation}" if state.explanation else ""
            state.last_feedback = f"Answer: {ans}{exp}"
            return f"{state.last_feedback} Say 'next' for another round or 'exit' to chat.", state

        if action == "next":
            # Handle quick_quiz sub-questions first before fetching a brand-new record
            c = state.game_record.content if state.game_record else {}
            quiz_items = c.get("questions") if isinstance(c.get("questions"), list) else []
            if state.game_type == "quick_quiz" and state.quiz_index + 1 < len(quiz_items):
                state.quiz_index += 1
                next_q = quiz_items[state.quiz_index]
                state.current_question = str(next_q.get("q", ""))
                state.options = [str(o) for o in (next_q.get("options") or [])]
                state.expected_answer = str(next_q.get("answer", ""))
                state.accepted_answers = [state.expected_answer]
                state.progress_current = state.quiz_index + 1
                state.revealed = False
                state.hint_revealed = False
                state.last_feedback = f"Question {state.progress_current}/{state.progress_total}"
                return f"Next question ({state.progress_current}/{state.progress_total}): {state.current_question}", state

            next_round = state.progress_current + 1
            if next_round > state.progress_total:
                state.status = "completed"
                state.last_feedback = f"Activity complete! Final score: {state.score}/{state.progress_total}."
                return f"{state.last_feedback} Want to restart or return to our conversation?", state

            next_record = await self._pick_record(
                repo=repo,
                language=language,
                game_type=state.game_type,
                exclude_ids=state.seen_record_ids,
                access_token=access_token,
            )
            if next_record is None:
                next_record = state.game_record or FALLBACK_GAMES[0]
            updated = self._build_state_from_record(
                session_id=session_id,
                record=next_record,
                difficulty="medium" if state.score >= 2 else state.difficulty,
                score=state.score,
                progress_current=next_round,
                progress_total=state.progress_total,
                seen_ids=state.seen_record_ids,
            )
            return self.format_intro_message(updated, language), updated

        # Default action == "answer"
        user_resp = (answer_text or "").strip()
        state.last_user_response = user_resp
        state.attempts += 1
        correct, _, feedback = self._validate_user_answer(state, user_resp)
        if correct:
            state.score += 1
            if state.game_type == "word_chain":
                state.progress_current += 1
                if state.progress_current > state.progress_total:
                    state.status = "completed"
                    feedback = (
                        f"Awesome chain! Final score: {state.score}/{state.progress_total}. "
                        "Tap Restart to play again or Exit to return to chat."
                    )
            else:
                state.revealed = True
                if state.progress_current >= state.progress_total:
                    state.status = "completed"
                    feedback = (
                        f"{feedback} Activity finished — Final Score: {state.score}/{state.progress_total}! "
                        "Say 'restart' to play again or 'exit' to chat."
                    )
                else:
                    feedback = f"{feedback} Score: {state.score}/{state.progress_total}. Say 'next' for the next one or 'exit' to talk."
        state.last_feedback = feedback
        return feedback, state

    async def handle_chat_message_if_active(
        self,
        repo: Repository,
        session_id: str,
        message: str,
        language: str = "en",
        access_token: Optional[str] = None,
    ) -> Optional[tuple[str, ActiveGameState, bool]]:
        """Process an incoming chat/voice turn when a game is active.

        Returns (reply, state, exited_to_chat) or None if no active game exists.
        """
        state = self._sessions.get(session_id)
        if state is None or state.status != "active":
            return None

        if detect_game_exit_request(message):
            reply, updated = await self.process_action(
                repo, session_id, "exit", answer_text=message, language=language, access_token=access_token
            )
            return reply, updated, True

        if GAME_HINT_RE.search(message or ""):
            reply, updated = await self.process_action(
                repo, session_id, "hint", language=language, access_token=access_token
            )
            return reply, updated, False

        if GAME_RESTART_RE.search(message or ""):
            reply, updated = await self.process_action(
                repo, session_id, "restart", language=language, access_token=access_token
            )
            return reply, updated, False

        if GAME_NEXT_RE.search(message or ""):
            reply, updated = await self.process_action(
                repo, session_id, "next", language=language, access_token=access_token
            )
            return reply, updated, False

        if GAME_REVEAL_RE.search(message or ""):
            reply, updated = await self.process_action(
                repo, session_id, "reveal", language=language, access_token=access_token
            )
            return reply, updated, False

        reply, updated = await self.process_action(
            repo, session_id, "answer", answer_text=message, language=language, access_token=access_token
        )
        return reply, updated, False


game_session_manager = GameSessionManager()
