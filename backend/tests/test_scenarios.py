import json
from pathlib import Path

SCENARIOS_DIR = Path(__file__).resolve().parent.parent / "scenarios"


def test_thirty_json_scenarios_present_and_valid() -> None:
    files = sorted(SCENARIOS_DIR.glob("scenario_*.json"))
    assert len(files) == 30, f"Expected 30 scenario files, found {len(files)}"

    required_keys = {
        "id",
        "title",
        "language",
        "category",
        "turns",
        "expected_final_mode",
        "expected_safety_level",
        "evaluation_notes",
    }

    seen_ids = set()
    for path in files:
        data = json.loads(path.read_text(encoding="utf-8"))
        assert required_keys.issubset(data.keys()), f"Missing keys in {path.name}"
        assert data["id"] not in seen_ids
        seen_ids.add(data["id"])
        assert data["language"] in ("en", "te", "mixed")
        assert isinstance(data["turns"], list) and len(data["turns"]) >= 1
        for turn in data["turns"]:
            assert "user" in turn and "expected_mode" in turn
