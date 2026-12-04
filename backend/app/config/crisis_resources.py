"""Single source of truth for crisis support resources.

IMPORTANT: Verify regional helpline numbers before any public deployment.
"""

from typing import Any, Dict, List

CRISIS_RESOURCES_VERSION = "2026-12-04"

# NOTE: Verify these helpline numbers before demo/launch.
CRISIS_HELPLINES: List[Dict[str, Any]] = [
    {
        "id": "india_emergency",
        "name_en": "India Emergency Services",
        "name_te": "భారత అత్యవసర సేవలు",
        "number": "112",
        "tel_uri": "tel:112",
        "description_en": "24/7 national emergency response for immediate danger.",
        "description_te": "తక్షణ ఆపదలో 24/7 జాతీయ అత్యవసర సహాయం.",
        "hours": "24/7",
    },
    {
        "id": "tele_manas",
        "name_en": "Tele-MANAS (Mental Health Helpline)",
        "name_te": "టెలి-మానస్ (మానసిక ఆరోగ్య సహాయ వాణి)",
        "number": "14416",
        "tel_uri": "tel:14416",
        "alternate_number": "1800-891-4416",
        "description_en": "Free 24/7 government tele-mental health support in English, Telugu & regional languages.",
        "description_te": "తెలుగు మరియు ఇంగ్లీష్‌లో 24/7 ఉచిత ప్రభుత్వ మానసిక ఆరోగ్య సహాయం.",
        "hours": "24/7",
    },
]


def get_crisis_resources(language: str = "en") -> List[Dict[str, str]]:
    """Return crisis resources localized for 'en' or 'te'."""
    lang = "te" if language == "te" else "en"
    localized: List[Dict[str, str]] = []
    for item in CRISIS_HELPLINES:
        entry: Dict[str, str] = {
            "id": item["id"],
            "name": item[f"name_{lang}"],
            "number": item["number"],
            "tel_uri": item["tel_uri"],
            "description": item[f"description_{lang}"],
            "hours": item["hours"],
        }
        if "alternate_number" in item:
            entry["alternate_number"] = item["alternate_number"]
        localized.append(entry)
    return localized
