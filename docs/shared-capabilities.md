# Shared capabilities

| Need | Use |
| --- | --- |
| Progress or preferences on one device | Validated `localStorage` or IndexedDB scoped to the experiment slug |
| A shared list, board, or small document | [`shared/storage.ts`](../shared/storage.ts) and a room link |
| Installation or offline access to shipped files | The launcher and its offline snapshot |

## Shared JSON rooms

One room holds one JSON document. Anyone with the link can read and edit it without signing in. Put the room key in the URL fragment using the client helpers. Treat room links like edit invitations, and use rooms for disposable prototype data. The request limit is 64 KiB including the JSON envelope. Rooms expire 30 days after creation. File uploads and user accounts are outside this capability.

From an experiment's `src/` directory, import the shared client with the experiment slug and a validator for your data:

```ts
import { createRoomLink, createSharedStorage, readRoomLink } from '../../../shared/storage';

const isList = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every(item => typeof item === 'string');
const storage = createSharedStorage('shopping-list', isList);
const existingRoom = readRoomLink();
const { room, snapshot } = existingRoom
	? { room: existingRoom, snapshot: await storage.read(existingRoom) }
	: await storage.create([]);

const invite = createRoomLink(room);
// Keep the current room when the page is refreshed, and offer this URL to others.
history.replaceState(null, '', invite);

const saved = await storage.save(room, {
	value: [...snapshot.value, 'Oats'],
	revision: snapshot.revision,
});
```

Keep the revision returned by each successful save. If `SharedStorageError.status` is `409`, read the latest snapshot, then reapply the user's intended change or ask them to resolve the conflict. For updates from other devices, use `read` on demand or poll while the app is visible. The installed launcher can open the app offline. If the app needs a readable offline copy or unsaved drafts, store those locally and offer a retry once the connection returns.

## Local development and deployment

The browser client defaults to the local Worker on `http://127.0.0.1:8787` for localhost previews. Run this in a separate terminal alongside the frontend:

```sh
cd backend
bun install --frozen-lockfile
bun run dev
```

The deployed client uses `https://playground-storage.jesschadwick.com`. To try the same room from multiple devices, use a deployed experiment so everyone reaches the same Worker. The Worker is separate from GitHub Pages. A maintainer signed in to Cloudflare can run `bun run deploy` from `backend/`. The browser only needs the public service URL. Keep Cloudflare credentials in the deployment environment.
