# PoderData distribution mechanism

**Summary: Same mechanism as #11, confirmed by evidence.** PoderData (Poder360's in-house polling arm, formerly "DataPoder360") publishes exclusively on `www.poder360.com.br`, under the `/poderdata/` path, filed in WordPress category `poderdata` (id `48035`). Of a 20-post sample of that category, 18/20 (all the actual poll-result posts; the 2 exceptions were "Ao vivo" livestream/commentary posts) were *also* cross-tagged with category `209648` (`poder-pesquisas`) — the exact category #11 already recommended polling. A real PoderData poll-result post and its linked PDF were fetched and confirm the same PDF-CDN-host + TSE-registro-as-plain-text pattern documented in #11. No separate domain (`poderdata.com.br` etc.) exists — WebSearch confirms PoderData's only web presence is the Poder360 subsection plus social media accounts.

All findings below were gathered 2026-08-03 via WebFetch/WebSearch/curl against the live site, per the CLAUDE.md domain-docs convention consistent with the other 7 sibling tickets.

## Findings

### 1. Is PoderData on poder360.com.br or a separate domain? — same domain, confirmed

- WebSearch for `PoderData site oficial pesquisa eleitoral` (2026-08-03) returned `https://www.poder360.com.br/poderdata/` as the primary PoderData hub, plus third-party coverage (Gazeta do Povo, CartaCapital) that itself links back to `poder360.com.br/poderdata/...` articles as the source. No independent PoderData domain surfaced.
- WebSearch for `poderdata.com.br OR "poderdata.com"` (2026-08-03) confirmed: "The main website for PoderData is accessible through poder360.com.br/poderdata/ rather than a standalone poderdata.com.br or poderdata.com domain." Other results are social accounts (X, Facebook) and third-party news aggregation pages (InfoMoney, CNN Brasil, Gazeta do Povo, CartaCapital) that mirror/cite PoderData, not primary channels.
- `https://www.poder360.com.br/poderdata/` fetched 2026-08-03: a WordPress category archive page, title "PoderData | Poder360", listing PoderData's own articles (polling results, "PoderDataCast" commentary, analysis pieces) — structurally identical to the `/poder-pesquisas/` and `/pesquisas/` hub pages already documented in #11.

**Conclusion: PoderData is not a separate channel. It is a WordPress category on the same site, same infrastructure, same robots.txt/ToS as already documented in #11.**

### 2. WordPress category id — distinct from `poder-pesquisas`, but cross-tagged

- `https://www.poder360.com.br/wp-json/wp/v2/categories?search=poderdata` fetched 2026-08-03 → category object: **id `48035`**, slug `poderdata`, name "PoderData", description "Notícias sobre dados divulgados pelo Poderdata, divisão de pesquisas do Poder360", count 1,506 posts. This is a *different* id from `poder-pesquisas` (209648) — PoderData does get its own dedicated category, as the ticket anticipated as a possibility.
- However, querying `https://www.poder360.com.br/wp-json/wp/v2/posts?categories=48035&per_page=20&orderby=date&order=desc&_fields=id,date,link,title,categories` (fetched 2026-08-03) shows PoderData's own posts are routinely **multi-categorized**, and category `209648` (poder-pesquisas) appears in the `categories` array of **18 of the 20** most recent PoderData posts, including every post that reports actual poll numbers (voting intention, approval ratings, etc.). Example: post id `2511457`, "Leia os resultados da pesquisa PoderData/Aya para presidente" (2026-07-30), categories `[209108, 195443, 306291, 200069, 213040, 209648, 48035]` — contains both `48035` (poderdata) and `209648` (poder-pesquisas).
- The only 2 posts in the sample **lacking** `209648` are id `2511757` ("Ao vivo: PoderDataCast discute papel das convenções partidárias...") and id `2501584` ("Ao vivo: PoderDataCast mostra como tarifação de Trump...") — both are livestream/commentary posts with no poll numbers or PDF, not result articles. This is consistent with #11's editorial pattern: substantive poll-result posts get filed under `poder-pesquisas` regardless of institute; ancillary commentary content does not.

**Conclusion: #11's existing recommendation — poll category `209648` with `after=` incremental filtering — already catches essentially all of PoderData's own poll-result publishing. No separate category needs to be added to the discovery job's *required* path.** (See Recommendation section for an optional belt-and-suspenders addition.)

### 3. Same `wp-json` + PDF + protocolo mechanism — confirmed with a real example

- Post `https://www.poder360.com.br/wp-json/wp/v2/posts/2511457?_fields=id,date,link,title,content` fetched 2026-08-03 → `content.rendered` contains a direct link to `https://static.poder360.com.br/uploads/2026/07/Relatorio-PoderData-Eleitoral-29jul26-3.pdf` and the sentence "A pesquisa está registrada no TSE sob o nº BR-07845/2026." — identical pattern (same CDN host `static.poder360.com.br`, same registro-in-content-rendered pattern) to what #11 documented for aggregated third-party institutes.
- **PDF downloaded and verified with pdftotext** (2026-08-03): `Relatorio-PoderData-Eleitoral-29jul26-3.pdf` (919 KB, 51 pages). Extracted text confirms:
  - Cover page: "Registro TSE / BR-07845/2026" as extractable plain text (not an image/scan).
  - Footer of every page: "Pesquisa realizada de 26 a 29 de julho de 2026 com 2.400 pessoas em 677 municípios nas 27 unidades da Federação (margem de erro: 2,0 p.p.). Registro TSE: BR-07845/2026" — the registro string is repeated on essentially every page, making it a trivially reliable, redundant extraction target (grep found it 19 times across the 51-page document).
  - Also present: "PoderData / Pesquisas, Jornalismo e Comunicação LTDA / Registro TSE: BR-07845/2026" — the polling-institute legal entity name, useful as a secondary field if needed.
