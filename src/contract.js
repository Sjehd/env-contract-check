const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function finding(severity, code, key, message, line) {
  return { severity, code, key, message, ...(line ? { line } : {}) };
}

function inspectValue(raw) {
  const value = raw.trim();
  if (value === "") return { empty: true, valid: true };

  const first = value[0];
  if (first === '"' || first === "'") {
    const closing = value.indexOf(first, 1);
    if (closing === -1) return { empty: false, valid: false };
    const tail = value.slice(closing + 1).trim();
    if (tail && !tail.startsWith("#")) return { empty: false, valid: false };
    return { empty: value.slice(1, closing) === "", valid: true };
  }

  const unquoted = value.replace(/\s+#.*$/, "").trim();
  return { empty: unquoted === "", valid: true };
}

export function parseEnv(text) {
  if (typeof text !== "string") throw new TypeError("Environment file content must be a string.");

  const normalized = text.replace(/^\uFEFF/, "");
  const entries = new Map();
  const duplicates = [];
  const invalidLines = [];

  for (const [index, original] of normalized.split(/\r?\n/).entries()) {
    const line = original.trim();
    if (!line || line.startsWith("#")) continue;

    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match || !KEY_PATTERN.test(match[1])) {
      invalidLines.push(index + 1);
      continue;
    }

    const key = match[1];
    const parsed = inspectValue(match[2]);
    if (!parsed.valid) {
      invalidLines.push(index + 1);
      continue;
    }

    if (entries.has(key)) duplicates.push({ key, line: index + 1 });
    entries.set(key, { empty: parsed.empty, line: index + 1 });
  }

  return { entries, duplicates, invalidLines };
}

export function compareEnv(exampleText, actualText, options = {}) {
  const example = parseEnv(exampleText);
  const actual = parseEnv(actualText);
  const findings = [];

  for (const key of example.entries.keys()) {
    if (!actual.entries.has(key)) {
      findings.push(finding("error", "ENV_KEY_MISSING", key, "This variable is documented in the example but missing from the actual environment file."));
    } else if (actual.entries.get(key).empty) {
      findings.push(finding("warning", "ENV_VALUE_EMPTY", key, "This variable exists but its value is empty."));
    }
  }

  for (const key of actual.entries.keys()) {
    if (!example.entries.has(key)) {
      findings.push(finding(options.strict ? "warning" : "info", "ENV_KEY_UNDOCUMENTED", key, "This variable exists in the actual environment file but is not documented in the example."));
    }
  }

  for (const item of example.duplicates) findings.push(finding("warning", "EXAMPLE_KEY_DUPLICATE", item.key, "This key appears more than once in the example file (later value wins).", item.line));
  for (const item of actual.duplicates) findings.push(finding("warning", "ENV_KEY_DUPLICATE", item.key, "This key appears more than once in the actual file (later value wins).", item.line));
  for (const line of example.invalidLines) findings.push(finding("warning", "EXAMPLE_LINE_UNRECOGNIZED", null, "The example file contains an unrecognized or malformed assignment on line " + line + ".", line));
  for (const line of actual.invalidLines) findings.push(finding("warning", "ENV_LINE_UNRECOGNIZED", null, "The actual file contains an unrecognized or malformed assignment on line " + line + ".", line));

  return {
    findings,
    summary: {
      errors: findings.filter((item) => item.severity === "error").length,
      warnings: findings.filter((item) => item.severity === "warning").length,
      info: findings.filter((item) => item.severity === "info").length,
      expectedKeys: example.entries.size,
      actualKeys: actual.entries.size,
    },
  };
}

export function formatReport(report) {
  const lines = ["Environment Variable Contract Check", ""];
  if (report.findings.length === 0) {
    lines.push("The environment file matches the documented variable names.");
  } else {
    for (const item of report.findings) {
      const key = item.key ? " " + item.key : "";
      const line = item.line ? " (line " + item.line + ")" : "";
      lines.push("[" + item.severity.toUpperCase() + "] " + item.code + key + line + ": " + item.message);
    }
  }
  lines.push(
    "",
    "Summary: " + report.summary.expectedKeys + " documented key(s), " + report.summary.actualKeys + " actual key(s), " +
      report.summary.errors + " error(s), " + report.summary.warnings + " warning(s), " + report.summary.info + " info item(s).",
    "Secret values are never included in the report.",
  );
  return lines.join("\n");
}
