from __future__ import annotations

import re
from typing import Dict, List, Optional

from app.db.repositories import Repository, WellnessTaskRecord

FALLBACK_WELLNESS_TASKS: List[WellnessTaskRecord] = [
    WellnessTaskRecord(
        id="breathing-break",
        category="breathing",
        duration_seconds=60,
        title_en="Short Breathing Break",
        title_te="చిన్న శ్వాస విరామం",
        description_en="A calm one-minute pause with slow inhales and unhurried exhales.",
        description_te="నెమ్మదిగా గాలి పీల్చుకుని వదిలే ఒక నిమిషపు ప్రశాంత విరామం.",
        steps_en=[
            "Sit comfortably and drop your shoulders.",
            "Breathe in gently for 4 seconds.",
            "Breathe out slowly for 6 seconds.",
            "Repeat four calm cycles at your own pace.",
        ],
        steps_te=[
            "హాయిగా కూర్చుని భుజాలను వదులుగా ఉంచండి.",
            "4 సెకన్ల పాటు నెమ్మదిగా శ్వాస తీసుకోండి.",
            "6 సెకన్ల పాటు మెల్లగా శ్వాస వదలండి.",
            "మీ సౌకర్యాన్ని బట్టి 4 సార్లు ఇలా చేయండి.",
        ],
        sort_order=1,
    ),
    WellnessTaskRecord(
        id="drink-water",
        category="hydration",
        duration_seconds=30,
        title_en="Drink a Glass of Water",
        title_te="ఒక గ్లాసు నీళ్ళు తాగండి",
        description_en="Step away for half a minute and hydrate slowly.",
        description_te="కాసేపు ఆగి ఒక గ్లాసు మంచి నీళ్ళు నెమ్మదిగా తాగండి.",
        steps_en=[
            "Pour a fresh glass of cool or room-temperature water.",
            "Take three unhurried sips.",
            "Notice your shoulders relaxing as you pause.",
        ],
        steps_te=[
            "ఒక గ్లాసు మంచి నీళ్ళు తీసుకోండి.",
            "ఆగకుండా నెమ్మదిగా మూడు గుక్కలు తాగండి.",
            "చిన్న విరామంతో హాయిగా శ్వాస తీసుకోండి.",
        ],
        sort_order=2,
    ),
    WellnessTaskRecord(
        id="short-walk",
        category="movement",
        duration_seconds=180,
        title_en="3-Minute Fresh Air Walk",
        title_te="3 నిమిషాల చిన్న నడక",
        description_en="Stretch your legs around your room, balcony, or hallway.",
        description_te="గదిలో లేదా బాల్కనీలో మూడు నిమిషాల పాటు నెమ్మదిగా నడవండి.",
        steps_en=[
            "Stand up gently from your chair or bed.",
            "Walk slowly around your room or step near a window.",
            "Look at something distant and notice five colors around you.",
        ],
        steps_te=[
            "కూర్చున్న చోటు నుండి నెమ్మదిగా లేవండి.",
            "గదిలో లేదా కిటికీ దగ్గర మెల్లగా నడవండి.",
            "దూరంగా ఉన్న ఏదైనా చూసి, చుట్టూ ఉన్న ఐదు రంగులను గమనించండి.",
        ],
        sort_order=3,
    ),
    WellnessTaskRecord(
        id="write-thoughts",
        category="reflection",
        duration_seconds=120,
        title_en="Jot Down 3 Thoughts",
        title_te="3 ఆలోచనలు రాయండి",
        description_en="Untangle your head by noting three small thoughts on paper or here.",
        description_te="మనసులో ఉన్న మూడు చిన్న ఆలోచనలను కాగితంపై లేదా ఇక్కడ రాసుకోండి.",
        steps_en=[
            "Pick any 3 things currently sitting on your mind.",
            "Name them in short honest phrases — no need for neat sentences.",
            "Look at them and choose just one tiny thing that can wait.",
        ],
        steps_te=[
            "ప్రస్తుతం మనసులో ఉన్న ఏవైనా 3 విషయాలను గుర్తించండి.",
            "చిన్న పదాల్లో వాటిని రాసుకోండి — పెద్ద వాక్యాలు అవసరం లేదు.",
            "వాటిలో ఇప్పుడే చేయనవసరం లేని ఒక విషయాన్ని పక్కన పెట్టండి.",
        ],
        sort_order=4,
    ),
    WellnessTaskRecord(
        id="relaxing-sounds",
        category="calm",
        duration_seconds=120,
        title_en="Listen to Relaxing Sounds",
        title_te="ప్రశాంతమైన శబ్దాలు వినండి",
        description_en="Rest your eyes for two minutes with gentle ambient rain or soft chimes.",
        description_te="వర్షం లేదా మృదువైన ప్రకృతి శబ్దాలను రెండు నిమిషాలు కళ్ళు మూసుకుని వినండి.",
        steps_en=[
            "Tap Play Ambient Calm below or look out a quiet window.",
            "Soften your gaze or close your eyes gently.",
            "Let ambient sound fill the background for two minutes.",
        ],
        steps_te=[
            "క్రింద ఉన్న ప్రశాంత ధ్వనిని ప్లే చేయండి లేదా కిటికీ బయట చూడండి.",
            "కళ్ళను మెల్లగా మూసి ఉంచండి.",
            "రెండు నిమిషాల పాటు ఆ ప్రశాంతతను ఆస్వాదించండి.",
        ],
        sort_order=5,
    ),
    WellnessTaskRecord(
        id="screen-break",
        category="rest",
        duration_seconds=60,
        title_en="Quick Screen Break",
        title_te="స్క్రీన్ నుండి చిన్న విరామం",
        description_en="Give your eyes a gentle 60-second rest away from bright pixels.",
        description_te="కళ్ళకు విశ్రాంతినిచ్చేలా 60 సెకన్ల పాటు స్క్రీన్ పక్కన పెట్టండి.",
        steps_en=[
            "Look away from your phone or laptop toward a soft, distant spot.",
            "Blink slowly a few times to ease eye dryness.",
            "Return only when your eyes feel rested.",
        ],
        steps_te=[
            "ఫోన్ లేదా లాప్‌టాప్ నుండి చూపు తిప్పి దూరంగా చూడండి.",
            "కనురెప్పలను నెమ్మదిగా రెండు మూడు సార్లు ఆర్పండి.",
            "కళ్ళు హాయిగా అనిపించాకే మళ్ళీ చూడండి.",
        ],
        sort_order=6,
    ),
    WellnessTaskRecord(
        id="gratitude-moment",
        category="reflection",
        duration_seconds=90,
        title_en="Small Gratitude Pause",
        title_te="చిన్న కృతజ్ఞతా క్షణం",
        description_en="Notice one tiny comforting detail from today, no matter how ordinary.",
        description_te="ఈ రోజు జరిగిన ఏదైనా ఒక చిన్న మంచి విషయాన్ని గుర్తు చేసుకోండి.",
        steps_en=[
            "Think of one small thing that was okay or gentle today (a cup of tea, quiet breeze, a kind message).",
            "Hold onto that small moment for a breath.",
        ],
        steps_te=[
            "ఈ రోజు మీకు నచ్చిన ఒక చిన్న విషయాన్ని (వేడి టీ, చల్లని గాలి, ఒక మంచి మాట) గుర్తు చేసుకోండి.",
            "ఆ మంచి క్షణాన్ని ఒక శ్వాస పాటు మనసులో నిలుపుకోండి.",
        ],
        sort_order=7,
    ),
    WellnessTaskRecord(
        id="short-stretch",
        category="movement",
        duration_seconds=60,
        title_en="Gentle Neck & Shoulder Reset",
        title_te="మెడ మరియు భుజాల సడలింపు",
        description_en="Release stiffness from sitting by rolling shoulders gently.",
        description_te="కూర్చుని ఉండటం వల్ల వచ్చిన బిగుతును తగ్గించుకోవడానికి భుజాలను మెల్లగా కదపండి.",
        steps_en=[
            "Roll both shoulders slowly backward 4 times.",
            "Gently tilt your ear toward each shoulder for 5 seconds.",
            "Wiggle your fingers and shake out any tension.",
        ],
        steps_te=[
            "రెండు భుజాలను నెమ్మదిగా వెనుకకు 4 సార్లు తిప్పండి.",
            "మెడను కుడి, ఎడమ వైపులకు 5 సెకన్ల పాటు మెల్లగా వంచండి.",
            "చేతి వేళ్ళను కదిలిస్తూ శరీరాన్ని వదులుగా ఉంచండి.",
        ],
        sort_order=8,
    ),
]

