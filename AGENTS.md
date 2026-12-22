# Playground

- Ship small browser experiments for fast feedback. Make the core experience work and look good. Keep the code simple enough to change in the next round.
- Keep each experiment portable in `experiments/<slug>/`. Use strict TypeScript and preserve unrelated edits.
- Verify each change before handing it back. Keep checks focused on what changed and add tests when they catch a meaningful regression.
- Make small commits and push playable milestones promptly so the user can try them from a headless workflow.
