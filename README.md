# Playground

A browser workbench for small experiments. Each experiment owns its code, assets,
styles, and tests, so a promising idea can move to a standalone repository.

Published at **https://playground.jesschadwick.com**.

## Start

Install Bun **1.3.14**, then run:

```sh
bun install --frozen-lockfile
bun run dev
```

Open the URL printed by the server. Set `PORT` to use a different local port:

```sh
PORT=3002 bun run dev
```

## Add an experiment

Choose a starter for the idea:

| Starter | Use it for |
| --- | --- |
| `templates/phaser` | 2D games with a ready-to-run Phaser scene |
| `templates/react` | Interactive web app prototypes |
| `templates/basic` | Small HTML, CSS, and TypeScript demos |

```sh
cp -R templates/phaser experiments/my-idea
```

Update the title in `experiments/my-idea/index.html`, edit the starter code in
`experiments/my-idea/src/`, and add its title, description, kind (`game` or `app`), and relative link to
`src/catalog.ts`. The page is discovered automatically by the dev server
and production build. No package, server, or workflow changes are needed.

Keep experiment-specific modules and assets in the experiment folder. Use
relative URLs for navigation and assets. Files loaded at runtime belong in that
experiment's `public/` folder; for example, `public/audio/example.ogg` is served
as `./audio/example.ogg` from that experiment page.

## Install and use offline

Open the production launcher online and wait for **Available offline**. Use the
browser's install option, or **Add to Home Screen** from the Safari share menu
on iPhone. Open the installed launcher online once and wait for the same status
there before taking it offline.

The launcher saves a copy of the deployed catalog and its bundled files on the
device. Online refreshes check for the latest files. Offline, it uses the last
complete saved copy. Experiments can keep progress and settings in their own
browser storage, which is separate from those files. Features that need an
external service still need a connection.

Offline support is enabled in production and `bun run preview`. Preview uses
port 3001 by default to keep its offline copy separate from dev on port 3000.

## Shared capabilities

See [shared capabilities](docs/shared-capabilities.md) for the ready-to-use
building blocks, including JSON rooms for shared experiment data without login.

## Validate

```sh
bun run check       # tests, typecheck, lint, production build
bun run preview     # serve dist/ after building
```

For a deeper pass, explicitly invoke `$doctor` in your prompt. For example:

- `$doctor review my-game for bugs`
- `$doctor fix my-game freezing after I restart a level`

## Publishing

GitHub Actions runs checks on pull requests and pushes to `main`. A successful
push to `main` publishes `dist/` to GitHub Pages. The root `CNAME` file sets the
custom hostname to `playground.jesschadwick.com`.

The DNS CNAME is managed in the neighboring `cloudflare-infra` repository and
points to `jchadwick.github.io`. In the GitHub repository settings, set Pages to
use **GitHub Actions**. GitHub manages the Pages TLS certificate after DNS
resolves.

To graduate an experiment, copy its folder and tests into a new repository, bring
along any explicitly imported helpers from `shared/`, and copy the tooling and
dependencies it needs. It does not depend on the launcher at runtime.

### Native mobile theme

Native is the default for new apps and games. Keep `installNativeMenu()` in the entry point. The app menu offers System (default), Light and Dark. System tracks device changes. The choice stays in local storage for this app. Use semantic colors first. Tailwind `dark:` utilities follow the same resolved theme.

Every starter imports Tailwind CSS and [shared/mobile.css](shared/mobile.css) from its local stylesheet. Keep those imports when copying a template. Tailwind scans the starter's own directory, so keep utility class names complete in source.

Use `mobile-screen`, `mobile-title`, `mobile-panel`, `mobile-row` and `mobile-action` for the app shell and controls. Tailwind utilities such as `bg-canvas`, `bg-surface`, `text-ink`, `text-subtle`, `bg-action`, `text-on-action` and `rounded-panel` share the same variables. Phaser canvas artwork is drawn separately.

For an explicit visual direction or reference app, override the `--ui-*` variables and components in the local stylesheet after the imports. Replace the imports entirely when a custom design needs its own base styles.
