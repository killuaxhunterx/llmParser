# Match candidatos across a pesquisa's full cargo set, not one tagged cargo per quesito

`pesquisas.cargo` can hold multiple comma-joined cargos (e.g. `"Governador, Senador"`), but `CandidatoMatchScope` and `PgCandidatoMatcher`'s SQL (`ds_cargo = $2`) assumed exactly one — so ~1/3 of pesquisas could never resolve a candidato. The obvious-looking fix (extend the LLM extraction schema to tag each quesito with its own cargo, then reconcile against the pesquisa's registered cargos) was rejected in favor of a smaller change: split `pesquisa.cargo` into `CandidatoMatchScope.cargos: string[]` and match with `ds_cargo = ANY(cargos)`, relying on the fact that a real candidato only ever runs for one cargo per uf/ano — so matching by name similarity across all of a pesquisa's cargos resolves unambiguously in the common case, without touching the LLM prompt, schema, or extraction pipeline at all.

This is deliberately scoped to the match path only: `pesquisas.cargo` itself is untouched (no migration, no ingestion changes), and the `GET /pesquisas?cargo=` filter's own single-string-equality assumption is a separate, not-yet-reported issue left alone here.

**Update**: the matcher-side fix described above was written down here but not actually implemented until [issue #21](https://github.com/killuaxhunterx/llmParser/issues/21), which also extended the same comma-joined-membership approach to the `GET /pesquisas?cargo=` filter — closing the gap this ADR explicitly left open, using the same non-normalizing strategy (`pesquisas.cargo` still untouched).

## Considered Options

- Tag each extracted quesito with its own cargo via an LLM schema change, then reconcile against the pesquisa's cargo list before scoping the match. Rejected: bigger change (prompt + schema + extraction pipeline), and depends on the LLM reliably inferring a per-quesito cargo the source PDF may not even state explicitly.
- Normalize `cargo` into a proper array at ingestion time (schema/migration change), so every consumer (filter, DTO, matcher) works off a real array. Rejected for now: broader blast radius than this fix requires; revisit only if the filter's single-string assumption becomes an actual problem.
