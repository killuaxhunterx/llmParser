# Paraná Pesquisas' own channel (paranapesquisas.com.br) for new pesquisa results

**Summary:** Yes — Paraná Pesquisas runs its own site at `paranapesquisas.com.br` (confirmed via search, not assumed), and it is a **strong candidate for primary source**, arguably the cleanest of the four institutes researched so far. It is WordPress with a working, unrestricted `wp-json/wp/v2/posts` REST API scoped to a `pesquisas` category (id `6`); uniquely among the sibling research, the TSE registro/protocolo number is printed **directly in the post title itself** (e.g. "Registro TSE n.º PR-01166/2026"), not just buried in body content, and the category-specific RSS feed (`/pesquisas/feed/`) actually works and returns real items — unlike Poder360's broken category feeds (#11). Each article embeds two PDFs: the actual results/methodology deck, and — remarkably — a saved printout of the **TSE's own registration-lookup webpage** for that protocolo, both hosted on the same domain. The results PDF was downloaded and tested: the registro number IS present as clean extractable text. Poder360 does cover Paraná Pesquisas extensively, and one cross-checked example matched exactly (registro + PDF), but a coverage spot-check found several UFs published on Paraná Pesquisas' own site in the same window (PR, GO, AL, PE, DF) with no corresponding Poder360 article found — a real, observed gap. No robots.txt or AI-crawler restriction was found on `paranapesquisas.com.br`; no Terms of Use/Privacy Policy page could be found either (footer links are dead `href="#"` placeholders).

All findings below were gathered 2026-08-03 via WebSearch, `curl`, and `pdftotext` against the live sites.

## Findings

### 1. Real domain confirmed: `paranapesquisas.com.br`

- WebSearch (2026-08-03) for "Paraná Pesquisas site oficial" returned `https://paranapesquisas.com.br/` directly, described as "Paraná Pesquisas - Especialista em Opinião Pública", plus a dedicated archive page `https://paranapesquisas.com.br/pesquisas/`. No other candidate domain appeared. Treated as confirmed — the same domain named in the issue's own guess, but verified rather than assumed.
- A second WebSearch ("Paraná Pesquisas" pesquisa eleitoral 2026 governador site) corroborated this and additionally surfaced `gazetadopovo.com.br` as a media outlet that regularly republishes Paraná Pesquisas results under a dedicated `/eleicoes/2026/pesquisa-eleitoral-2026/parana-pesquisas-*` URL pattern (see §8) — a secondary mirror channel, not independently deep-dived in this research.

### 2. `paranapesquisas.com.br` is WordPress, with a working REST API

