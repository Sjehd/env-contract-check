# Environment Variable Contract Check

A zero-dependency Node.js CLI that compares the variable names in .env.example and .env. It helps catch missing configuration during setup, deployment, and code review.

**Secret values are never printed or included in the report.** The tool only reports variable names, line numbers for malformed lines, and whether a value is empty.

## Requirements

- Node.js 20 or newer
- No runtime dependencies

## Usage

    node src/cli.js
    node src/cli.js --example=config/.env.example --env=.env.production
    node src/cli.js --json
    node src/cli.js --strict

Install globally after publishing:

    npm install --global env-contract-check
    env-contract-check

## Findings

- ENV_KEY_MISSING: a documented key is absent from the actual environment file.
- ENV_VALUE_EMPTY: a documented key exists but has an empty value.
- ENV_KEY_UNDOCUMENTED: the actual file contains a key not listed in the example.
- Duplicate keys: the same key appears more than once.
- Unrecognized lines: a line does not match a basic KEY=value assignment or has malformed quotes.

Extra keys are informational by default. With --strict, they become warnings. Missing keys and warnings produce a non-zero exit code.

## Supported syntax and limitations

The parser supports KEY=value, export KEY=value, blank lines, comments, and simple single- or double-quoted values with trailing comments. It does not execute shell expressions, expand variables, parse multiline quoted values, or implement every dotenv dialect. Review unusual syntax manually.

The program reads the files you explicitly point it to. It does not contact services, load values into a shell, or modify either file.

## Development

    npm test
    npm run check

Tests use Node's built-in test runner and require no network access.

## License

MIT. See LICENSE.
