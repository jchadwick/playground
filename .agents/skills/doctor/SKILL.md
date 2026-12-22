---
name: doctor
description: On explicit request, review a Playground experiment for bugs or reproduce and repair a blocker with focused regression checks.
---

# Doctor

Use the experiment, symptom, and scope in the invocation. Inspect the relevant code and try to reproduce the issue through the launcher or the experiment's direct URL. Use the production preview when the bug involves assets, browser behavior, or deployment paths. Ask for a URL, browser, or reproduction steps only if they are needed to proceed.

## Review an experiment

Exercise the core workflow and the failure paths most likely to block it. For example, check restart or reset in a game, or reload with saved state in an app. Choose paths based on how the experiment works. Report findings in order of impact, with reproduction steps, expected and actual behavior, and the relevant files. Label code-based findings that you could not reproduce. Keep a review read-only unless the user asks for fixes.

## Fix a reported problem

Trace the failure to its cause and fix it at the source. Preserve existing behavior and saved data where relevant. Add a focused regression test when it can reliably catch the defect. Verify the original reproduction and the nearest normal path, then run `bun run check`. Report the fix, the evidence it works, and any environment or hardware you could not check. Keep broader cleanup separate so the user can get back to the experiment quickly.
