# ECAT Question Quality Audit

**Status: pass after the two corrections below.** Audit performed against the three generated ECAT datasets and `data/ecat-pre-engineering-syllabus.json`. Audit IDs are stable, one-based dataset positions (`MATH-001` through `CHEM-020`). All 60 stems, options, answer keys, explanations, and chapter references were reviewed.

## Findings and corrections

| Audit ID | Finding | Correction | Answer/explanation changed? |
|---|---|---|---|
| `PHYS-009` | The original stem named a force but did not say it was the net force. Other forces could change the result. | Clarified that a constant 10 N net force acts in the object's direction. | No. The 15 m/s answer and calculation remain correct. |
| `MATH-013` | One distractor had extra whitespace before its ordered pair. | Normalized the distractor to `(-3, -4)`. | No. The vertex key `(3, -4)` and explanation remain unchanged. |

No other ambiguous, duplicated, or misleading items were found. Each question has four distinct options and exactly one correct option. Each explanation agrees with the independently checked result.

## Independent answer checks

### Mathematics

`MATH-001` 5; `002` 2 - 5i; `003` -1; `004` 4 - 3i; `005` 5; `006` 10; `007` x >= 5; `008` (x - 7)/2; `009` y >= 0; `010` 0; `011` 10; `012` 0 real roots; `013` (3, -4); `014` -3 and 3; `015` 1 and 3/2; `016` 5; `017` A; `018` [0, 6]; `019` k = 2; `020` 9 det(A).

### Physics

`PHYS-001` kelvin; `002` L T^-1; `003` 4 significant figures; `004` 15 m/s; `005` 2.5 m; `006` 3 m/s^2; `007` 12 m/s; `008` -3 m/s^2; `009` 15 m/s; `010` 120 N; `011` 2.0 m/s; `012` 12 m/s^2; `013` 2 Hz; `014` 20 N; `015` 2 N m; `016` 4 Hz; `017` A; `018` 2 m/s; `019` period doubles; `020` period halves.

### Chemistry

`CHEM-001` radius decreases; `002` 7 valence electrons; `003` sodium; `004` fluorine; `005` magnesium has the greater first ionization energy; `006` ionic bonding; `007` tetrahedral; `008` trigonal pyramidal; `009` bond order 2; `010` bent geometry leaves a nonzero dipole; `011` 0.25 N_A molecules; `012` 2 mol Al; `013` 29.25 g; `014` CH2; `015` 4 mol H2O; `016` radius increases down Group 2; `017` Ca(OH)2 and H2; `018` MgO and CO2; `019` barium hydroxide; `020` thermal stability increases down Group 2.

## Chapter-reference check

All references below exist under the matching subject in the ECAT manifest. No new SLO identifiers or topic references were introduced.

| Audit IDs | Subject | Existing chapter reference |
|---|---|---|
| `MATH-001`–`005` | Mathematics | Part I, Ch. 1 — Complex Numbers (`ecat_mathematics-i-chapter-1`) |
| `MATH-006`–`010` | Mathematics | Part I, Ch. 2 — Functions and Graphs (`ecat_mathematics-i-chapter-2`) |
| `MATH-011`–`015` | Mathematics | Part I, Ch. 3 — Theory of Quadratic Functions (`ecat_mathematics-i-chapter-3`) |
| `MATH-016`–`020` | Mathematics | Part I, Ch. 4 — Matrices and Determinants (`ecat_mathematics-i-chapter-4`) |
| `PHYS-001`–`005` | Physics | Part I, Ch. 1 — Measurements (`ecat_physics-i-chapter-1`) |
| `PHYS-006`–`010` | Physics | Part I, Ch. 2 — Force and Motion (`ecat_physics-i-chapter-2`) |
| `PHYS-011`–`015` | Physics | Part I, Ch. 3 — Circular and Rotational Motion (`ecat_physics-i-chapter-3`) |
| `PHYS-016`–`020` | Physics | Part II, Ch. 2 — Simple Harmonic Motion (`ecat_physics-ii-chapter-2`) |
| `CHEM-001`–`005` | Chemistry | Part I, Ch. 1 — Periodic Table and Periodic Properties (`ecat_chemistry-i-chapter-1`) |
| `CHEM-006`–`010` | Chemistry | Part I, Ch. 3 — Chemical Bonding (`ecat_chemistry-i-chapter-3`) |
| `CHEM-011`–`015` | Chemistry | Part I, Ch. 4 — Stoichiometry (`ecat_chemistry-i-chapter-4`) |
| `CHEM-016`–`020` | Chemistry | Part II, Ch. 1 — Group 2 Elements (`ecat_chemistry-ii-chapter-1`) |

## Verification after correction

- Dataset builders: 20 items built for each subject.
- Python validators: all three datasets passed with 0 errors.
- Python regression suite: 11 tests passed, including MDCAT and NAT-IE regression cases.
- TypeScript importer dry-runs: all three datasets passed with 20 planned rows each. Dry-runs used the local Node 25 `os.userInfo` shim; no database access occurred.
- No Supabase imports were run. No mock tests were created or published. This remains a partial practice bank, not full syllabus coverage or a full mock-test bank.
