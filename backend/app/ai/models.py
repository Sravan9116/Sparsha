from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Literal, Optional

ModeType = Literal[
    "LISTENING",
    "COMFORT",
    "PLAYFUL",
    "GUIDANCE",
    "QUIET",
    "SAFETY",
    "NORMAL",
]

InteractionPref = Literal[
    "wants_space",
    "wants_advice",
    "wants_to_vent",
    "welcomes_humor",
    "none",
]

VALID_MODES = {
    "LISTENING",
    "COMFORT",
    "PLAYFUL",
    "GUIDANCE",
    "QUIET",
    "SAFETY",
    "NORMAL",
}

VALID_PREFERENCES = {
    "wants_space",
    "wants_advice",
    "wants_to_vent",
    "welcomes_humor",
    "none",
}


@dataclass
class InterpretationResult:
    """Ephemeral turn interpretation (expressed_emotion is NEVER persisted)."""

    intent: str = "general_sharing"
    expressed_emotion: str = "neutral"
    interaction_preference: InteractionPref = "none"
    suggested_mode: ModeType = "LISTENING"
    humor_allowed: bool = True
    advice_allowed: bool = False
    requires_safety_review: bool = False


@dataclass
class ModeSelectionResult:
    mode: ModeType
    interaction_preference: InteractionPref
    humor_rejected: bool
    humor_allowed: bool
    advice_allowed: bool
    explicit_command: Optional[str] = None
    humor_blocked_notice: bool = False


@dataclass
class ValidationResult:
    is_valid: bool
    violations: List[str] = field(default_factory=list)


@dataclass
class EngineTurnOutput:
    reply: str
    mode: ModeType
    game: Optional[Dict[str, object]]
    safety_level: str
    show_help_card: bool
    crisis_resources: List[Dict[str, str]]
    interaction_preference: InteractionPref
    humor_rejected: bool
