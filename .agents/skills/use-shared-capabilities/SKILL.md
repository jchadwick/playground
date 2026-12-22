---
name: use-shared-capabilities
description: Use Playground’s existing shared capabilities when an experiment needs persistence, shared data, or offline delivery.
---

# Use shared capabilities

Read [the capability inventory](../../../docs/shared-capabilities.md) to pick what the experiment needs.

- Keep personal progress and preferences in validated browser storage scoped to the experiment slug.
- Use the shared JSON room client for a list, board, or other small document shared across devices. Give the user a room link and keep edits visible if the connection drops or a save conflicts. Start with a refresh action or modest polling when people need to see each other's updates.
- The launcher already handles installation and caching shipped files for offline use. Keep required assets in the experiment and handle unavailable shared data in the app.
- Use these defaults before provisioning another service. If the experiment needs files, durable identity, or data outside the limits of a JSON room, choose a different capability for that requirement.
