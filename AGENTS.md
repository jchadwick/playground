# Browser experiments

- This repository is a browser-only workbench for small, independent experiments.
- Keep each experiment in `experiments/<slug>/`. Each folder owns its page, code,
  styles, assets, and tests so it can be moved to another repository later.
- Add launcher metadata in `src/catalog.ts`. Build tooling discovers experiment
  pages automatically; adding one must not require changes to package scripts,
  build entry lists, server routes, or CI.
- Keep reusable helpers in `shared/` and import them explicitly. Avoid making an
  experiment depend on a shared application runtime.
- Put runtime-loaded files in that experiment's `public/` folder and use relative
  URLs so pages work at the custom domain and in local preview.
- Use strict TypeScript. Avoid `any`, non-null assertions, and unchecked casts.
  Prefer function expressions and tabs. Preserve unrelated edits.
- Namespace browser storage by experiment slug and validate stored data.
- Clean up event listeners, timers, observers, audio, and rendering resources when
  an experiment is disposed or its page is left.
- Keep the root package for tooling shared across experiments. Add a dependency
  only when it is useful to more than one experiment.
- Use `bun run check` before delivery. For visible changes, also inspect the
  production preview; report simulated inputs separately from hardware checks.
- Release task-created processes and browser tabs; preserve user-owned tabs.
