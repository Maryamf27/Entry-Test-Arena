"""Offline tests for exam-specific authoring and syllabus validation."""

import json
import tempfile
import unittest
from pathlib import Path

from scraper import build_question_dataset as builder
from scraper.validate_question_dataset import (
    PROJECT_DIR,
    build_syllabus_index,
    validate_dataset,
    validate_syllabus_structure,
)


DATA_DIR = PROJECT_DIR / "data"
MDCAT = DATA_DIR / "mdcat-syllabus.json"
ECAT = DATA_DIR / "ecat-pre-engineering-syllabus.json"
NAT_IE = DATA_DIR / "nts-nat-ie-syllabus.json"


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def first_question(syllabus, subject, stem="Test question"):
    subjects, units, topics = build_syllabus_index(syllabus)
    unit = next(key for key, owner in units.items() if owner == subject)
    topic = next(key for key, value in topics.items() if value["subject_id"] == subject)
    reference = next(iter(topics[topic]["slo_references"]))
    return {
        "question": f"{stem} for {subject}?",
        "options": ["Correct", "Distractor A", "Distractor B", "Distractor C"],
        "correct_answer_index": 0,
        "explanation": "The first option follows from the stated condition.",
        "subject": subject,
        "unit_id": unit,
        "topic_id": topic,
        "slo_reference": reference,
        "difficulty": "easy",
        "source_type": "original",
        "source_reference": "Test-only independently authored content.",
    }


class SyllabusValidationTests(unittest.TestCase):
    def test_mdcat_legacy_sample_still_validates(self):
        syllabus = load_json(MDCAT)
        sample = load_json(PROJECT_DIR / "scraper/output/biology/authored-sample.json")
        self.assertEqual(validate_dataset(sample, syllabus), [])

    def test_nat_ie_official_references_validate_for_all_six_subjects(self):
        syllabus = load_json(NAT_IE)
        published_counts = sum(
            reference.get("question_count", 0)
            for subject in syllabus["subjects"]
            for unit in subject["official_units"]
            for topic in unit["topics"]
            for reference in topic["slos"]
        )
        self.assertEqual(published_counts, syllabus["metadata"]["question_count"])
        self.assertEqual(syllabus["metadata"]["duration_minutes"], 120)
        questions = [
            first_question(syllabus, subject["id"], f"NAT validation {index}")
            for index, subject in enumerate(syllabus["subjects"])
        ]
        dataset = {
            "schema_version": 1,
            "metadata": {"exam_key": "nts_nat", "category_key": "nat_ie"},
            "questions": questions,
        }
        self.assertEqual(validate_dataset(dataset, syllabus), [])

    def test_cross_track_metadata_is_rejected(self):
        syllabus = load_json(NAT_IE)
        dataset = {
            "metadata": {"exam_key": "ecat", "category_key": "pre_engineering"},
            "questions": [first_question(syllabus, "nat_ie_english")],
        }
        errors = validate_dataset(dataset, syllabus)
        self.assertTrue(any("does not match syllabus examination" in error for error in errors))

    def test_all_three_syllabus_manifests_have_valid_track_and_reference_structure(self):
        for path in (MDCAT, ECAT, NAT_IE):
            with self.subTest(path=path.name):
                self.assertEqual(validate_syllabus_structure(load_json(path)), [])

    def test_ecat_has_verified_part_i_and_part_ii_chapter_references(self):
        syllabus = load_json(ECAT)
        self.assertEqual(
            {subject["id"] for subject in syllabus["subjects"]},
            {"ecat_mathematics", "ecat_physics", "ecat_chemistry", "ecat_english"},
        )
        self.assertEqual(syllabus["metadata"]["coverage_status"], "partial_chapter_reference_only")
        self.assertEqual(
            syllabus["metadata"]["pattern"],
            {
                "mathematics": 30,
                "physics": 30,
                "chemistry": 30,
                "english": 10,
                "total": 100,
                "duration_minutes": 100,
                "marks_per_correct": 4,
                "negative_marking": False,
                "source_id": "uet_ecat_about",
                "verification_status": "verified",
            },
        )
        for subject in syllabus["subjects"][:3]:
            parts = {unit["part"] for unit in subject["official_units"]}
            self.assertEqual(parts, {"I", "II"})
            for unit in subject["official_units"]:
                self.assertEqual(len(unit["topics"]), 1)
                reference = unit["topics"][0]["slos"][0]
                self.assertEqual(reference["reference_type"], "official_chapter_reference")
                self.assertNotIn("SLO", reference["id"].upper())
        english = syllabus["subjects"][3]
        self.assertEqual(english["official_units"], [])
        self.assertEqual(english["unit_count_by_part"], {"part_i": 14, "part_ii": 13})

    def test_duplicate_chapter_topic_and_reference_ids_are_rejected(self):
        syllabus = load_json(ECAT)
        subject = syllabus["subjects"][0]
        duplicate = json.loads(json.dumps(subject["official_units"][0]))
        duplicate_topic = json.loads(json.dumps(subject["official_units"][0]["topics"][0]))
        subject["official_units"][0]["topics"].append(duplicate_topic)
        subject["official_units"].append(duplicate)
        errors = validate_syllabus_structure(syllabus)
        self.assertTrue(any("Duplicate unit/chapter reference" in error for error in errors))
        self.assertTrue(any("Duplicate topic reference" in error for error in errors))
        self.assertTrue(any("Duplicate source reference" in error for error in errors))

    def test_ecat_reference_to_unknown_source_is_rejected(self):
        syllabus = load_json(ECAT)
        reference = syllabus["subjects"][0]["official_units"][0]["topics"][0]["slos"][0]
        reference["source_id"] = "invented-source"
        errors = validate_syllabus_structure(syllabus)
        self.assertTrue(any("uses unknown source id" in error for error in errors))

    def test_ecat_dataset_cannot_use_an_mdcat_subject_or_reference_path(self):
        syllabus = load_json(ECAT)
        dataset = {
            "metadata": {"exam_key": "ecat", "category_key": "pre_engineering"},
            "questions": [first_question(load_json(MDCAT), "biology", "Cross-track item")],
        }
        errors = validate_dataset(dataset, syllabus)
        self.assertTrue(any("not an official subject ID" in error for error in errors))
        self.assertTrue(any("unit_id does not reference an official unit" in error for error in errors))


