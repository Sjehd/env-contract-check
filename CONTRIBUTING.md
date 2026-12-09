# Contributing

1. Keep the tool dependency-free unless there is a compelling reason otherwise.
2. Never print, log, or include environment values in findings or test failure messages.
3. Add tests for parsing and comparison behavior.
4. Run npm test and npm run check.
5. Document unsupported dotenv syntax clearly rather than silently guessing.

Security-sensitive changes should explain how they avoid exposing secret values.
