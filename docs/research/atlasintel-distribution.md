# AtlasIntel's own channel (atlasintel.org) for new pesquisa results

**Summary:** Yes — AtlasIntel runs its own site, `atlasintel.org`, and it is a **better** discovery source than Poder360 for AtlasIntel polls specifically: no `robots.txt` exists at all (confirmed 404), each poll-listing page is server-rendered (Nuxt.js) with a machine-readable `window.__NUXT__` JSON payload embedded in the HTML giving direct, stable CDN PDF URLs plus a numeric autoincrement `id`, and — unlike Quaest's PDFs — **the TSE registro/protocolo number IS present as extractable text inside AtlasIntel's own PDFs**, under a clearly labeled "REGISTRO TSE" / "REGISTRO NO TSE" methodology field, confirmed in both a national-level and a state-level PDF. Poder360 does also mirror AtlasIntel extensively (often splitting one AtlasIntel survey wave into 4-5 separate Poder360 articles), and its copy carries the identical registro number, so both channels are viable; going direct to AtlasIntel is recommended as primary because it is the source of truth and structurally simpler to parse.

All findings below were gathered 2026-08-02/03 via WebSearch, WebFetch, and direct `curl`/`pdftotext` against the live sites.

## Findings

### 1. Real domain confirmed: `atlasintel.org` (not `atlas-intel.com` or similar)

- WebSearch (2026-08-02) for "AtlasIntel pesquisa eleitoral site oficial" returned `atlasintel.org` pages directly (`/media/...`, `/poll/...`) and a WebSearch-generated summary stating the company's website is `www.atlasintel.org`. No other candidate domain (`atlas-intel.com`, `.com.br`, etc.) appeared in results; `atlasintel.org` is treated as confirmed.
- The company also runs `atlaspolitico.com.br` (linked from the AtlasIntel homepage as "Atlas Político") and social accounts (`x.com/atlaspolitico`) — not independently investigated as separate discovery channels since `atlasintel.org` itself proved sufficient (see below).

### 2. `atlasintel.org` has a real, structured public poll archive

