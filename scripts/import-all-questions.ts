/** Run the existing validator/importer over one selected examination track. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const TRACKS = {
  mdcat: {
    syllabus: "data/mdcat-syllabus.json",
    datasets: [
      "scraper/output/biology/authored-questions.json",
      "scraper/output/chemistry/authored-questions.json",
      "scraper/output/physics/authored-questions.json",
      "scraper/output/english/authored-questions.json",
      "scraper/output/logical-reasoning/authored-questions.json",
    ],
  },
  ecat: {
    syllabus: "data/ecat-pre-engineering-syllabus.json",
    datasets: ["ecat_mathematics", "ecat_physics", "ecat_chemistry", "ecat_english"].map((subject) => `scraper/output/${subject}/authored-questions.json`),
  },
  nts_nat: {
    syllabus: "data/nts-nat-ie-syllabus.json",
    // NAT-IE Physics, Chemistry and Mathematics are served from reviewed ECAT questions linked by
    // migration 20261129000100 (see docs/nat-ie-workflow.md), so only the skill sections are imported here.
    datasets: ["nat_ie_english", "nat_ie_analytical", "nat_ie_quantitative"].map((subject) => `scraper/output/${subject}/authored-questions.json`),
  },
} as const;

const argv = process.argv.slice(2);
function flagValue(name: string): string | undefined {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

const dryRun = argv.includes("--dry-run");
const trackKey = flagValue("--track") ?? "mdcat";
if (!Object.hasOwn(TRACKS, trackKey)) {
  console.error(`ERROR: unknown track "${trackKey}". Choose mdcat, ecat, or nts_nat.`);
  process.exit(1);
}
const track = TRACKS[trackKey as keyof typeof TRACKS];
const syllabus = path.resolve(flagValue("--syllabus") ?? track.syllabus);
const datasetOverride = flagValue("--dataset");
const datasets = datasetOverride ? [path.resolve(datasetOverride)] : [...track.datasets];
let syllabusMetadata: { exam_key?: string; coverage_status?: string };
try {
  syllabusMetadata = JSON.parse(fs.readFileSync(syllabus, "utf-8"))?.metadata ?? {};
} catch (error) {
  console.error(`ERROR: cannot read syllabus metadata from ${syllabus}: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
if (syllabusMetadata.exam_key && syllabusMetadata.exam_key !== trackKey) {
  console.error(`ERROR: syllabus examination "${syllabusMetadata.exam_key}" does not match selected track "${trackKey}".`);
  process.exit(1);
}
const missing = [syllabus, ...datasets.map((dataset) => path.resolve(dataset))]
  .filter((file) => !fs.existsSync(file));
if (missing.length) {
  console.error(`ERROR: required syllabus/dataset file(s) are missing:\n  ${missing.join("\n  ")}`);
  process.exit(1);
}

for (const dataset of datasets) {
  console.log(`\n===== ${dataset}${dryRun ? " (dry run)" : ""} =====`);
  // Run the importer directly under Node's TS loader. This avoids a second
  // tsx CLI process and carries inherited Node hooks into dry-run subprocesses.
  const inheritedArgs: string[] = [];
  for (let index = 0; index < process.execArgv.length; index++) {
    const arg = process.execArgv[index];
    if (arg === "--import" && process.execArgv[index + 1] === "tsx") {
      index++;
      continue;
    }
    if (arg === "--import=tsx") continue;
    inheritedArgs.push(arg);
  }
  const args = [...inheritedArgs, "--import", "tsx", "scripts/import-questions.ts", "--dataset", dataset, "--syllabus", syllabus];
  if (dryRun) args.push("--dry-run");
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (result.error || result.status !== 0) {
    console.error(`\nStopped: import failed for ${dataset} (exit ${result.status ?? "n/a"}).`);
    process.exit(result.status || 1);
  }
}
console.log(`\n${trackKey} datasets completed${dryRun ? " (dry run, no database write)" : ""}.`);
