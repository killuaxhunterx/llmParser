# Poder360 discovery mechanism for new pesquisa results

**Summary:** Yes, a reliable discovery mechanism exists. Poder360 runs on WordPress and exposes its standard REST API at `/wp-json/wp/v2/posts`, unblocked by robots.txt, which can be filtered to the `poder-pesquisas` category (id `209648`) and polled incrementally with the `after` date parameter. This is a far more reliable option than HTML scraping or the sitewide RSS feed (category-specific feeds are broken/empty). PDFs linked from articles are hosted on a separate, unpaywalled CDN host (`static.poder360.com.br`) and are directly fetchable.

All findings below were gathered 2026-08-02 via WebFetch/WebSearch against the live site.

## Findings

### 1. Dedicated section/category for pesquisas — yes, two of them

- `https://www.poder360.com.br/pesquisas/` — fetched 2026-08-02. A category archive/hub page titled "Pesquisas | Poder360", with a "Carregar Mais" (load more / JS-driven) button rather than classic pagination. This is the **broad** "pesquisas" category (WordPress category id `692`, ~3,234 posts per the API) — it mixes electoral polling with other kinds of research/survey journalism (economic surveys, approval ratings, etc.), so it is not cleanly scoped to *pesquisas eleitorais* PDFs.
- `https://www.poder360.com.br/poder-pesquisas/` — fetched 2026-08-02. This is the actively-curated, higher-signal section ("Poder Pesquisas", category id `209648`, ~1,685 posts). Its front page listing matched exactly what the REST API returns for the same category id (same headlines, same dates: 31.jul.2026, 01.ago.2026, 02.ago.2026), confirming this category id is the one that's actually driving new electoral-poll publishing. Recommendation: track category `209648`, not `692`.
- There is also a `https://www.poder360.com.br/poder-eleicoes-2026/` section (general 2026 election coverage; broader than just poll-result articles, includes campaign news, convenções, etc.) — many pesquisa articles are cross-posted there too, but it's not poll-specific.

### 2. RSS / sitemap / JSON API

- **robots.txt** — fetched `https://www.poder360.com.br/robots.txt` 2026-08-02. Full contents:
  ```
  User-agent: *
  Disallow: /wordpress/wp-admin/
  Disallow: /*?customize_changeset_uuid=*
  Disallow: /*&customize_autosaved=*
  Disallow: /cdn-cgi/
  Allow: /wordpress/wp-admin/admin-ajax.php

  Sitemap: https://www.poder360.com.br/sitemap_index.xml
  ```
  Nothing here blocks `/wp-json/`, `/pesquisas/`, `/poder-pesquisas/`, or `static.poder360.com.br`. Only wp-admin, a couple of customizer query strings, and `/cdn-cgi/` (Cloudflare internals) are disallowed.

- **sitemap_index.xml** — attempted `https://www.poder360.com.br/sitemap_index.xml` twice via WebFetch; both attempts timed out (60s) without returning content. **Could not verify its structure directly** — treat any claim about its contents as unverified. Given the site's scale (WordPress with 3,000+ posts in one category alone), it is very likely a large/paginated sitemap index; worth a retry with a raw HTTP client (curl) rather than the WebFetch summarizer tool if this path is pursued.

- **Sitewide RSS feed** — `https://www.poder360.com.br/feed` fetched 2026-08-02: valid RSS 2.0, channel title "Poder360", live and current (top item timestamped `Sun, 02 Aug 2026 23:46:26 +0000` at fetch time). However it is **unfiltered/global** — mixes all site verticals (politics, international, etc.), not just pesquisas — so using it for discovery would require keyword/category filtering downstream, and it doesn't reliably carry PDF links in the description.

- **Category-specific feeds are effectively broken:**
  - `https://www.poder360.com.br/poder-pesquisas/feed/` fetched 2026-08-02: valid RSS envelope, channel title "Poder Pesquisas | Poder360", but contains **only one item** — the category landing page itself (`link` = `https://www.poder360.com.br/poder-pesquisas/`, dated Oct 2024), not the actual articles. Not usable for discovery.
  - `https://www.poder360.com.br/poder-eleicoes-2026/feed/` fetched 2026-08-02: same pattern — valid RSS shell, single self-referential item, empty description/content.
  - `https://www.poder360.com.br/pesquisas/feed/` fetched 2026-08-02: did not even return a feed — WebFetch reported plain homepage HTML back (no `<rss>`/`<channel>`/`<item>` tags found).