class BuilderTests(unittest.TestCase):
    def _write_authoring(self, root, subject, reference, stem):
        directory = root / "authoring" / subject
        directory.mkdir(parents=True, exist_ok=True)
        (directory / "test.txt").write_text(
            f"@ {reference}\nE|{stem}?|Correct answer|Wrong answer one|Wrong answer two|Wrong answer three|A short explanation.\n",
            encoding="utf-8",
        )

    def test_mdcat_builder_keeps_existing_subject_paths_and_provenance(self):
        syllabus = load_json(MDCAT)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            self._write_authoring(root, "biology", "1.1", "MDCAT builder regression")
            self.assertEqual(builder.build("biology", MDCAT, root), 0)
            output = load_json(root / "output/biology/authored-questions.json")
        question = output["questions"][0]
        self.assertEqual(question["subject"], "biology")
        self.assertEqual(question["unit_id"], "biology/unit/1")
        self.assertEqual(question["topic_id"], "biology/unit/1/topic/viruses")
        self.assertEqual(question["slo_reference"], "1.1")
        self.assertEqual(
            question["source_reference"],
            "MDCAT Arena original item; independently authored against PM&DC MDCAT 2025 syllabus SLO 1.1",
        )

    def test_nat_ie_builder_uses_each_exam_specific_subject_and_reference(self):
        syllabus = load_json(NAT_IE)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for index, subject in enumerate(syllabus["subjects"]):
                reference = subject["official_units"][0]["topics"][0]["slos"][0]["id"]
                self._write_authoring(root, subject["id"], reference, f"NAT builder sample {index}")
                self.assertEqual(builder.build(subject["id"], NAT_IE, root), 0)
                output = load_json(root / "output" / subject["id"] / "authored-questions.json")
                question = output["questions"][0]
                self.assertEqual(question["subject"], subject["id"])
                self.assertTrue(question["unit_id"].startswith(f"{subject['id']}/unit/"))
                self.assertTrue(question["topic_id"].startswith(question["unit_id"] + "/topic/"))
                self.assertEqual(question["slo_reference"], reference)
                self.assertIn("NTS NAT-IE official pattern reference", question["source_reference"])

    def test_ecat_builder_uses_track_subject_path_and_chapter_provenance(self):
        syllabus = load_json(ECAT)
        syllabus["metadata"].pop("question_provenance_template", None)
        subject = syllabus["subjects"][0]
        unit = subject["official_units"][0]
        reference = unit["topics"][0]["slos"][0]["id"]
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            manifest = root / "ecat-syllabus.json"
            manifest.write_text(json.dumps(syllabus), encoding="utf-8")
            self._write_authoring(root, subject["id"], reference, "ECAT builder regression")
            self.assertEqual(builder.build(subject["id"], manifest, root), 0)
            output = load_json(root / "output" / subject["id"] / "authored-questions.json")
        question = output["questions"][0]
        self.assertEqual(question["subject"], "ecat_mathematics")
        self.assertEqual(question["unit_id"], f"ecat_mathematics/unit/{unit['unit_number']}")
        self.assertEqual(question["topic_id"], f"{question['unit_id']}/topic/complex-numbers")
        self.assertEqual(question["slo_reference"], reference)
        self.assertIn("UET ECAT Pre-Engineering", question["source_reference"])
        self.assertNotIn("MDCAT", question["source_reference"])
        self.assertEqual(output["metadata"]["exam_key"], "ecat")
        self.assertEqual(output["metadata"]["coverage_status"], "partial_chapter_reference_only")
        self.assertEqual(output["metadata"]["syllabus_source_url"], "https://ecat.uet.edu.pk/general/ecat")