- `https://atlasintel.org/polls/exclusive-polls` — fetched 2026-08-02 (`curl`, HTTP 200, ~335 KB HTML). Contains ~20-22 poll "cards", each with title, country tag, description (sample size, dates, margin of error), a human-readable date, and a direct **Download** button linking straight to a PDF on `cdn.atlasintel.org`.
- `https://atlasintel.org/polls/general-release-polls` — fetched 2026-08-02 (HTTP 200, ~337 KB HTML). Same card structure; ~20 items, includes both electoral (state gubernatorial: Amapá, Amazonas, Maranhão, Minas Gerais, Paraná, Piauí, Santa Catarina) and non-electoral topics (tariff perceptions, consumer habits, an investigation-related poll).
- `https://atlasintel.org/polls/latam-pulse` — fetched 2026-08-02 (HTTP 200). A separate monthly cross-country tracker series, including `latam-pulse-brazil-april-2026`, `latam-pulse-brazil-june-2026`, etc. — approval/economic tracking rather than horse-race vote intention, but still Brazil-relevant and in the same card format.
- Individual poll pages, e.g. `https://atlasintel.org/poll/brazil-national-2026-07-29`, also return HTTP 200 with the same PDF download link embedded directly in server-rendered HTML (verified via `curl`, not just WebFetch's summarizer — an earlier WebFetch call against a *guessed* URL, `.../brazil-national-2026-05-19`, returned a false "no reports found" result, which turned out to be because that particular slug doesn't actually exist in the site's data — the real slugs only follow the dates AtlasIntel itself assigned, confirmed via the embedded JSON described next).

### 3. No formal REST API, but a reliable embedded JSON payload (`window.__NUXT__`) on every listing page

- Each of the three `/polls/*` pages is Nuxt.js server-side-rendered and embeds a `window.__NUXT__=(function(...){...})(...)` JS literal in the page `<script>` containing the full dataset backing that page's cards as structured JSON-like objects: `id`, `title`, `slug`, `description`, `date` (ISO `YYYY-MM-DD`), `file` (the CDN PDF UUID filename), `filename` (human-readable original filename), `thumbnail`, `country`, `country_code`.
- Extracted and compared the `id` fields across pages (2026-08-02): `exclusive-polls` had ids `525-589`, `general-release-polls` had ids `513-590` — the two lists interleave without overlapping duplicate ids, confirming a **single shared autoincrement id sequence** across the whole site's polls table, not per-category counters. This means a monitoring job can track "highest `id` seen" as a single global watermark across all three listing pages to detect new items, analogous to Poder360's `after=` date-based incremental polling but keyed on `id` instead.
- No dedicated JSON REST endpoint (e.g. `/api/polls`) was found separately reachable — the `__NUXT__` blob is the only structured data source located. It is trivial to extract via regex (`id:(\d+)`, `slug:"..."`, `file:"..."`) since it's embedded directly in the plain HTML response (confirmed via raw `curl`, no JavaScript execution required — this is server-rendered, not client-hydrated-only).
- `https://atlasintel.org/sitemap.xml` — fetched 2026-08-02, returns HTTP 302 redirecting to `/` (homepage). No functioning sitemap.
- No RSS/Atom feed was found referenced anywhere on the site.

### 4. Cadence and recency

- Newest items observed as of fetch time (2026-08-02/03): `exclusive-polls` top item dated `2026-07-29` (Brazil National, id `589`); `general-release-polls` top item dated `2026-07-31` (Brazil tariff-perceptions poll, id `590`). No August items yet in either listing at fetch time — consistent with roughly weekly-to-biweekly cadence per topic during this period, not daily, but a national + several state-level polls were published within the same July 21-31 window, so multiple releases per week is realistic.
- Card counts (~20-22 per category) appeared to represent the **entire visible history** for each category rather than a truncated "recent N" — no working pagination (`?page=2` returns identical content to page 1, and no pagination controls render in the body despite pagination-related CSS class names existing in the page's shared stylesheet bundle) — the earliest dated item found was `30.03.2026`/`18.03.2026`, i.e., archive depth currently only goes back to around March 2026 (plausibly when this poll-archive feature launched), not further.

### 5. TSE registro/protocolo IS present as extractable text inside AtlasIntel's own PDFs — confirmed on two different PDFs

This is the key contrast with Quaest (#12), where the protocolo was *not* recoverable from the PDF itself.

- Downloaded `https://cdn.atlasintel.org/498dd172-4381-4192-977c-c4af9787434f.pdf` (2026-08-02, via `curl`; HTTP 200, `content-type: application/pdf`, 4,357,179 bytes; "Pesquisa Atlas/Bloomberg — Nacional 260728", 40 pages) and ran `pdftotext -layout`. Result: real, non-image extractable text throughout (13,840 bytes of text from `pdftotext`, not just table-of-contents labels as was the case for Quaest). In the methodology page, found verbatim:
  ```
  REGISTRO TSE

  BR-08602/2026
  ```
- Downloaded a second PDF, `https://cdn.atlasintel.org/7df5f17b-ef65-4480-b4bf-cc782701d5bf.pdf` (2026-08-02; "Pesquisa Atlas/94FM — Eleições Rio Grande do Norte", state-level poll). Same result — clean extractable text, methodology page contains:
  ```
  REGISTRO NO TSE

  RN-04754/2026
  BR-07335/2026
  ```
  (Two registros listed — one state-scoped, one national — both in the standard `UF-#####/YYYY` / `BR-#####/YYYY` pattern used elsewhere in this research.)
- The label varies slightly between PDFs ("REGISTRO TSE" vs "REGISTRO NO TSE") but always appears as a clearly delimited field/value pair in the methodology section, immediately after "PERÍODO DE COLETA" (data-collection period) — a predictable, greppable position. This pattern held on both PDFs checked (one national, one state-level), giving reasonable (though not exhaustive) confidence it generalizes across AtlasIntel's PDF corpus, unlike Quaest's slide-deck PDFs which were confirmed image-only.
- Side finding: a single underlying AtlasIntel survey wave can produce **multiple PDF releases sharing the same registro** — the July 22-27 national wave (registro `BR-08602/2026`) was published as at least two separate PDFs/pages on AtlasIntel's own site: the "Brazil: National" electoral-scenario report (`brazil-national-2026-07-29`) and a separate "Percepções sobre o Tarifaço" topical report (`percepcoes-tarifas-eua-brasil-2026-07-31`) — both referencing the identical registro and identical sample/date-range metadata. A downstream pipeline should expect this many-PDFs-to-one-registro relationship rather than assuming 1:1.

### 6. Poder360 also covers AtlasIntel extensively, and its copies carry the same registro

- `https://www.poder360.com.br/wp-json/wp/v2/posts?categories=209648&search=AtlasIntel&per_page=30&_fields=id,date,link,title` fetched 2026-08-02 (using the mechanism already established in #11) → returned many results, confirming Poder360 covers AtlasIntel heavily — e.g. the single July 29 AtlasIntel national wave alone produced at least 4 separate Poder360 articles the same day (rejeição, desaprovação, 1º/2º turno, comparativo Lula-Flávio), each presumably a distinct cross-tab angle on the same underlying poll.
- Cross-checked one: `https://www.poder360.com.br/wp-json/wp/v2/posts/2508927?_fields=content` (2026-08-02) → `content.rendered` contains a PDF link `https://static.poder360.com.br/uploads/2026/07/AtlasIntel-nacional-29jul2026.pdf` (Poder360's own re-hosted copy, not a link to `cdn.atlasintel.org`) and the text registro `BR-08602/2026` — **identical to the registro extracted directly from AtlasIntel's own PDF above**, confirming the two sources are consistent/cross-verifiable for this example.
- This matches the RN state poll too: Poder360 published same-day/next-day articles (`22.jul.2026`) matching AtlasIntel's own RN poll dated `2026-07-22`.

### 7. robots.txt / Terms of Use

| Site | robots.txt | ToS/Privacy |
|---|---|---|
| `atlasintel.org` | Checked via both `curl` and WebFetch (2026-08-02/03): **HTTP 404** at both `https://atlasintel.org/robots.txt` and `https://www.atlasintel.org/robots.txt` — no robots.txt file exists at all. Default-allow (no crawl restrictions declared). | No Terms of Use or Privacy Policy page/link was found anywhere in the site's navigation or footer (homepage and individual poll pages checked; no `<footer>` element with legal links present, and none of `/terms`, `/privacy`, `/termos` resolve — all three return HTTP 302, presumably redirecting to the homepage like the broken `/sitemap.xml`). **Absence of a ToS is not the same as an affirmative "scraping is fine"** — same caveat as raised for Quaest in #12. |
| `cdn.atlasintel.org` (PDF asset host) | Not checked directly; PDFs served via CloudFront/S3 (`server: AmazonS3`, `x-amz-server-side-encryption`), same general pattern as Poder360's/Quaest's CDN asset hosts, both of which had no robots.txt restrictions either. | N/A — asset/CDN host, not a content site. |

### 8. Concrete example URLs (all fetched/observed live, 2026-08-02/03)

AtlasIntel listing pages:
- `https://atlasintel.org/polls/exclusive-polls`
- `https://atlasintel.org/polls/general-release-polls`
- `https://atlasintel.org/polls/latam-pulse`

AtlasIntel individual poll pages:
- `https://atlasintel.org/poll/brazil-national-2026-07-29` — national presidential scenario poll.
- `https://atlasintel.org/poll/brazil-rio-grande-do-norte-2026-07-22` (linked as `brazil-rio-grande-do-norte-2026-07-22` in the card data) — state gubernatorial/presidential poll.

AtlasIntel PDFs (real, verified via HTTP 200 + downloaded + text-extracted):
- `https://cdn.atlasintel.org/498dd172-4381-4192-977c-c4af9787434f.pdf` — "Pesquisa Atlas/Bloomberg — Nacional 260728", registro `BR-08602/2026` extracted.
- `https://cdn.atlasintel.org/7df5f17b-ef65-4480-b4bf-cc782701d5bf.pdf` — "Pesquisa Atlas/94FM — Eleições Rio Grande do Norte", registros `RN-04754/2026` and `BR-07335/2026` extracted.

Poder360 articles mirroring AtlasIntel (cross-referenced, per #11's established mechanism):
- `https://www.poder360.com.br/poder-pesquisas/atlasintel-para-45-familia-bolsonaro-e-responsavel-por-tarifaco/` — dated 2026-07-31.
- `https://www.poder360.com.br/poder-eleicoes-2026/desaprovacao-ao-desempenho-de-lula-chega-a-512-diz-atlasintel/` — dated 2026-07-29, registro `BR-08602/2026` (matches AtlasIntel's own PDF, PDF re-hosted at `https://static.poder360.com.br/uploads/2026/07/AtlasIntel-nacional-29jul2026.pdf`).

No hypothetical/guessed URLs are included above — everything listed was independently fetched and its content observed (the one guessed slug that was tried and found not to exist, `.../brazil-national-2026-05-19`, is called out in §2 as a negative result, not presented as real).

## Open questions / needs human decision

1. **No formal API — the `window.__NUXT__` extraction is a light scraping technique, not a documented endpoint.** It worked reliably across all three listing pages and one individual poll page in this session, but it depends on AtlasIntel's Nuxt.js build not changing its SSR data-embedding approach; a human/engineer should keep an eye out for site redesigns breaking this, same general fragility class as any HTML-embedded-JSON scrape (lower risk than pure HTML card scraping, higher risk than a real REST API like Poder360's or Quaest's `wp-json`).
2. **Archive depth is shallow (~March 2026 onward only, ~20 items per category, no pagination found)** — unclear whether AtlasIntel has additional historical polls not exposed on these three listing pages (e.g., pre-2026 US election polls that made them famous), or whether the archive genuinely starts there. Not investigated further since the research scope is the 2026 Brazilian election cycle, but worth flagging if backfill beyond March 2026 is ever needed.
3. **The "REGISTRO TSE" pattern was verified on 2 of the roughly 40+ PDFs visible in the listings** (one national, one state) — same one-PDF-family caveat noted for Quaest in #12: reasonably likely to generalize given the consistent methodology-page layout observed, but not exhaustively checked across every state/topic PDF.
4. **No ToS/robots.txt restriction was found, but neither was an affirmative allowance** — same caveat as both sibling research tickets: a human should do a final targeted look (ideally in a browser, checking for any legal page under an untried slug) before this ships as a recurring production job.
5. **Poder360's coverage of AtlasIntel was not exhaustively quantified** (i.e., does Poder360 mirror literally every AtlasIntel release, or are there gaps, e.g. state polls sponsored by smaller regional media partners that Poder360 might skip) — the search-filtered query in §6 shows strong overlap for the examples checked, but not a full cross-reference of AtlasIntel's ~40-poll archive against Poder360's coverage.

## Recommendation

**Integrate AtlasIntel's own channel (`atlasintel.org`) directly as the primary source for AtlasIntel polls, with Poder360 as a secondary/cross-check — the reverse of the Quaest recommendation in #12, and a stronger case than Poder360-only.**

Reasoning:

- Unlike Quaest, AtlasIntel's own PDFs **do** carry the TSE registro as clean extractable text (§5), confirmed on two independent PDFs (national and state-level) with a consistent, predictable label position — so there is no need for the two-collection HTML-scrape-plus-inference join that made a Quaest-native pipeline unattractive in #12. AtlasIntel's own site is self-sufficient: one fetch of a poll's PDF yields both the numbers and the join key.
- AtlasIntel's own site has **no robots.txt at all** (§7) — a strictly more permissive posture than either Poder360 or Quaest, both of which at least publish a robots.txt (even though neither blocks the relevant paths).
- The `window.__NUXT__`-embedded JSON with a monotonically increasing `id` field (§3) gives a clean, easily-implemented "what's new since last run" primitive — track the max `id` seen across the three `/polls/*` pages, no date-arithmetic or search-filtering required.
- Going direct also sidesteps a subtlety observed in §6: Poder360 splits one AtlasIntel survey wave into several separate articles/angles, none of which is guaranteed to be "the" canonical article containing the PDF link + registro (this research happened to find one that did) — AtlasIntel's own poll page is unambiguously the canonical source for its own PDF.
- Poder360 remains valuable as a secondary/cross-check specifically because it's already being ingested for other institutes (#11) and, per §6, its registro numbers matched AtlasIntel's own exactly in the example checked — useful for a confidence/consistency check on parsed data, and as a fallback if AtlasIntel's Nuxt-embedded-JSON scraping technique ever breaks.
- Caveat before shipping: per Open Question 4, a human should do one more targeted look for a ToS/legal page on `atlasintel.org` (none was found, but this was not an exhaustive crawl), consistent with the same caution applied to both sibling research tickets.
