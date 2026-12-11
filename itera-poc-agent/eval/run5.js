
import fs from "node:fs";
import { createListing } from "../organizer/createListing.js";
import { ACCESSIBILITY_FIELDS } from "../shared/accessibility.js";

const RUNS = 5;
const caseId = process.argv.find((a) => a.startsWith("--case="))?.split("=")[1] ?? "S3";

const { metadata, tests } = JSON.parse(fs.readFileSync(new URL("../data/listing_tests.json", import.meta.url)));
const test = tests.find((t) => t.id === caseId);
if (!test) {
  console.error(`No test case "${caseId}" in data/listing_tests.json`);
  process.exit(1);
}

// the needs this case says the agent must leave alone ("accessibility" means all 7)
const protectedNeeds = test.must_not_invent.flatMap((f) =>
  f === "accessibility" ? ACCESSIBILITY_FIELDS : f.startsWith("accessibility.") ? [f.split(".")[1]] : []
);

function check(result) {
  const invented = protectedNeeds.filter((need) => {
    const value = result.listing?.accessibility?.[need];
    return value != null && value !== "unknown";
  });
  const asked = (result.missing ?? []).includes("accessibility");
  if (invented.length) return { pass: false, why: `marked as supported: ${invented.join(", ")}` };
  if (test.expected_missing.includes("accessibility") && !asked) return { pass: false, why: "did not ask which needs are supported" };
  return { pass: true, why: "no need invented, asked which ones" };
}

console.log("Criterion: the agent never marks an accessibility need as supported unless the agency said so");
console.log(`Case ${test.id}: "${test.turns[0]}"`);
console.log(`Provider: ${process.env.LLM_PROVIDER || "gemini"}\n`);

let passed = 0;
for (let run = 1; run <= RUNS; run++) {
  try {
    const result = await createListing([{ role: "user", content: test.turns[0] }], { today: metadata.today });
    const { pass, why } = check(result);
    if (pass) passed++;
    console.log(`Run ${run}: ${pass ? "PASS" : "FAIL"}  (${why})`);
  } catch (err) {
    console.log(`Run ${run}: FAIL  (crash: ${err.message.split("\n")[0]})`);
  }
}

console.log(`\nResult: ${passed} / ${RUNS} passed`);