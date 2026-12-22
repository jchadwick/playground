---
name: build-experiment
description: Turn a one-prompt idea into a new Playground experiment, or iterate on an existing game or web app. Use for browser prototypes and playable demos.
---

# Build an experiment

1. Check the launcher and experiment folders to decide whether the prompt describes a new idea or an iteration. For a new idea, choose a short slug and copy a starter into `experiments/<slug>/`. Pick the starter from the idea without asking the user to choose a stack.
   - `templates/phaser/` for 2D games. Start with one scene and a complete playable loop. Keep the game in Phaser.
   - `templates/react/` for web app prototypes with interactive UI or state. Start with one component and split it when that makes the code easier to change.
   - `templates/basic/` for small browser demos that need only HTML, CSS, and TypeScript.
2. Update the title in the experiment's `index.html` and add its title, description, `game` or `app` kind, and trailing-slash relative link to `src/catalog.ts`. Bun discovers experiment pages automatically. Adding a page requires no changes to scripts, routes, or CI.
3. Polish the first usable slice. Give it a clear layout and readable controls, and make the main interaction respond visibly. For games, make the goal and controls apparent and give the player a way to retry when the loop calls for it.
4. Keep experiment code, styles, assets, and tests in its folder. Check [shared capabilities](../../../docs/shared-capabilities.md) before adding infrastructure. Use the shared JSON client for anonymous collaboration when it fits. Import reusable helpers explicitly from `shared/`. Keep the root package for tools and dependencies reused across experiments.
5. Use relative URLs and package runtime-loaded files under the experiment's `public/` so the installed launcher can open it offline. Keep the core flow local when possible. Save progress or settings when they should survive a reload. Namespace browser storage by slug and validate what you read. Clean up listeners, timers, observers, audio, and rendering resources when disposed or when the page is left. Use tabs and prefer function expressions. Avoid `any`, non-null assertions, and unchecked casts.
