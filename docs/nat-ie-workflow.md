# NTS NAT-IE workflow

Status as of 2026-11-29. The blueprint (`nts_nat_ie_2026`) is a **draft** mock: 90 questions, 120 minutes, 20 English, 20 Analytical, 20 Quantitative, 10 Physics, 10 Chemistry, 10 Mathematics. Scoring (1 point, no penalty) is an Arena default, not an NTS rule; keep `is_provisional = true`.

## What exists

| Section | Source | Count | Where |
|---|---|---:|---|
| English (A1-A5) | Original, authored here | 40 | `scraper/authoring/nat_ie_english/initial-40.txt` |
| Analytical (B1-B2) | Original, authored here | 40 | `scraper/authoring/nat_ie_analytical/initial-40.txt` |
| Quantitative (C1-C3) | Original, authored here | 40 | `scraper/authoring/nat_ie_quantitative/initial-40.txt` |
| Physics (D1) | Reviewed ECAT items, linked | 14 | migration `20261129000100_nat_ie_shared_science_questions.sql` |
| Chemistry (D2) | Reviewed ECAT items, linked | 16 | same migration |
| Mathematics (D3) | Reviewed ECAT items, linked | 14 | same migration |

Each skill dataset holds exactly twice the NTS subtopic counts (for example English 10/6/8/10/6), so a random section draw matches the pattern on average. Every Quantitative answer is recomputed by `scraper/check_nat_quantitative.py`.

The linked science items are the easy/basic ones from the ECAT bank (12 of 14 easy in Physics, 14 of 16 in Chemistry, 12 of 14 in Mathematics), chosen because NAT's subject section is a third of the paper. They are labelled by their original HSSC Pre-Engineering ECAT chapter references, not as NTS-official. Association `alignment_status` stays `unconfirmed`.

## Run order

1. Import the NAT-IE syllabus nodes: `npm run import:syllabus -- --syllabus data/nts-nat-ie-syllabus.json`
2. Make sure the ECAT bank is imported first (the migration checks for it): `npm run import:questions:all -- --track ecat`
3. Rebuild and validate the skill datasets if you edited an authoring file:
   `python3 scraper/build_question_dataset.py nat_ie_english` (likewise `nat_ie_analytical`, `nat_ie_quantitative`), then `python3 scraper/validate_question_dataset.py scraper/output/<subject>/authored-questions.json`
4. Dry run, then import: `npm run import:questions:all:check -- --track nts_nat`, then `npm run import:questions:all -- --track nts_nat`
5. Apply migrations: `supabase db push` (adds the 44 draft, inactive NAT-IE science associations).
6. After reviewing them, promote: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/sql/promote-nat-ie-shared-questions.sql`. It rolls back unless each science section has at least 10 mock-eligible questions.
7. Publish the "NTS NAT-IE" mock from the admin screen. The publish guard blocks it until every section meets its blueprint count.

## Practice vs mock

Practice draws from owned questions and from any association, including draft ones; the subject cards use `count_practice_questions_for_subject` (migration `20261129000200_practice_question_count.sql`) so the count matches. Mocks use only published, active associations, so run the promote script before publishing the NAT-IE mock. Practice sessions that pick a specific NAT-IE unit, topic or SLO return nothing for shared ECAT questions, because those carry ECAT syllabus nodes; leave the filters on "all".

## Tests

- `python3 -m unittest scraper.test_question_dataset_pipeline` covers dataset validation and subtopic coverage of the three skill sections.
- `npm run test:nat-shared-associations` runs the migration twice, checks draft/inactive state, promotion and mock eligibility on a scratch Postgres.

## Known limits and next work

- Mock draws are random per section, not per subtopic. 40 per skill section is enough to publish; aim for about 100 each so repeat mocks stay fresh.
- Physics, Chemistry and Mathematics have only 14-16 eligible questions for a 10-question slot, so consecutive mocks will overlap heavily. Add NAT-only items under references `D1`-`D3` (authoring folders `nat_ie_physics`, `nat_ie_chemistry`, `nat_ie_mathematics`) and add those three subjects to the `nts_nat` dataset list in `scripts/import-all-questions.ts` when you do.
- Do not copy questions from NTS past papers or prep sites. The validator only accepts `source_type: original`.
- Comprehension items carry their own short passage, because the near-duplicate check rejects several stems that share one long passage.
- `tests/sql/run-shared-question-associations-test.sh` (the English test) already fails on its own: its fixture hashes no longer match the migration allowlist and it lacks a `start_mock_attempt` stub. `nat-ie-shared-associations-fixtures.sql` patches both for the NAT test only; the older test is untouched.
