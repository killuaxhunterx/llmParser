# llmParser

Discovers pesquisas eleitorais registered with the TSE, extracts their voting-intention numbers via LLM, and exposes the result to co-politics2. See [issue #1](https://github.com/killuaxhunterx/llmParser/issues/1) for the full spec.

## Requirements

- Node.js >= 20
- pnpm (`corepack enable` will pick up the version pinned in `package.json`)
- Docker (for a local Postgres instance)

## Running locally

1. Copy the environment template and adjust if needed:

   ```sh
   cp .env.example .env
   ```

2. Start a local Postgres:

   ```sh
   docker compose up -d
   ```

3. Install dependencies and run the pending migrations:

   ```sh
   pnpm install
   pnpm migration:run
   ```

4. Start the service in watch mode:

   ```sh
   pnpm start:dev
   ```

   `GET /health` returns `200 {"status":"ok"}` once the service can reach the database.

## Migrations

Migrations live under `src/db/migrations` and are managed by the TypeORM CLI:

```sh
pnpm migration:generate src/db/migrations/<Name>   # generate from entity changes
pnpm migration:run                                  # apply pending migrations
pnpm migration:revert                                # roll back the last migration
```

## Tests

```sh
pnpm test        # run the test suite
pnpm typecheck    # type-check without emitting
```

Tests exercise the app against a fake database (see `test/health.test.ts`) and don't require Postgres to be running.

## Build

```sh
pnpm build   # compiles to dist/
pnpm start   # runs the compiled service (needs DATABASE_URL set)
```
