---
name: validate-experiment
description: Check a changed Playground experiment or starter and get a playable milestone ready for feedback. Use after changes to browser behavior, layout, or shared tooling.
---

# Validate an experiment

- Run `bun run check` before handing back code. It runs the existing tests, type check, lint, and production build. Add a fast regression test when it gives more confidence than a quick smoke check.
- For visible changes, serve the production build with `bun run preview`. Open the experiment through the launcher and try the main interaction. Look at the layout at a relevant screen size and check for runtime errors. When validating a starter, check a temporary copy as an experiment and remove it afterward.
- If a browser is unavailable, check the built entry and its assets and report the interaction as unverified. Report simulated input separately from actual hardware checks. Stop any preview process you started and close tabs you opened.
- Commit a small, coherent change after checking it. Push playable milestones so the user can try them. A successful push to `main` publishes through GitHub Actions. Share the experiment URL and say what you checked. Distinguish a pushed change from a confirmed deployment.
