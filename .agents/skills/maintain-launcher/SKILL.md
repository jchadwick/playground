---
name: maintain-launcher
description: Maintain Playground's root launcher, Games and Apps inventory, installation, and offline updates. Use when changing catalog structure or the installed and offline experience.
---

# Maintain the launcher

- Keep `src/catalog.ts` as the inventory. Each experiment has a title, description, `game` or `app` kind, and a relative URL with a trailing slash. Keep templates out of the launcher.
- The production build snapshots the launcher and experiment files for offline use. A refresh revalidates against the server and falls back to the snapshot when the network fails. Keep the snapshot scoped to the launcher and switch versions only after the whole download succeeds.
- Keep required offline assets bundled or in the experiment's `public/` folder. Design the core flow to run locally when the idea allows it. Use namespaced, validated browser storage for progress, settings, or documents that should survive a reload. Cache storage is for shipped files.
- Check changes in the production preview. Wait until the launcher says it is available offline, then disable the network and reopen a game and an app. Restore the connection and check that a new production build appears on refresh. Report any mobile installation or hardware checks separately.