class NatAuthoredBankTests(unittest.TestCase):
    """The committed NAT-IE skill-section datasets must cover the official pattern."""

    SKILL_SUBJECTS = ("nat_ie_english", "nat_ie_analytical", "nat_ie_quantitative")

    def _pattern_counts(self):
        syllabus = load_json(NAT_IE)
        counts = {}
        for subject in syllabus["subjects"]:
            for unit in subject["official_units"]:
                for topic in unit["topics"]:
                    for reference in topic["slos"]:
                        counts[(subject["id"], reference["id"])] = reference["question_count"]
        return syllabus, counts

    def test_skill_section_datasets_validate_and_cover_every_pattern_subtopic(self):
        syllabus, pattern = self._pattern_counts()
        for subject in self.SKILL_SUBJECTS:
            with self.subTest(subject=subject):
                dataset = load_json(PROJECT_DIR / "scraper/output" / subject / "authored-questions.json")
                self.assertEqual(validate_dataset(dataset, syllabus), [])
                self.assertEqual(dataset["metadata"]["exam_key"], "nts_nat")
                actual = {}
                for question in dataset["questions"]:
                    actual[question["slo_reference"]] = actual.get(question["slo_reference"], 0) + 1
                for (owner, reference), required in pattern.items():
                    if owner == subject:
                        # A full mock needs at least the published count per subtopic.
                        self.assertGreaterEqual(actual.get(reference, 0), required, reference)

    def test_each_skill_section_can_fill_a_full_mock_section(self):
        for subject in self.SKILL_SUBJECTS:
            dataset = load_json(PROJECT_DIR / "scraper/output" / subject / "authored-questions.json")
            self.assertGreaterEqual(len(dataset["questions"]), 20, subject)

    def test_quantitative_answers_are_machine_checked(self):
        import subprocess
        import sys
        result = subprocess.run(
            [sys.executable, str(PROJECT_DIR / "scraper" / "check_nat_quantitative.py")],
            capture_output=True, text=True,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
