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
PORT=3001 bun run dev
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
`experiments/my-idea/src/`, and add its title, description, and relative link to
`src/catalog.ts`. The page is discovered automatically by the dev server
and production build. No package, server, or workflow changes are needed.

Keep experiment-specific modules and assets in the experiment folder. Use
relative URLs for navigation and assets. Files loaded at runtime belong in that
experiment's `public/` folder; for example, `public/audio/example.ogg` is served
as `./audio/example.ogg` from that experiment page.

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
