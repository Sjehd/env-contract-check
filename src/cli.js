#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { compareEnv, formatReport } from "./contract.js";

function usage() {
  console.log("Environment Variable Contract Check\n\nUsage:\n  env-contract-check [--example=.env.example] [--env=.env] [--json] [--strict]\n\nOptions:\n  --example=<path>  Example file (default: .env.example).\n  --env=<path>      Actual file (default: .env).\n  --json            Print machine-readable JSON.\n  --strict          Treat undocumented variables as warnings.\n  --help            Show this help message.\n\nOnly variable names and whether values are empty are inspected. Values are never printed.\n");
}

function option(args, name, fallback) {
  const prefix = "--" + name + "=";
  const value = args.find((arg) => arg.startsWith(prefix));
  return value ? value.slice(prefix.length) : fallback;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) return usage();

  const examplePath = path.resolve(option(args, "example", ".env.example"));
  const envPath = path.resolve(option(args, "env", ".env"));
  const json = args.includes("--json");

  try {
    const exampleText = fs.readFileSync(examplePath, "utf8");
    const envText = fs.readFileSync(envPath, "utf8");
    const report = compareEnv(exampleText, envText, { strict: args.includes("--strict") });
    console.log(json ? JSON.stringify(report, null, 2) : formatReport(report));
    if (report.summary.errors > 0 || report.summary.warnings > 0) process.exitCode = 1;
  } catch (error) {
    console.error("Check failed: " + error.message);
    process.exitCode = 2;
  }
}

main();