- **WordPress REST API — the actual working mechanism.** Confirmed live and unrestricted by robots.txt:
  - `https://www.poder360.com.br/wp-json/wp/v2/categories?search=pesquisas` fetched 2026-08-02 → returned JSON with the two category objects and post counts described above (`pesquisas` id `692`, `poder-pesquisas` id `209648`).
  - `https://www.poder360.com.br/wp-json/wp/v2/posts?categories=209648&per_page=8&orderby=date&order=desc&_fields=id,date,link,title` fetched 2026-08-02 → returned 8 posts, newest dated `2026-08-02T10:16:37`, matching the live category page exactly (same headlines/order as manually fetching `/poder-pesquisas/`). Confirms this endpoint reflects real, current publishing.
  - `https://www.poder360.com.br/wp-json/wp/v2/posts?categories=209648&after=2026-08-01T00:00:00&per_page=20&_fields=id,date,link,title` fetched 2026-08-02 → returned exactly the 4 posts published after that timestamp. **This confirms the `after=` ISO-8601 date filter works for incremental/"what's new since last run" polling** — the exact primitive a daily job needs.
  - Individual post content is fetchable with `content` in `_fields`, e.g. `https://www.poder360.com.br/wp-json/wp/v2/posts/2513550?_fields=id,date,link,title,content` fetched 2026-08-02 → `content.rendered` HTML included a direct link `https://static.poder360.com.br/uploads/2026/07/Pesquisa-Atlas_Bloomberg-Tarifacao.pdf` and the sentence "O levantamento está registrado no Tribunal Superior Eleitoral sob o número BR-08602/2026." **So the PDF URL and the TSE registro number can both be extracted from a single API call per post — no separate HTML scrape of the article page is needed.**

### 3. Publishing cadence and PDF URL pattern

