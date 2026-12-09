import test from "node:test";
import assert from "node:assert/strict";
import { compareEnv, formatReport, parseEnv } from "../src/contract.js";

test("parses assignments, export prefixes, comments, BOM, and quoted values", () => {
  const parsed = parseEnv("\uFEFF# comment\nPORT=3000\nexport API_KEY='secret-value'\nEMPTY=\"\"\n");
  assert.deepEqual([...parsed.entries.keys()], ["PORT", "API_KEY", "EMPTY"]);
  assert.equal(parsed.entries.get("EMPTY").empty, true);
  assert.equal(parsed.entries.get("API_KEY").empty, false);
  assert.deepEqual(parsed.invalidLines, []);
});

test("reports documented keys missing from actual environment", () => {
  const report = compareEnv("PORT=3000\nAPI_KEY=replace-me\n", "PORT=8080\n");
  assert.equal(report.summary.errors, 1);
  assert.equal(report.findings[0].code, "ENV_KEY_MISSING");
  assert.equal(report.findings[0].key, "API_KEY");
});

test("reports empty actual values without revealing their content", () => {
  const report = compareEnv("TOKEN=example\n", "TOKEN=\"\"\n");
  assert.equal(report.findings[0].code, "ENV_VALUE_EMPTY");
  assert.ok(!JSON.stringify(report).includes("example"));
});

test("reports undocumented actual keys as informational by default", () => {
  const report = compareEnv("PORT=3000\n", "PORT=4000\nLOCAL_ONLY=true\n");
  assert.ok(report.findings.some((item) => item.code === "ENV_KEY_UNDOCUMENTED" && item.severity === "info"));
});

test("strict mode makes undocumented keys warnings", () => {
  const report = compareEnv("PORT=3000\n", "PORT=4000\nLOCAL_ONLY=true\n", { strict: true });
  assert.ok(report.findings.some((item) => item.code === "ENV_KEY_UNDOCUMENTED" && item.severity === "warning"));
});

test("detects duplicate keys in both files", () => {
  const report = compareEnv("A=1\nA=2\n", "B=1\nB=2\n");
  assert.ok(report.findings.some((item) => item.code === "EXAMPLE_KEY_DUPLICATE"));
  assert.ok(report.findings.some((item) => item.code === "ENV_KEY_DUPLICATE"));
});

test("flags malformed quoted values without revealing values", () => {
  const report = compareEnv("TOKEN=valid\n", "TOKEN=\"secret-without-end\n");
  assert.ok(report.findings.some((item) => item.code === "ENV_LINE_UNRECOGNIZED"));
  assert.ok(!JSON.stringify(report).includes("secret"));
});

test("flags unrecognized lines without echoing values", () => {
  const report = compareEnv("GOOD=value\nbad line with secret\n", "GOOD=ok\n");
  assert.ok(report.findings.some((item) => item.code === "EXAMPLE_LINE_UNRECOGNIZED"));
  assert.ok(!JSON.stringify(report).includes("secret"));
});

test("handles empty files", () => {
  const report = compareEnv("", "");
  assert.deepEqual(report.summary, { errors: 0, warnings: 0, info: 0, expectedKeys: 0, actualKeys: 0 });
  assert.match(formatReport(report), /matches the documented variable names/);
});

test("rejects non-string input", () => {
  assert.throws(() => parseEnv(null), /must be a string/);
});
