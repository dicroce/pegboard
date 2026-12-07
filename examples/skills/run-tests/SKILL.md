---
name: run-tests
description: "Find and run this project's test suite, then report what failed and why. Use when asked to run the tests, check that nothing is broken, or verify a change."
---

# Run the tests

1. Find out how this project runs its tests. Look, in this order, at: the README or contributing guide; the scripts in `package.json`; a `Makefile`; `pyproject.toml` or `pytest.ini`; `Cargo.toml`; `go.mod`; a CMake build with CTest. Use what the project documents over a guess.
2. Run the suite. If it will take more than a couple of minutes, run it in the background with its output in a log file.
3. Report the totals: passed, failed, skipped.
4. For each failure, give the test's name, the assertion or error, and the file and line. Say whether it looks like a real defect, a flaky test or a problem with the environment.

Do not change any code or any test. If you cannot find how the tests are run, say what you looked at and ask.
