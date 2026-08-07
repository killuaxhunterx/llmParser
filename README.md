# llmParser

Discovers pesquisas eleitorais registered with the TSE, extracts their voting-intention numbers from result PDFs via LLM, matches each candidato against know-hyper-cube's official registry, and exposes the result to co-politics2 over an HTTP API.

Domain vocabulary (Pesquisa, Cargo, Quesito, Candidato, CandidatoMatch) is defined in [CONTEXT.md](CONTEXT.md) — read that first if a term below is unfamiliar. Architectural decisions live under [docs/adr/](docs/adr/).

## How it works

A scheduler (`src/scheduler.ts`) drives two recurring jobs, both started from `src/main.ts`:

1. **Daily pipeline** (`runDailyPipeline`, every 24h) — for the current election cycle:
   - Discovers newly TSE-registered pesquisas and registers them (`pending_result`).
   - Polls each result-source adapter (see below) for published results and matches them to a registered pesquisa (`pending_extraction`).
   - Extracts every pesquisa due for extraction: downloads its result PDF, filters it down to the relevant pages, runs it through an LLM (`OpenAiLlmExtractor`) to pull out quesitos, and matches each extracted candidato name against know-hyper-cube's registry (`extracted`, or `failed` with a reason if any step errors).
   - Also retries previously `failed` pesquisas, and gives a limited slice of the historical backfill backlog a turn once the current cycle's own work is done (see `DEFAULT_BACKFILL_BATCH_SIZE`).
2. **Historical backfill discovery** (`runHistoricalBackfillDiscovery`, weekly) — registers pesquisas from older election cycles, which change far less often than the current one.

Every step is isolated (`isolatedStep`): a failure in one part of a run (TSE unreachable, one adapter down, one pesquisa's extraction erroring) never aborts the rest of that run.

**Result-source adapters** (`src/resultSources/`) — each institute's own site/API for published poll results, normalized to a common shape: `atlasintel`, `poder360`, `parana_pesquisas`, `ipsos_ipec`.

**Pesquisa status lifecycle**: `pending_result` → `pending_extraction` → `extracted` (or `failed`, retryable via `POST /pesquisas/:protocolo/retry`).

**Quesito review**: extractions below the confidence threshold are flagged `needs_review` rather than auto-published; candidatos that couldn't be confidently matched are surfaced separately for manual resolution (see API below).

## Requirements

- Node.js >= 20
- pnpm (`corepack enable` will pick up the version pinned in `package.json`)
- Docker (for a local Postgres instance)
- Read access to a know-hyper-cube database (for candidato matching against `cubo_fato_candidato`) — not provided by this repo's `docker-compose.yml`; point `CUBO_DATABASE_URL` at an existing instance
- An `OPENAI_API_KEY` if you want the daily pipeline's LLM extraction step to actually run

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

   `GET /health` returns `200 {"status":"ok"}` once the service can reach the database. This is the only unauthenticated route — every other route requires the shared API key (see below).

### Environment variables

| Variable             | Purpose                                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `PORT`                | HTTP port (default `3000`).                                                                                |
| `DATABASE_URL`        | This service's own Postgres (matches `docker-compose.yml`).                                                |
| `CUBO_DATABASE_URL`   | Read-only connection to know-hyper-cube, for candidato matching (`src/candidatos/pgCandidatoMatcher.ts`).   |
| `API_KEY`             | Shared secret co-politics2 (and any other caller) authenticates with — `Authorization: Bearer <API_KEY>`. Required; the service refuses to start without it. |
| `OPENAI_API_KEY`      | Used implicitly by the OpenAI SDK for the daily pipeline's PDF extraction (`OpenAiLlmExtractor`).            |

## API

All routes below (except `/health`) require `Authorization: Bearer <API_KEY>`.

| Method & path                          | Purpose                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| `GET /health`                           | Unauthenticated liveness/readiness check.                                                  |
| `GET /pesquisas`                        | List pesquisas with their quesitos. Filters: `cargo`, `uf`, `from`/`to` (`YYYY-MM-DD`), `candidato_id`. |
| `GET /pesquisas/:protocolo`             | A single pesquisa by protocolo, with its quesitos.                                         |
| `GET /pesquisas/failed`                 | Pesquisas whose last extraction attempt failed, with the failure reason.                   |
| `POST /pesquisas/:protocolo/retry`      | Resets a failed pesquisa to `pending_extraction` so the next scheduled run retries it sooner. |
| `GET /candidatos/:candidatoId/pesquisas`| A single candidato's own trajectory across pesquisas (quesitos filtered to that candidato). |
| `GET /quesitos/needs-review`            | Quesitos whose extraction confidence fell below the auto-publish threshold.                |
| `PATCH /quesitos/:id/correction`        | Applies a manual correction to a quesito and marks it reviewed.                            |
| `GET /quesitos/unresolved-candidato`    | Quesitos whose candidato couldn't be confidently matched against the registry.             |
| `PATCH /quesitos/:id/candidato`         | Manually sets the resolved `candidatoId` on a quesito.                                     |

Example:

```sh
curl -H "Authorization: Bearer $API_KEY" http://localhost:3000/pesquisas?cargo=Governador&uf=SP
```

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

Tests exercise the app against a fake database (see `test/health.test.ts`) and don't require Postgres or a live `CUBO_DATABASE_URL`/`OPENAI_API_KEY` to run. Suites are organized by area under `test/` (`auth`, `candidatos`, `llm`, `pesquisas`, `resultSources/<adapter>`, `tse`), mirroring `src/`.

CI (`.github/workflows/ci.yml`) runs `pnpm typecheck`, `pnpm build`, and `pnpm test` on every push to `master` and every pull request.

## Build

```sh
pnpm build   # compiles to dist/
pnpm start   # runs the compiled service (needs DATABASE_URL, CUBO_DATABASE_URL and API_KEY set)
```