_TASK_BY_ID: Dict[str, WellnessTaskRecord] = {t.id: t for t in FALLBACK_WELLNESS_TASKS}

_SUGGESTION_RULES = [
    (re.compile(r"\b(eye|eyes|screen|laptop|phone|staring|headache)\b", re.I), "screen-break"),
    (re.compile(r"\b(water|thirsty|dehydrated|dry|tired|exhausted)\b", re.I), "drink-water"),
    (re.compile(r"\b(overwhelmed|racing|overthinking|too much|cluttered|thoughts)\b", re.I), "write-thoughts"),
    (re.compile(r"\b(anxious|panic|tense|stressed|breath|breathing|calm down|calm)\b", re.I), "breathing-break"),
    (re.compile(r"\b(neck|shoulder|stiff|sitting|back|stretch)\b", re.I), "short-stretch"),
    (re.compile(r"\b(walk|fresh air|stuck|restless)\b", re.I), "short-walk"),
    (re.compile(r"\b(music|sound|noise|relax|quiet)\b", re.I), "relaxing-sounds"),
]


def task_to_dict(task: WellnessTaskRecord, language: str = "en") -> Dict[str, object]:
    lang = "te" if language == "te" else "en"
    return {
        "id": task.id,
        "category": task.category,
        "duration_seconds": task.duration_seconds,
        "title": task.title_te if lang == "te" else task.title_en,
        "title_en": task.title_en,
        "title_te": task.title_te,
        "description": task.description_te if lang == "te" else task.description_en,
        "description_en": task.description_en,
        "description_te": task.description_te,
        "steps": task.steps_te if lang == "te" else task.steps_en,
        "steps_en": task.steps_en,
        "steps_te": task.steps_te,
        "sort_order": task.sort_order,
    }


async def list_wellness_tasks(
    repo: Repository,
    access_token: Optional[str] = None,
) -> List[WellnessTaskRecord]:
    try:
        rows = await repo.list_wellness_tasks(access_token=access_token)
        if rows:
            return rows
    except Exception:
        pass
    return list(FALLBACK_WELLNESS_TASKS)


def recommend_task_for_context(
    message: str,
    mode: str,
    tasks_enabled: bool = True,
) -> Optional[WellnessTaskRecord]:
    """Return a gentle contextual wellness activity only when helpful (never during SAFETY)."""
    if not tasks_enabled or mode in ("SAFETY", "QUIET", "PLAYFUL", "ENGAGEMENT"):
        return None
    text = (message or "").strip()
    if not text:
        return None
    for pattern, task_id in _SUGGESTION_RULES:
        if pattern.search(text):
            return _TASK_BY_ID.get(task_id)
    if mode in ("GUIDANCE", "COMFORT") and re.search(
        r"\b(help|suggest|what should i do|what can i do|break|reset|feel better|సలహా|విరామం|ఏం చేయాలి)\b",
        text,
        re.I,
    ):
        return _TASK_BY_ID["breathing-break"]
    return None