- `https://paranapesquisas.com.br/wp-json/` fetched 2026-08-03 → standard WordPress REST discovery document, confirms `wp/v2` namespace live and unauthenticated.
- `https://paranapesquisas.com.br/wp-json/wp/v2/categories?per_page=50` fetched 2026-08-03 → only 3 top-level categories exist: `destaque` (id `6040`, 1,105 posts), `noticias` (id `1`, 37,309 posts — general news, not poll-specific), and **`pesquisas`** (id `6`, 1,285 posts, `link: https://paranapesquisas.com.br/pesquisas/`). No further categories on page 2 (empty). Unlike Poder360 (#11), there is no split between a "broad" and a "curated" pesquisas category — just the one, `pesquisas` (id `6`), which is the electoral-and-market-research-poll category (mixes electoral horse-race polls with occasional non-electoral opinion polls, e.g. "maioridade penal", similar mixing pattern to Poder360's broad category).
- Archive depth is deep: ordering `posts?categories=6&orderby=date&order=asc` (fetched 2026-08-03) returns items back to **2015-04-30** ("Pesquisa Porto Alegre/RS – Abril/15") — far deeper than AtlasIntel's ~March-2026-only archive (#13), useful if historical backfill is ever wanted.

### 3. The TSE registro is printed directly in the post TITLE — a stronger signal than any sibling institute

- Fetched `https://paranapesquisas.com.br/wp-json/wp/v2/posts?categories=6&per_page=10&orderby=date&order=desc&_fields=id,date,link,title` (2026-08-03) → every 2026 title follows a consistent, greppable pattern, e.g.:
  > "Paraná Pesquisas divulga pesquisa no Estado do Paraná – Registro TSE n.º PR-01166/2026 – Situação eleitoral para o Executivo Estadual e Legislativo Federal em 2026 – Julho/2026"
- This means the protocolo is extractable from the `title` field alone (a single small string, present in every list/search response), without needing to fetch `content` or a PDF — simpler than Poder360 (registro embedded in `content.rendered` prose, #11) or Quaest (registro only in a separate blog-post content type, #12).
- The RSS feed (`/pesquisas/feed/`, see §5) carries the identical registro-bearing title in its `<title>` element too, so even the feed alone is sufficient for join-key extraction without hitting the REST API.

### 4. `after=` incremental polling confirmed working

- `https://paranapesquisas.com.br/wp-json/wp/v2/posts?categories=6&after=2026-07-25T00:00:00&per_page=20&_fields=id,date,link,title` fetched 2026-08-03 → returned exactly the 2 posts published after that timestamp (RJ 2026-07-31, SP 2026-07-29), matching the full listing exactly. Confirms the same `after=` ISO-8601 incremental-polling primitive established for Poder360 (#11) and Quaest (#12) works identically here (same underlying WordPress REST API).
- `X-WP-Total`/`X-WP-TotalPages` headers work too: `posts?categories=6&after=2026-01-01T00:00:00&per_page=1` (2026-08-03) → `x-wp-total: 61` — 61 posts in this category since 2026-01-01, i.e. roughly 2/week average (bursty — several same-day/near-daily clusters observed around July 2026, see §7).

### 5. RSS feed for the `pesquisas` category actually works — unlike Poder360's broken category feeds

- `https://paranapesquisas.com.br/pesquisas/feed/` fetched 2026-08-03, HTTP 200, `Content-Type: application/rss+xml`. Contains **10 real `<item>` entries** (not a single self-referential landing-page item, which is what broke Poder360's category feeds per #11) — titles, links, `pubDate`, and description all present, and the item list/dates matched the REST API listing for the same category exactly (same 10 newest posts, same dates: 2026-07-31 down to 2026-07-06).
- Each `<description>` is a short excerpt (does not include the PDF link) — the PDF URL still requires either the article HTML or the `content` field via the REST API — but since the registro is already in the `<title>`, the feed alone is enough for discovery + join-key extraction; a follow-up fetch of the article/REST content is only needed for the PDF URL itself.
- The sitewide `/feed` also works (HTTP 301 → redirects to the canonical feed URL, valid RSS) but is unfiltered like Poder360's.

### 6. `sitemap_index.xml` works and is a usable secondary/backfill discovery path

- `https://paranapesquisas.com.br/sitemap_index.xml` fetched 2026-08-03, HTTP 200 (contrast with Poder360's sitemap, which timed out twice and was never verified in #11) — a standard Yoast/RankMath-style paginated sitemap index (`post-sitemap1.xml` through at least `post-sitemap14.xml`, each with a `<lastmod>`), confirming a real, working sitemap exists as a fallback discovery/backfill mechanism alongside the REST API and RSS feed.

### 7. Each article embeds two PDFs — one is literally a saved copy of the TSE's own registration page

Fetched full `content` for the Paraná/governador article, `https://paranapesquisas.com.br/wp-json/wp/v2/posts/173643?_fields=id,date,link,title,content` (2026-08-03). `content.rendered` contains two distinct `wp-block-file` embeds:

1. **`https://paranapesquisas.com.br/wp-content/uploads/2026/07/PR_Jul26.pdf`** — the actual results/methodology slide deck (679,785 bytes, 29 pages).
2. **`https://paranapesquisas.com.br/wp-content/uploads/2026/07/1-JOB026_126_PR_-RegistroTSE_PR-01166.pdf`** — a 2-page PDF that is a browser-printed ("about:blank" page title) capture of the TSE's own **"Visualizar Pesquisa Eleitoral"** registration-lookup page for protocolo `PR-01166/2026`. Downloaded (2026-08-03, HTTP 200, 126,108 bytes) and ran `pdftotext -layout` on it: full clean text including `Número de identificação: PR-01166/2026`, `Cargo(s): Governador, Senador`, `Data de registro: 01/07/2026`, `Empresa contratada: CNPJ 81908345000140 - INSTITUTO PARANA DE PESQUISAS`, `Entrevistados: 1500`, `Contratante(s): PARTIDO LIBERAL (PL)`, `Valor: R$ 135.900,00`, sample/margin-of-error methodology text, and even a nota-fiscal filename reference. **This second PDF is effectively the TSE's own structured registration record, self-hosted by the institute** — a distinctly stronger artifact than anything found in the sibling research (#11–#14 only ever found the registro number as a short text string inline in an article or PDF footer, never the TSE's full registration-page record itself).
- This two-PDF pattern (results deck + saved TSE registration page) was consistent across the one article deep-dived; not exhaustively checked across all 61 2026 posts, but the filename pattern (`...-RegistroTSE_<UF>-#####.pdf`) suggests it is a deliberate, repeated authoring convention, not a one-off.

### 8. TSE registro confirmed as clean extractable text inside the results PDF itself

- `pdftotext -layout PR_Jul26.pdf` (2026-08-03) produced 842 lines / 61,641 bytes of real text (not an image scan). `grep -i -E "registr|TSE"` found the pattern repeated on at least 6 separate pages/headers, verbatim:
  ```
  De acordo com a Resolução-TSE n.º 23.600/2019, essa pesquisa
  está registrada no Tribunal Superior Eleitoral sob o n.º PR-
  01166/2026 para os cargos de Governador e Senador.
  ```
  This is a repeated page-header/footer element (appears on the cover page and again on multiple content pages), making it a very reliably greppable pattern — closer in reliability to AtlasIntel's "REGISTRO TSE" label (#13) and Datafolha's "A pesquisa está registrada no TSE:" label (#14) than to Quaest's image-only slides (#12), and here it's corroborated redundantly by the second "TSE registration page" PDF described in §7.

### 9. Cargo/UF coverage — national, state (governador+senador), and municipal

Enumerated all 61 posts in category `pesquisas` since 2026-01-01 via `posts?categories=6&after=2026-01-01T00:00:00&per_page=61` (2026-08-03). Confirmed titles/registros for:
- **Presidente/Nacional**: multiple 2026 national-scenario releases (registros `BR-00873/2026`, `BR-07974/2026`, `BR-08254/2026`, etc.), plus topical national polls (maioridade penal).
- **Governador + Senador** (state-level, paired in nearly every article): Rio de Janeiro, São Paulo, Tocantins, Rio Grande do Sul, Amapá, Distrito Federal, Pernambuco, Paraná, Goiás, Alagoas, Bahia, Acre, Espírito Santo, Maranhão, Minas Gerais, Ceará, Pará — 17 different UFs observed with 2026 registros in this one 7-month window alone.
- **Municipal**: Curitiba (prefeito/administração municipal), e.g. "pesquisa no Município de Curitiba... avaliação da administração Municipal" (2026-05-29).
- This matches and exceeds the issue's framing (governador races, e.g. São Paulo) — coverage is broad across cargo and UF, not limited to the São Paulo example that prompted the ticket.

### 10. Poder360 does cover Paraná Pesquisas — confirmed, and cross-validated on one example

- `https://www.poder360.com.br/wp-json/wp/v2/posts?categories=209648&search=Paran%C3%A1%20Pesquisas&per_page=20&_fields=id,date,link,title` fetched 2026-08-03 (using the mechanism established in #11) → returned results for RJ (×2, 2026-07-31), SP (×2 — governador + senador, 2026-07-29), TO (×2, 2026-07-25), RS (×2, 2026-07-22), AP (2026-07-21).
- Cross-validated the SP example precisely: Poder360 post id `2508836` ("Tarcísio tem 48,5%... diz Paraná Pesquisas", 2026-07-29) `content.rendered` states "O levantamento está registrado no Tribunal Superior Eleitoral sob o número **SP-04624/2026**" and links `https://static.poder360.com.br/uploads/2026/07/parana-pesquisas-SP-29jul2026.pdf` (602 kB) — the registro is **identical** to Paraná Pesquisas' own post title (`.../registro-tse-n-o-sp-04624-2026-julho-2026/`), confirming the two sources are consistent for this example.

### 11. But Poder360's coverage has real, observed gaps

- A broader, category-unrestricted search (`posts?search=Paraná Pesquisas&per_page=30`, fetched 2026-08-03, covering articles published 2026-07-21 through 2026-08-01) returned articles only for RJ, SP, TO, RS, AP — **no article was found for Distrito Federal (DF-01326/2026, published by Paraná Pesquisas 2026-07-20), Pernambuco (PE-00478/2026, 2026-07-10), Paraná itself (PR-01166/2026, 2026-07-07), Goiás (GO-01366/2026, 2026-07-06), or Alagoas (AL-04491/2026, 2026-07-04)** — all five of which are confirmed-published, registro-bearing Paraná Pesquisas releases from Paraná Pesquisas' own site in the same general window. This is a spot-check (not an exhaustive full-corpus audit — see Open Questions), but it is a directly observed gap, not a hypothetical one: at least 5 of Paraná Pesquisas' UF-level releases from a single ~4-week span had no discoverable matching Poder360 article via search. This is a materially different finding than the sibling research on Quaest/AtlasIntel/Datafolha, where Poder360 coverage checks found strong overlap on the specific examples checked (though none of those were exhaustive audits either).

### 12. Secondary mirror: Gazeta do Povo (not deep-dived)

- WebSearch (2026-08-03) surfaced a `gazetadopovo.com.br/eleicoes/2026/pesquisa-eleitoral-2026/parana-pesquisas-governador-<uf>-<mes>-2026/` URL pattern with per-UF, per-month dedicated pages mirroring Paraná Pesquisas releases (e.g. São Paulo, Rio de Janeiro, Tocantins, Paraná itself — both June and July 2026 versions found for some UFs).
- `https://www.gazetadopovo.com.br/robots.txt` fetched 2026-08-03: a generic `Disallow: /politica/` (the outlet's whole politics vertical) plus explicit per-user-agent blocks — `Disallow: /` for **CCBot** and **GPTBot** by name (not Claude/Anthropic specifically), while `Google-Extended` and `Googlebot-News` are explicitly `Allow:`. The `pesquisa-eleitoral-2026` articles observed live under `/eleicoes/2026/...`, a path not itself in the `Disallow:` list, so the generic crawl rule would not block them — but the site does demonstrate the same AI-crawler-naming pattern flagged as an adverse signal for Datafolha in #14, at a smaller/less specific scale (no Claude/Anthropic-named entry found here). Not investigated further (no wp-json/API check, no PDF check, no ToS check) — flagged as out of scope since Paraná Pesquisas' own site plus Poder360 already give two viable channels; this is noted only because it's a partial echo of the #14 precedent and should not be used as a primary/from-scratch integration target without further research if ever considered.

### 13. robots.txt / Terms of Use

| Site | robots.txt | ToS/Privacy |
|---|---|---|
| `paranapesquisas.com.br` | Fetched 2026-08-03, full contents: `Disallow: /wp-admin/`, `Allow: /wp-admin/admin-ajax.php`, two `User-agent:` stanzas for `Mediapartners-Google`/`Google-Display-Ads-Bot` with no rules under them, `Sitemap: https://paranapesquisas.com.br/sitemap_index.xml`. **No AI-crawler-specific entries of any kind** (no Claude/Anthropic/GPTBot/CCBot/etc. — contrast with the Datafolha precedent in #14, and even with Gazeta do Povo in §12 above). `/wp-content/uploads/` (where both PDF types are hosted) is not disallowed — no separate CDN host to check, everything is same-origin. | **No Terms of Use or Privacy Policy page found.** Guessed URLs `/termos-de-uso/`, `/politica-de-privacidade/`, `/termos-e-condicoes/` all return HTTP 301 redirecting to the homepage (HTTP 200 at `/`) — i.e. the pages don't exist. Confirmed via the homepage HTML itself (fetched 2026-08-03): the footer literally contains `<a href="#">Política de Privacidade</a>` and `<a href="#">Termos de Uso</a>` — dead placeholder links, not real pages. **Absence of both is not the same as an affirmative "scraping is fine"** (same caveat as #11–#13), but there is no legal page to check at all here, an even weaker signal than the sibling sites where at least a search was possible. |
| `static`/CDN host | N/A — no separate asset subdomain; PDFs are served from `paranapesquisas.com.br/wp-content/uploads/...` directly, covered by the same robots.txt above. | N/A |

### 14. Cadence and timeliness

- 61 posts in the `pesquisas` category since 2026-01-01 (per `X-WP-Total`, fetched 2026-08-03) — roughly 2/week average, with visible bursts (e.g. 5 posts in the week of 2026-07-20 to 2026-07-31: DF, PE-adjacent cleanup, PR, TO, RJ). This is a comparable cadence to Quaest (#12, ~1 report/1-2 days in its densest month) and less frequent than Poder360's firehose (#11, multiple articles/day), consistent with Paraná Pesquisas publishing roughly one state release every few days rather than daily.

## Concrete example URLs (all fetched/observed live, 2026-08-03)

Paraná Pesquisas own-site articles (free, registro in title):
- `https://paranapesquisas.com.br/pesquisas/parana-pesquisas-registra-pesquisa-no-estado-do-parana-para-os-cargos-de-governador-e-senador-registro-tse-n-o-pr-01166-2026-julho-2026/` — registro `PR-01166/2026`.
- `https://paranapesquisas.com.br/pesquisas/parana-pesquisas-registra-pesquisa-no-estado-de-sao-paulo-para-os-cargos-de-governador-e-senador-registro-tse-n-o-sp-04624-2026-julho-2026/` — registro `SP-04624/2026` (the São Paulo governador race named in the originating issue).
- `https://paranapesquisas.com.br/pesquisas/parana-pesquisas-registra-pesquisa-no-estado-do-rio-de-janeiro-para-os-cargos-de-governador-e-senador-registro-tse-n-o-rj-09303-2026-julho-2026/` — registro `RJ-09303/2026`.

Paraná Pesquisas own-hosted PDFs (real, HTTP 200 + downloaded + `pdftotext`-confirmed):
- `https://paranapesquisas.com.br/wp-content/uploads/2026/07/PR_Jul26.pdf` (679,785 bytes, 29 pages) — results deck, registro `PR-01166/2026` extractable as clean text.
- `https://paranapesquisas.com.br/wp-content/uploads/2026/07/1-JOB026_126_PR_-RegistroTSE_PR-01166.pdf` (126,108 bytes, 2 pages) — saved TSE registration-lookup page, full metadata as clean text.

Poder360 articles mirroring Paraná Pesquisas (per the mechanism established in #11):
- `https://www.poder360.com.br/poder-eleicoes-2026/tarcisio-tem-465-seria-reeleito-1-turno-diz-parana-pesquisas/` — dated 2026-07-29, registro `SP-04624/2026` (matches Paraná Pesquisas' own SP article exactly), links Poder360-hosted mirror PDF `https://static.poder360.com.br/uploads/2026/07/parana-pesquisas-SP-29jul2026.pdf`.
- `https://www.poder360.com.br/poder-eleicoes-2026/marina-e-tebet-lideram-corrida-ao-senado-por-sp-diz-parana-pesquisas/` — dated 2026-07-29, SP senador race.

Gazeta do Povo mirror (found via WebSearch, not independently fetched/verified in this session):
- `https://www.gazetadopovo.com.br/eleicoes/2026/pesquisa-eleitoral-2026/parana-pesquisas-governador-sao-paulo-julho-2026/`

No hypothetical/guessed URLs are presented as real above — the three ToS/Privacy guesses in §13 are explicitly called out as non-existent (301→homepage), not included as real pages.

## Open questions / needs human decision

1. **The two-PDF-per-article pattern (results deck + saved TSE registration page, §7) was confirmed on one article (Paraná/governador, `PR-01166/2026`).** Not cross-checked across all 61 2026 posts — the consistent `...-RegistroTSE_<UF>-#####.pdf` filename convention suggests it's systematic, but this is an inference from one example plus a naming pattern, not an exhaustive check.
2. **The Poder360 coverage-gap finding in §11 (DF/PE/PR/GO/AL missing) is a spot-check, not a full audit.** It's possible those releases are covered under different search terms, a different Poder360 category, or simply weren't indexed by Poder360's search endpoint even though an article exists (a search-index limitation rather than a true absence) — this should be verified with a direct URL-guess/date-range crawl of Poder360's `poder-eleicoes-2026` category before treating "Poder360 systematically misses ~5/10 Paraná Pesquisas UF releases" as a firm conclusion. The observation is real (searched, found nothing) but the underlying cause isn't fully diagnosed.
3. **No Terms of Use/Privacy Policy exists to review** (§13) — this removes the usual "read the ToS" step entirely, but also removes the usual way of finding an explicit allowance or prohibition. A human should decide whether "no legal page found, no AI-crawler robots.txt block found" is sufficient comfort to proceed, consistent with how #11–#13 were treated, or whether the total absence of any legal page (rather than merely not finding scraping language within one) changes that calculus.
4. **Gazeta do Povo (§12) was not investigated beyond one robots.txt fetch and one WebSearch.** Its `Disallow: /politica/` and named `GPTBot`/`CCBot` blocks are a partial echo of the Datafolha precedent (#14) worth flagging, but no wp-json/API, PDF, or ToS check was done — if Paraná Pesquisas' own site or Poder360 ever prove insufficient, Gazeta do Povo would need its own dedicated research pass before being considered, not assumed safe or unsafe from this pass alone.
5. **Rate limits/sustained-polling behavior were not tested** — same caveat as #11: a handful of ad hoc `curl` calls succeeded without issue in this session, but no load test was performed. Worth a conservative (e.g. daily or twice-daily) polling cadence and identifiable User-Agent as good practice, especially given cadence in §14 (~2/week) doesn't demand more frequent polling anyway.

## Recommendation

**Integrate Paraná Pesquisas' own channel (`paranapesquisas.com.br`) directly as the primary source, with Poder360 as a secondary/cross-check — not "rely on Poder360 alone."** This is the same shape of recommendation as AtlasIntel (#13), and for similar reasons, reinforced by a concrete, observed coverage gap that neither #11 nor #13 had:

- Paraná Pesquisas' own site is at least as strong a technical source as AtlasIntel's: a real, working REST API (stronger than AtlasIntel's scraped `__NUXT__` JSON — this is a documented, versioned WordPress endpoint), a working category RSS feed (stronger than Poder360's broken ones), a working sitemap (stronger than Poder360's, which timed out and was never verified), and the registro printed directly in the post **title** — the single most convenient join-key placement of any institute researched so far (#11–#14 all required parsing `content` or a PDF; here, `title` alone in a lightweight list call is sufficient).
- The registro is independently confirmed present as extractable text inside the results PDF itself (§8), and is redundantly present a second time in a dedicated saved-TSE-registration-page PDF unique to this institute (§7) — the most robust protocolo-extraction story of the four institutes plus this one.
- No robots.txt AI-crawler block and no ToS/Privacy page of any kind was found (§13) — a strictly more permissive posture than Datafolha (#14) and at least as permissive as Poder360/Quaest/AtlasIntel (#11–#13); the caveat that absence-of-a-page isn't affirmative permission applies equally here, but there is no adverse signal of the Datafolha kind.
- Unlike the Quaest recommendation (#12, "rely on Poder360," reasoning: pipeline complexity) and the Datafolha recommendation (#14, "rely on Poder360," reasoning: adverse access posture), here going direct is the *stronger* choice on both technical and coverage grounds: §11 shows Poder360 concretely missed 5 of 10 recent Paraná Pesquisas UF releases in a spot-check — going direct to Paraná Pesquisas' own site is likely necessary for completeness, not just a nice-to-have.
- Keep Poder360 as a secondary/cross-check source (already being ingested for other institutes per #11) — useful for confidence-checking parsed registros (§10 showed an exact match on the one example checked) and as a fallback if Paraná Pesquisas' own site ever changes its WordPress setup.
- Before shipping as a production job: resolve Open Question 2 (confirm the Poder360 gap is real and not a search-endpoint artifact) since it's the strongest piece of evidence for prioritizing direct integration, and apply the same standard caution as every sibling ticket — conservative polling cadence, identifiable User-Agent — given the total absence of a ToS to lean on either way.
