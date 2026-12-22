---
name: validate-experiment
description: Give Playground code changes a quick smoke check and get playable milestones ready for feedback.
---

# Validate an experiment

- Run `bun run check` before handing back code. It runs the existing tests, type check, lint, and production build. Keep new test coverage for meaningful regressions.
- For visible changes, use `bun run preview` for a quick check of the changed interaction and layout. Open it through the launcher and look for runtime errors. For a starter, use a temporary copy as an experiment and remove it afterward. Once the normal path works, hand back the change for feedback.
- If a browser is unavailable, check the built entry and its assets and report the interaction as unverified. Report simulated input separately from actual hardware checks. Stop any preview process you started and close tabs you opened.
- Commit a small, coherent change after checking it. Push playable milestones so the user can try them. A successful push to `main` publishes through GitHub Actions. Share the experiment URL and say what you checked. Distinguish a pushed change from a confirmed deployment.
