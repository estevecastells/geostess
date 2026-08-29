# GeoStess

GeoStess is a free geography game built in the open. Play on desktop or mobile, challenge friends on the same device, or create an online room and play from separate devices.

[Play GeoStess](https://geostess-quiz.esteve.chatgpt.site) · [Report a bug or request a feature](https://github.com/estevecastells/geostess/issues)

## Game modes

| Mode | What you do | Local play | Online rooms |
| --- | --- | :---: | :---: |
| Countries | Find a country on the world map | Yes | Yes |
| Cities | Locate a city as accurately as possible | Yes | Yes |
| Population Guess | Estimate a country's population | Yes | Not yet |
| Population Rank | Guess a country's population ranking | Yes | Not yet |
| Flag Recognition | Identify a country from its flag | Yes | Not yet |

Local games support one to ten players sharing a device. Online rooms support up to ten players, with synchronized questions, turns, scores, and final rankings.

GeoStess also includes:

- a learning mode for practice
- adjustable difficulty and an expert option for city questions
- local game statistics
- responsive controls for phones, tablets, and desktop browsers
- installable PWA support

## Offline play

After the first successful load, every local game mode can run without an internet connection. The app, map, questions, and local statistics are stored on the device by the service worker.

Online multiplayer still requires a connection because rooms and scores are synchronized through the backend.

## Run it locally

### Requirements

- Node.js `20.19+` or `22.12+`. Node.js 22 is recommended.
- npm

### Setup

```sh
git clone https://github.com/estevecastells/geostess.git
cd geostess
npm install
npm run db:migrate:local
npm run dev
```

Open the local URL printed by Vite, normally [http://127.0.0.1:8080](http://127.0.0.1:8080).

The database migration is only needed for online room development. All five local modes work without it.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the app and backend in development mode |
| `npm run build` | Create the production client and Worker build |
| `npm run preview` | Run the production build locally |
| `npm run lint` | Check the code with ESLint |
| `npm run db:generate` | Generate a migration after changing the Drizzle schema |
| `npm run db:migrate:local` | Apply D1 migrations to the local database |

## How it works

The frontend is built with React, TypeScript, Vite, Tailwind CSS, and shadcn/ui. The interactive map uses d3-geo and TopoJSON.

Local games run entirely in the browser. The PWA service worker is generated with `vite-plugin-pwa` and Workbox.

Online rooms use a Cloudflare Worker API with D1 for persistent room state. The database schema lives in `db/schema.ts`, and Drizzle generates the SQL migrations in `drizzle/`.

```text
src/components/   Game screens, map, controls, and shared UI
src/data/         Countries, cities, and population data
src/pages/        Public routes, statistics, and multiplayer
src/lib/          Browser statistics and multiplayer API client
worker/           Multiplayer API
db/               Drizzle schema
drizzle/          D1 migrations
```

## Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a branch for your change.
2. Keep changes focused and explain the reason for them.
3. Test affected flows on both desktop and mobile when the interface changes.
4. Run `npx tsc --noEmit` and `npm run build` before opening a pull request.
5. Include screenshots for visual changes and note any database migration.

Use the [issue tracker](https://github.com/estevecastells/geostess/issues) for bugs, feature proposals, or questions about contributing.

## License

This repository does not have a license file yet. The source is public, but reuse and redistribution terms have not been defined. An explicit open-source license should be added before others reuse the project outside GitHub's standard viewing and forking permissions.

## Credits

GeoStess was created by Jessie and Esteve.
