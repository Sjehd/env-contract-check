const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function finding(severity, code, key, message) {
  return { severity, code, key, message };
}

function parseValue(raw) {
  const value = raw.trim();
  if (value.startsWith('"') || value.startsWith("'")) {
    const quote = value[0];
    const end = value.indexOf(quote, 1);
    return end === -1 ? value.slice(1) : value.slice(1, end);
  }
  return value.replace(/\s+#.*$/, "").trim();
}

export function parseEnv(text) {
  if (typeof text !== "string") throw new TypeError("Environment file content must be a string.");

  const entries = new Map();
  const duplicates = [];
  const invalidLines = [];

  for (const [index, original] of text.split(/\r?\n/).entries()) {
    const line = original.trim();
    if (!line || line.startsWith("#")) continue;

    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) {
      invalidLines.push(index + 1);
      continue;
    }

    const key = match[1];
    if (entries.has(key)) duplicates.push({ key, line: index + 1 });
    entries.set(key, { empty: parseValue(match[2]) === "", line: index + 1 });
  }

  return { entries, duplicates, invalidLines };
}

export function compareEnv(exampleText, actualText) {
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
      findings.push(finding("info", "ENV_KEY_UNDOCUMENTED", key, "This variable exists in the actual environment file but is not documented in the example."));
    }
  }

  for (const item of example.duplicates) {
    findings.push(finding("warning", "EXAMPLE_KEY_DUPLICATE", item.key, "This key appears more than once in the example file (later value wins)."));
  }
  for (const item of actual.duplicates) {
    findings.push(finding("warning", "ENV_KEY_DUPLICATE", item.key, "This key appears more than once in the actual file (later value wins)."));
  }
  for (const line of example.invalidLines) {
    findings.push(finding("warning", "EXAMPLE_LINE_UNRECOGNIZED", null, "The example file contains an unrecognized assignment on line " + line + "."));
  }
  for (const line of actual.invalidLines) {
    findings.push(finding("warning", "ENV_LINE_UNRECOGNIZED", null, "The actual file contains an unrecognized assignment on line " + line + "."));
  }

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
      lines.push("[" + item.severity.toUpperCase() + "] " + item.code + key + ": " + item.message);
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