- Cadence: during the current campaign period (Aug 2026), the `poder-pesquisas` category is publishing **multiple articles per day** — observed 1 on Aug 2 (as of fetch time), 4 on Aug 1, and several more on Jul 31/Jul 30 in the category listing. This is consistent with daily (often same-day, multiple-times-per-day) polling activity, not a slow trickle — a daily job is a sane cadence but same-day republication of new polls means an hourly job would catch things sooner if latency matters.
- PDF pattern: articles link **directly** to a PDF file (no intermediate viewer/redirect observed), always hosted on a separate CDN subdomain `static.poder360.com.br`, under path segments that look like `/uploads/YYYY/MM/<slug>.pdf` or `/YYYY/MM/<slug>.pdf` (both forms observed — inconsistent, see examples below). Filenames are human-authored slugs (institute name + date), not a machine-generated ID — no single regex will parse institute/date reliably from the filename alone; the TSE registro number embedded in the PDF text (already confirmed in issue #10) remains the authoritative join key, not the filename.

### 4. Paywall status

- Verified free: `https://www.poder360.com.br/poder-eleicoes-2026/lula-tem-48-contra-41-de-flavio-no-2o-turno-diz-pesquisa/` fetched 2026-08-02 — full article text readable with no login/subscription prompt, and it links directly to `https://static.poder360.com.br/uploads/2026/07/Pesquisa-nacional-Alfa-Inteligencia-31-jul-2026.pdf`, plus states "The survey is registered at the Superior Electoral Court under number BR-04488/2026."
- No paywall indicator was encountered on any `poder-pesquisas`/`poder-eleicoes-2026` article or any `static.poder360.com.br` PDF checked in this research. Note: Poder360 does sell a separate paid product ("Poder Pesquisas"/"Drive" — an "Agregador de Pesquisas" aggregator subscription, per WebSearch result snippets), which is a **different, paid product** from the free news articles/PDFs being discussed here — worth flagging so it isn't confused with the free article+PDF flow this research validated. Not independently fetched/verified in this session (only seen in a search-result snippet); flagged as unverified.

### 5. robots.txt / Terms of Use relevant to automated fetching

- robots.txt (quoted in full above) does **not** disallow `/wp-json/`, category pages, or `static.poder360.com.br`. Only `/wordpress/wp-admin/`, two customizer query-string patterns, and `/cdn-cgi/` are disallowed.
- `https://www.poder360.com.br/termos-de-uso/` fetched 2026-08-02. No clause explicitly addressing automated access, scraping, robots/crawlers, or data mining was found. The only content-reproduction clause found:
  > "O Poder360 se reserva o direito de reproduzir e publicar fotos, áudios e vídeos (trechos ou a íntegra) ou textos (trechos ou a íntegra) de articulistas de fora de sua equipe a qualquer momento."

  (This clause is about Poder360's own right to republish outside contributors' work — it does not address third parties scraping Poder360.) No robots-meta-tag-level or ToS-level prohibition on automated fetching was found in this pass, but the ToS page is long and this was a targeted read, not exhaustive — see Open Questions.

### 6. Concrete example URLs (all fetched/observed live, 2026-08-02)

Articles:
- `https://www.poder360.com.br/poder-eleicoes-2026/lula-tem-48-contra-41-de-flavio-no-2o-turno-diz-pesquisa/` — free, contains PDF link + TSE registro BR-04488/2026.
- `https://www.poder360.com.br/poder-pesquisas/atlasintel-para-45-familia-bolsonaro-e-responsavel-por-tarifacao/` — category `poder-pesquisas`, dated 2026-07-31T20:08:02, content contains PDF link + TSE registro BR-08602/2026.
- `https://www.poder360.com.br/poder-eleicoes-2026/raquel-lyra-e-joao-campos-empatam-no-2o-turno-em-pe-diz-datafolha/` — dated 2026-08-01T11:48:49.

PDFs (found via WebSearch, hosted on the CDN subdomain):
- `https://static.poder360.com.br/uploads/2026/07/Pesquisa-nacional-Alfa-Inteligencia-31-jul-2026.pdf`
- `https://static.poder360.com.br/uploads/2026/07/Pesquisa-Atlas_Bloomberg-Tarifacao.pdf`
- `https://static.poder360.com.br/2026/04/pesquisa-nacional-presidencial-nexus-27abr26.pdf`
- `https://static.poder360.com.br/uploads/2026/07/RELATORIO-IGAPE-BRASILIA-JULHO-2026-DF-09796-2026_compressed.pdf`

## Open questions / needs human decision

1. **sitemap_index.xml is unverified** — both fetch attempts timed out. It may still be useful as a secondary/fallback discovery source, or for backfilling historical articles, but this needs a direct `curl`/raw-HTTP check outside the WebFetch summarizer before relying on it.
2. **Full Terms of Use were not read end-to-end** — only searched for scraping-relevant clauses via WebFetch's summarization. If llmParser's ingestion is going to run a recurring automated job against this site, a human should do (or commission) a full read of `https://www.poder360.com.br/termos-de-uso/` (and possibly `https://www.poder360.com.br/politica-de-privacidade/`, `https://www.poder360.com.br/compliance/`) to confirm there's no clause elsewhere prohibiting automated/bulk access, before this ships as a production job.
3. **wp-json rate limits/stability are unknown** — this research made a handful of ad hoc calls; it did not test sustained polling volume, whether the endpoint is cached/CDN-fronted, or whether Poder360 throttles/blocks by user-agent or IP over time. Worth a short load-test or at least setting a conservative polling interval (e.g. hourly, not per-minute) and a descriptive User-Agent/contact header as good citizenship.
4. **`pesquisas` (id 692) vs `poder-pesquisas` (id 209648)** — confirmed `209648` is the actively-curated, current one; `692` is broader/noisier and may catch non-electoral survey articles (or, going the other way, might catch some pesquisa-eleitoral articles that aren't tagged `poder-pesquisas`). A human should decide whether to track one or both categories (OR the union) to avoid missing outlier articles filed only under the broad category, at the cost of extra noise-filtering.
5. **PDF filename pattern is not consistent** (`/uploads/YYYY/MM/` vs `/YYYY/MM/`, human-authored slugs) — confirms filename parsing is not a safe join key; downstream matching must rely on the TSE registro/protocolo number extracted from PDF text (as already established in issue #10), not the URL or filename.
6. **The paid "Agregador de Pesquisas" product** mentioned in a WebSearch snippet was not independently investigated — unclear if it offers a cleaner enumeration mechanism (e.g. an actual complete historical index) that would be worth paying for vs. the free per-article discovery path documented here. Flagged for a human product/cost decision, not investigated further here.

## Recommendation

Use the **WordPress REST API**, not HTML scraping and not the RSS feeds, as the daily job's discovery mechanism:

1. Poll `https://www.poder360.com.br/wp-json/wp/v2/posts?categories=209648&after=<ISO8601 timestamp of last successful run>&per_page=50&orderby=date&order=asc&_fields=id,date,link,title,content` on a schedule (hourly or daily; multiple articles/day were observed, so hourly reduces latency but daily is sufficient for a "new pesquisa discovered within 24h" goal).
2. For each returned post, extract the PDF URL(s) from `content.rendered` (regex for `static.poder360.com.br/.../*.pdf`) and the TSE registro/protocolo number from the same field (already known pattern from issue #10, e.g. "registrado ... sob o número BR-#####/2026").
3. Optionally also poll category `692` (`pesquisas`) the same way as a lower-priority/backfill source, de-duplicating by post `id` or `link`, to catch anything not cross-filed under `poder-pesquisas`.
4. Do not rely on `/feed` (unfiltered, no reliable PDF/registro info in description) or the category-specific `/feed/` endpoints (confirmed broken — return a single self-referential item, not the article list).
5. Before shipping this as a production job: have a human confirm the Terms of Use don't prohibit automated access (item 2 above), and set a conservative, identifiable polling cadence/User-Agent as good practice given the ToS ambiguity noted above.