- This confirms, with a real fetched example (not assumed), that PoderData's own PDFs carry the TSE protocolo as extractable text in the same format already relied on for other institutes (issue #10's established pattern) — no separate parsing logic is needed.

### 4. Cargo / UF coverage for PoderData specifically

- The verified example (BR-07845/2026) is a **national presidential race poll**: 2,400 interviews across 677 municípios in all 27 units of the federation (UFs), IVR/telephone methodology — matches the general national-poll pattern already seen for other institutes in #11.
- WebSearch and category browsing (2026-08-03) show PoderData also regularly publishes:
  - Presidential approval/rejection tracking (`Aprovação do presidente Lula`, appears repeatedly in the sampled PDF's questionnaire, pages examined via pdftotext).
  - Periodic aggregate "avaliação de governadores" / "avaliação de prefeitos" opinion pieces (e.g. "PoderData: 30% acham trabalho dos governadores bom ou ótimo", Dec 2025) — these read as *national* opinion-on-officeholders-as-a-class pieces, not state-by-state horse-race polls with individual per-UF TSE protocolos; not independently verified against a TSE registro number in this pass.
  - No evidence found in this session of PoderData publishing state-level (governador/senador) head-to-head race polls with their own distinct protocolos, the way Quaest/AtlasIntel/Datafolha do for individual states — PoderData's cadence and product appears centered on national presidential/approval tracking (per the "PoderData terá uma pesquisa a cada 15 dias sobre eleições" — a biweekly cadence — search result title). This is a **note, not a confirmed negative**; a full backfill scan of category 48035/209648 filtered by cargo would be needed to rule out state-level PoderData polls entirely. Flagged as an open question below rather than asserted.

### 5. robots.txt / ToS / cadence

Not re-verified in this pass — same domain, same site-wide robots.txt and Terms of Use already fully documented in #11 (poder360.com.br robots.txt does not disallow `/wp-json/`, `/poderdata/`, or `static.poder360.com.br`; no automated-access prohibition found in ToS scraping-relevant clauses; same open caveats about the ToS not being read end-to-end apply here too — see #11 Open Questions items 1–3, which carry over unchanged to PoderData since it's the same site).

Cadence: a WebSearch result title, "PoderData terá uma pesquisa a cada 15 dias sobre eleições" ("PoderData will have a poll every 15 days on elections"), suggests a biweekly flagship-poll cadence for the 2026 cycle, layered on top of near-daily secondary/analysis posts (approval tracking, PoderDataCast commentary) — consistent with, and no more demanding than, the daily/hourly polling cadence #11 already recommends for `poder-pesquisas`.

## Open questions / needs human decision

1. **Does PoderData ever publish a poll-result post that is *not* cross-tagged into `209648`?** This session's sample was 20 posts (2 non-result posts lacked the tag; 0 result posts lacked it) — strong but not exhaustive evidence. A human/job maintainer could add category `48035` as a redundant secondary poll (de-duplicated by post `id`, same pattern #11 already recommends for the broad `pesquisas`/692 category) as a cheap safety net, rather than relying solely on the 18/20 sample.
2. **State-level (governador/senador) PoderData polls** — not confirmed present or absent in this pass; if llmParser's dataset needs sub-national PoderData coverage specifically, a maintainer should do a targeted category/search sweep (e.g. `wp-json/wp/v2/posts?categories=48035&search=governador` — already run once here, returned mostly *approval* pieces, not head-to-head state races) before assuming PoderData is purely national.
3. **ToS/robots.txt were not independently re-verified for PoderData** — inherited from #11 findings since it's the same domain/infrastructure; if #11's open items (full ToS read, sitemap verification, rate-limit testing) get resolved by a human, no PoderData-specific follow-up is needed since it rides on the same infrastructure decision.

## Recommendation

**This ticket closes as "covered by #11" — no new tracked channel, domain, or required category needs to be added to the discovery job.**

- The discovery job's existing plan (poll `wp-json/wp/v2/posts?categories=209648&after=...`) already picks up PoderData's own poll-result posts, confirmed with a real fetched example (post 2511457 / BR-07845/2026) whose PDF was downloaded and pdftotext-verified to contain the TSE protocolo as plain, repeated, extractable text.
- Optional (not required) hardening: also poll category `48035` (`poderdata`) the same way #11 already recommends polling the broad `692` (`pesquisas`) category — as a cheap, de-duplicated-by-post-id backfill/safety-net source, in case a future PoderData post is published without the `209648` cross-tag. This is a low-cost addition (one more `categories=` query param) rather than a new channel — it uses the identical mechanism, just a different filter value.
- No separate domain, robots.txt, ToS, or fetch pathway is needed for PoderData; it is fully subsumed by the Poder360 discovery mechanism documented in #11.
