# GeoStess

![GeoStess — Free Open-Source Geography Game](docs/social-preview.png)

GeoStess is a free geography game built in the open. Play on desktop or mobile, challenge friends on the same device, or create an online room and play from separate devices.

[Play GeoStess](https://geostess.estevecastells.workers.dev) · [Report a bug or request a feature](https://github.com/estevecastells/geostess/issues)

## Game modes

| Mode | What you do | Local play | Online rooms |
| --- | --- | :---: | :---: |
| Countries | Find a country on the world map (with polygon highlights & feedback) | Yes | Yes |
| Cities | Locate a city as accurately as possible | Yes | Yes |
| Population Guess | Estimate a country's population | Yes | Yes |
| Population Rank | Guess a country's population ranking | Yes | Yes |
| Flag Recognition | Identify countries from their flags (autocomplete, typo tolerance & 4-choice mode) | Yes | Yes |

Local games support one to ten players sharing a device. Online rooms support up to ten players in either **simultaneous ("Everyone at once")** or **turn-based** play, with synchronized questions, optional timers, live multi-player pins, and final rankings.

GeoStess also includes:

- **GeoStess Daily (`/daily`)** — a shared 5-round daily challenge with streaks, emoji share cards, and global daily averages
- **Country Streak** — endless survival mode tracking your personal best streak
- **Continent / region filters** (World, Europe, Americas, Asia, Africa, Oceania) and optional per-turn timers (`15s`, `30s`, `60s`)
- a learning mode for practice, adjustable difficulty, and an expert option for city questions
- dark mode toggle, optional Web Audio sound effects, and local game statistics
- responsive controls for phones, tablets, and desktop browsers with installable PWA offline support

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
| `npm test` | Run the browser-side and multiplayer Worker test suites |
| `npm run test:watch` | Run browser-side tests in watch mode |
| `npm run test:coverage` | Run browser-side tests and enforce coverage thresholds |
| `npm run test:worker` | Run the multiplayer API tests with a local D1 database |
| `npm run test:all` | Run coverage checks followed by Worker tests |
| `npm run db:generate` | Generate a migration after changing the Drizzle schema |
| `npm run db:migrate:local` | Apply D1 migrations to the local database |
| `npm run db:migrate:remote` | Apply D1 migrations to the Cloudflare D1 production database |
| `npm run deploy` | Build and deploy the app and API to Cloudflare Workers |

## Testing

GeoStess uses Vitest for browser-side logic and component tests, plus Cloudflare's Vitest integration for the multiplayer Worker.

Coverage reports are written to `coverage/` in text, HTML, and LCOV formats. The suite enforces minimum coverage thresholds for the main game logic and components.

Worker tests run locally in Miniflare with an isolated D1 database. Migrations from `drizzle/` are applied automatically, so the tests never use the deployed database or the normal local development database.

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
3. Add or update tests when behavior changes.
4. Test affected flows on both desktop and mobile when the interface changes.
5. Run `npx tsc --noEmit`, `npm run test:all`, and `npm run build` before opening a pull request.
6. Include screenshots for visual changes and note any database migration.

Use the [issue tracker](https://github.com/estevecastells/geostess/issues) for bugs, feature proposals, or questions about contributing.

## License

MIT. See [LICENSE](LICENSE). Forks, fixes, and contributions are welcome.

## Credits

GeoStess was created by Jessie and Esteve.

World boundaries come from [Natural Earth](https://www.naturalearthdata.com/) through the [world-atlas](https://github.com/topojson/world-atlas) TopoJSON package.
