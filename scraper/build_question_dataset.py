"""Build an importer-ready dataset from compact authoring files.

Authoring files live in scraper/authoring/<subject>/*.txt. Format:

    # comment
    @ 3.9                      <- verified syllabus/reference id
    E|question|correct|distractor1|distractor2|distractor3|explanation
    M|...
    H|...

E/M/H = easy/medium/hard. The author writes the correct answer first; this
script deterministically places it at a balanced position (0-3) and records
the 0-based correct_answer_index. Nothing is imported anywhere.

Usage: python3 scraper/build_question_dataset.py biology
       python3 scraper/build_question_dataset.py nat_ie_english
       python3 scraper/build_question_dataset.py ecat_mathematics --syllabus <official-syllabus.json>
"""

import hashlib
import json
import sys
import argparse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate_question_dataset import (  # noqa: E402
    SYLLABUS_PATH, load_syllabus, topic_id, unit_id, validate_dataset,
    validate_syllabus_structure,
)

SCRAPER_DIR = Path(__file__).resolve().parent
DIFF = {"E": "easy", "M": "medium", "H": "hard"}


def default_syllabus_path(subject_id):
    if subject_id.startswith("ecat_"):
        return SCRAPER_DIR.parent / "data" / "ecat-pre-engineering-syllabus.json"
    if subject_id.startswith("nat_ie_"):
        return SCRAPER_DIR.parent / "data" / "nts-nat-ie-syllabus.json"
    return SYLLABUS_PATH


def reference_index(syllabus, subject_id):
    idx = {}
    for subject in syllabus["subjects"]:
        if subject["id"] != subject_id:
            continue
        for unit in subject["official_units"]:
            for topic in unit["topics"]:
                for reference in topic["slos"]:
                    idx[reference["id"]] = (
                        unit_id(subject_id, unit["unit_number"]),
                        topic_id(subject_id, unit["unit_number"], topic["name"]),
                    )
    return idx


def parse_authoring(subject_id, idx, scraper_dir=SCRAPER_DIR):
    problems, items = [], {}  # reference -> [(diff, q, correct, [d], expl, src)]
    files = sorted((scraper_dir / "authoring" / subject_id).glob("*.txt"))
    if not files:
        problems.append(f"No authoring files found for subject {subject_id}")
    for path in files:
        current = None
        for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            where = f"{path.name}:{n}"
            if line.startswith("@"):
                current = line[1:].strip()
                if current not in idx:
                    problems.append(f"{where}: reference '{current}' is not an official {subject_id} syllabus reference")
                    current = None
                continue
            if current is None:
                problems.append(f"{where}: question line before a valid @ reference header")
                continue
            parts = [p.strip() for p in line.split("|")]
            if len(parts) != 7 or parts[0] not in DIFF or not all(parts[1:]):
                problems.append(f"{where}: expected 'E|M|H|question|correct|d1|d2|d3|explanation' (7 non-empty fields)")
                continue
            items.setdefault(current, []).append(
                (DIFF[parts[0]], parts[1], parts[2], parts[3:6], parts[6], path.name)
            )
    return items, problems


def _reference_sort_key(reference):
    try:
        return (0, tuple(int(part) for part in reference.split(".")))
    except ValueError:
        return (1, reference)


def build(subject_id, syllabus_path=None, scraper_dir=SCRAPER_DIR):
    syllabus_path = Path(syllabus_path) if syllabus_path else default_syllabus_path(subject_id)
    try:
        syllabus = load_syllabus(syllabus_path)
    except (OSError, ValueError) as error:
        print(f"{subject_id}: cannot load syllabus {syllabus_path}: {error}")
        return 1

    syllabus_errors = validate_syllabus_structure(syllabus)
    if syllabus_errors:
        print(f"{subject_id}: syllabus manifest is invalid:")
        for error in syllabus_errors:
            print(f"  {error}")
        return 1

    subject = next((item for item in syllabus["subjects"] if item["id"] == subject_id), None)
    if subject is None:
        print(f"{subject_id}: subject is not declared by {syllabus_path}")
        return 1

    idx = reference_index(syllabus, subject_id)
    metadata = syllabus.get("metadata", {})
    if not idx:
        note = metadata.get("reference_model_note") or metadata.get("subjects_note") or "No verified topic/reference coverage is available."
        print(f"{subject_id}: cannot build questions without official topic/reference IDs. {note}")
        return 1

    items, problems = parse_authoring(subject_id, idx, scraper_dir)
    questions = []
    provenance_template = metadata.get("question_provenance_template")
    if not provenance_template:
        exam_name = metadata.get("exam_name", "the selected examination")
        provenance_template = (
            "Arena original item; independently authored against "
            f"{exam_name} official syllabus reference {{slo}}"
        )
    sources = metadata.get("sources", [])
    first_source = next(
        (source for source in sources if isinstance(source, dict)), {}
    ) if isinstance(sources, list) else {}

    for slo in sorted(items, key=_reference_sort_key):
        offset = int(hashlib.md5(f"{subject_id}:{slo}".encode()).hexdigest(), 16) % 4
        for i, (diff, q, correct, distractors, expl, _f) in enumerate(items[slo]):
            pos = (offset + i) % 4
            options = list(distractors)
            options.insert(pos, correct)
            u, t = idx[slo]
            questions.append({
                "question": q, "options": options, "correct_answer_index": pos,
                "explanation": expl, "subject": subject_id, "unit_id": u, "topic_id": t,
                "slo_reference": slo, "difficulty": diff, "source_type": "original",
                "source_reference": provenance_template.format(
                    slo=slo,
                    exam_name=metadata.get("exam_name", "the selected examination"),
                    source_name=metadata.get("source_name", metadata.get("source_document", "official source")),
                ),
            })
    dataset = {
        "schema_version": 1,
        "reference_scheme": "subject/unit/{unit_number}/topic/{topic_slug}",
        "answer_index_base": 0,
        "metadata": {
            "exam_key": metadata.get("exam_key", "mdcat"),
            "category_key": metadata.get("category_key"),
            "syllabus_source_url": metadata.get("source_url") or first_source.get("url"),
            "syllabus_source_urls": [
                source.get("url")
                for source in sources
                if isinstance(source, dict) and isinstance(source.get("url"), str)
            ] if isinstance(sources, list) else [],
            "verification_status": metadata.get("verification_status", "verified"),
            "coverage_status": metadata.get("coverage_status", "legacy_mdcat"),
        },
        "questions": questions,
    }
    errors = validate_dataset(dataset, syllabus)
    print(f"{subject_id}: parsed {sum(len(v) for v in items.values())} items for {len(items)} references")
    for p in problems + errors:
        print("  ", p)
    if problems or errors:
        print("No dataset written; fix authoring/validation errors first.")
        return 1

    out = scraper_dir / "output" / subject_id / "authored-questions.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(dataset, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(questions)} questions -> {out}")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build a question dataset for one exam subject.")
    parser.add_argument("subject", nargs="?", default="biology")
    parser.add_argument("--syllabus", type=Path, default=None,
                        help="Override the syllabus; defaults by subject key (MDCAT, ECAT, or NAT-IE).")
    args = parser.parse_args()
    sys.exit(build(args.subject, args.syllabus))
