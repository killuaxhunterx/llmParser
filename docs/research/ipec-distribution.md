# IPEC (now Ipsos-Ipec) distribution channel(s) for new pesquisa results

**Summary:** IPEC's own branded domain, `ipec-inteligencia.com.br`, is **not usable at all** for automated access — every path tested (homepage, `/pesquisas/`, `/fique-por-dentro/`, even `/robots.txt` itself, even an old PDF under `/Repository/Files/`) returns an HTTP 403 behind a Cloudflare **managed bot challenge** (`cf-mitigated: challenge`), and Wayback Machine snapshots show this has been the case since at least March 2022 — it is not a recent or transient block. However, IPEC was acquired by Ipsos in 2023 and now operates as "Ipsos-Ipec"; its real, current, monitorable own-site channel is the parent company's global site, **`ipsos.com/pt-br`**, specifically the `/pt-br/topic/eleicoes` listing page plus the site's own paginated XML sitemap. That channel is not bot-blocked (robots.txt only disallows `PerplexityBot`), is actively updated through the current election cycle, and — confirmed by downloading and `pdftotext`-ing two real PDFs — carries the TSE registro/protocolo as clean extractable text in both the PDF and the article HTML. Poder360 also covers Ipsos-Ipec regularly and independently.

All findings below were gathered 2026-08-03 via WebSearch, WebFetch, `curl`, and `pdftotext` against the live sites.

## Findings

### 1. Real domain confirmed, but fully blocked: `ipec-inteligencia.com.br`

- WebSearch (2026-08-03) for "IPEC pesquisa eleitoral site oficial" returned `https://www.ipec-inteligencia.com.br/` directly, plus indexed sub-pages `/pesquisas/`, `/fique-por-dentro/`, and old dated PDFs under `/Repository/Files/<id>/<slug>.pdf` (e.g. 2022, 2024 releases) — confirming this is/was IPEC's real site and that it did have a "Pesquisas" listing page and a PDF repository.
- **Every path tested returns HTTP 403 via a Cloudflare "Just a moment..." managed challenge**, checked 2026-08-03 with `curl` (not just WebFetch): homepage `https://www.ipec-inteligencia.com.br/`, `https://ipec-inteligencia.com.br/robots.txt`, `https://www.ipec-inteligencia.com.br/robots.txt`, `https://www.ipec-inteligencia.com.br/pesquisas/`, `https://www.ipec-inteligencia.com.br/fique-por-dentro/`, and a real archived PDF URL `https://www.ipec-inteligencia.com.br/Repository/Files/2259/240305_ELEI%C3%87%C3%95ES_2024_VARGEM%20GRANDE%20PAULISTA%20-%20release.pdf`. All returned `HTTP/2 403` with header `cf-mitigated: challenge` and a JS/CAPTCHA challenge page body — no content, not even `robots.txt`, is reachable without solving the challenge.
- `WebFetch` on the homepage independently confirmed: "The server returned HTTP 403 Forbidden."
- **This block is long-standing, not new.** Wayback Machine CDX (`web.archive.org/cdx/search/cdx`, queried 2026-08-03) shows `/pesquisas/` returning HTTP 200 through late 2021, then flipping to `statuscode":"403"` starting with the `2022-03-31` snapshot and remaining 403 in the next captured snapshot (2022-04-12) — i.e., the Cloudflare challenge has been in front of this site for roughly four years, well before any "AI crawler" policy debate; it reads as general anti-scraping/anti-bot infrastructure, not an AI-specific block.
- No redirect to `ipsos.com` was observed (`curl -sIL`, 2026-08-03) — the domain still resolves and serves its own (challenge-gated) content; an earlier WebSearch-generated summary claiming the site "redirects to ipsos.com/pt-br" was **not corroborated** and should be treated as inaccurate.
- Because the challenge blocks *everything* including `robots.txt`, this site's crawl policy and ToS could not be evaluated at all — unlike Datafolha (#14), where `robots.txt` itself was reachable and named specific AI crawlers, here there is no way to even read the policy without a real browser solving a Cloudflare challenge (a materially harder floor than the CNT SPA case in #16, and arguably one where attempting to script past it raises its own access-control concerns).

### 2. IPEC was acquired by Ipsos — the live, current channel is `ipsos.com/pt-br`

- WebSearch (2026-08-03) confirms: Ipsos acquired Ipec in 2023 ("With the acquisition of Ipec, Ipsos strengthens its Public Affairs business and reinforces its position in Brazil" — `ipsos.com/en/acquisition-ipec-ipsos-strengthens-its-public-affairs-business-and-reinforces-its-position-brazil`). Current-cycle press coverage (Poder360, CartaCapital, CNN Brasil) consistently bylines polls as **"Ipsos-Ipec"**, not "IPEC" alone.
- `https://www.ipsos.com/pt-br/topic/eleicoes` — fetched 2026-08-03 (WebFetch). A real, current listing/archive page of Ipsos-Ipec's own poll/study write-ups, filterable by year (2015–2026 shown), with pagination. Top entries at fetch time: "disputa pelo governo do Ceará" dated `29.07.26`, an earlier round of the same race dated `03.06.26`, a party-identification study dated `19.03.26`, and government-approval studies from Dec 2025 — i.e. actively updated into the current election cycle, not a stale/archived page.
- Individual publication pages follow a flat slug pattern under `/pt-br/<slug>`, e.g. `https://www.ipsos.com/pt-br/disputa-pelo-governo-do-ceara-2026`, fetched (both WebFetch and raw `curl`) 2026-08-03 — HTTP 200, full article text, no paywall, no bot challenge of any kind (contrast with §1).

### 3. No RSS/JSON API, but a working, current, paginated XML sitemap

- `https://www.ipsos.com/sitemap.xml` fetched 2026-08-03 (`curl`, HTTP 200) — a `sitemapindex` of ~100+ per-locale sitemaps (one per Ipsos country/language site), including `https://www.ipsos.com/pt-br/sitemap.xml`.
- `https://www.ipsos.com/pt-br/sitemap.xml` fetched 2026-08-03 — itself another two-entry `sitemapindex`: `?page=1` (`lastmod` `2026-07-31T23:43Z`) and `?page=2` (same `lastmod`).
- `?page=1` fetched 2026-08-03: 1,000 `<url>` entries with per-URL `<lastmod>` timestamps. Confirmed **accurate and current**: the entry for `disputa-pelo-governo-do-ceara-2026` carries `<lastmod>2026-07-29T00:59Z</lastmod>`, matching that poll's real July 29, 2026 publication date established independently in §2/§5. `?page=2` (326 entries) contains mostly older content (`lastmod` clustering around Aug 2025). **This is a usable incremental-discovery primitive** — poll a "highest lastmod seen" watermark against `?page=1`, same shape as Poder360's `after=` parameter (#11) but sitemap-based like Paraná Pesquisas' secondary path (#15), not a REST API.
- No RSS/Atom feed was found referenced anywhere on the site. No dedicated JSON API endpoint was found (Ipsos's global site runs on Drupal, per `robots.txt` disallow patterns like `/core/`, `/profiles/` — no `/wp-json/`-equivalent).

### 4. TSE registro confirmed as clean extractable text — in both the PDF and the article HTML

- `https://www.ipsos.com/pt-br/disputa-pelo-governo-do-ceara-2026` (fetched 2026-08-03, WebFetch): article text states "Registrada no Tribunal Regional Eleitoral sob o protocolo Nº CE05739/2026" and "Tribunal Superior Eleitoral sob o protocolo Nº BR-07235/2026" directly in the page body.
- Extracted the two real PDF URLs from the raw HTML (`curl`, 2026-08-03): `https://www.ipsos.com/sites/default/files/ct/publication/documents/2026-07/26-059792%20Elei%C3%A7%C3%B5es%202026%20CE%20QT%20-%20Pesquisa%20Ipsos-Ipec_release.pdf` (438,835 bytes, 12 pages) and `.../Job_26_059792_Ceara_Relatorio_de_tabelas_Completo.pdf` (1,255,613 bytes). Both downloaded directly via `curl` with no login/redirect (HTTP 200, `content-type: application/pdf`).
- Ran `pdftotext -layout` on both (2026-08-03). Both are real, non-image text (465 and 3,171 lines respectively). `grep -inE "TSE|registrad|protocolo|CE-[0-9]{5}|BR-[0-9]{5}"` matched in both:
  - Release PDF, line 455–456: `Registro Eleitoral: Registrada no Tribunal Regional Eleitoral sob o protocolo Nº CE- 05739/2026 e no Tribunal Superior Eleitoral sob o protocolo Nº BR-07235/2026.`
  - Tabelas PDF, line 129–130: identical text.
  - **Conclusion: unlike Quaest (#12), Ipsos-Ipec's own PDFs carry the protocolo as directly greppable text**, in the same pattern as AtlasIntel (#13) and Paraná Pesquisas (#15).
- Nuance: an older Ipsos-Ipec national poll from Dec 2025 (`https://www.ipsos.com/pt-br/lula-lidera-hoje-todos-os-cenarios-testados-para-eleicoes-de-2026`, fetched 2026-08-03) has **no** registro number — consistent with the TSE's own rule (confirmed via WebSearch of `tse.jus.br` announcements) that mandatory registration for the 2026 cycle only began January 1, 2026; polls published before that date are legitimately unregistered, not a gap in this channel.

### 5. Cargo coverage

- **Presidential**: national vote-intention scenarios testing multiple candidates (`lula-lidera-hoje-todos-os-cenarios-testados-para-eleicoes-de-2026`, Dec 2025).
- **Gubernatorial**: state-level governor races, e.g. the Ceará race tracked across at least three rounds on `ipsos.com/pt-br` (Dec 2025, Jun 2026, Jul 2026 snapshots all present in the sitemap).
- **Attitudinal/non-electoral** (no TSE registro expected, confirmed by TSE's own scope): government approval tracking, party-identification studies, polarization-sentiment studies — these interleave with the electoral horse-race polls in the same `/topic/eleicoes` listing and same sitemap, so a downstream filter needs to distinguish "has a registro" (an actual pesquisa eleitoral) from "topically about politics but not a candidate poll."
- No Senate- or municipal-level Ipsos-Ipec poll was found in this pass; 2026 is a state/federal cycle (no municipal elections), so municipal coverage is not expected regardless.

### 6. Poder360 also covers Ipsos-Ipec, independently

- `https://www.poder360.com.br/wp-json/wp/v2/posts?categories=209648&search=Ipec&per_page=20&_fields=id,date,link,title` fetched 2026-08-03 (mechanism established in #11) → 20 results spanning Dec 2025–Jul 2026, including the same Ceará governor race (`lula-tem-54-e-venceria-no-1o-turno-no-ceara-diz-ipsos-ipec`, Jul 29 2026) and several approval/topical polls.
- Cross-checked the Ceará article: `https://www.poder360.com.br/wp-json/wp/v2/posts?slug=lula-tem-54-e-venceria-no-1o-turno-no-ceara-diz-ipsos-ipec` fetched 2026-08-03 → `content.rendered` contains registro `BR-07235/2026` (**identical** to the number extracted directly from Ipsos's own PDF in §4) and a PDF link `https://static.poder360.com.br/uploads/2026/07/Job_26_059792_Ceara_Relatorio_de_tabelas_Completo.pdf` (Poder360's own re-hosted mirror of the same tabelas PDF).
- One approval-tracking article (`aprovacao-de-lula-chega-a-44-segundo-pesquisa`, published 2026-06-23, survey fielded 13–17 Jun 2026) was fetched 2026-08-03 and confirmed to be an Ipsos-Ipec poll with a PDF link but **no** TSE registro — consistent with §4's finding that approval polls are outside the TSE registration requirement, not a Poder360-specific gap.
- Coverage was not exhaustively cross-referenced item-by-item against `ipsos.com/pt-br`'s own sitemap in this pass — see Open Questions.

### 7. Media partners: not exclusively Globo, and one partner site is itself bot-blocked

- WebSearch (2026-08-03) confirms O Globo remains an active media partner ("O Globo/Ipsos-Ipec" polls referenced in recent social posts), but CNN Brasil's own 2026 tracking product ("Índice CNN") appears to be sourced from a **different** institute, "Ipespe Analítica," not Ipsos-Ipec — an older (2022) CNN Brasil article about an "Ipec" poll was found, but it predates the Ipsos acquisition and is not evidence of an active 2026 partnership.
- `https://www.cartacapital.com.br/politica/a-disputa-pelo-governo-do-ceara-a-4-meses-da-eleicao-segundo-ipsos-ipec/` — WebFetch attempt (2026-08-03) returned **HTTP 403**; a direct `curl` of `cartacapital.com.br/robots.txt` also returned a Cloudflare "Just a moment..." managed-challenge page, the same signature as `ipec-inteligencia.com.br` in §1. CartaCapital does republish Ipsos-Ipec results (confirmed via WebSearch result titles) but is not usable as an automated channel either.

## robots.txt / Terms of Use summary

| Site | robots.txt | ToS/Privacy |
|---|---|---|
| `ipec-inteligencia.com.br` (IPEC's own branded domain) | **Could not be read at all** — `curl` to `/robots.txt` on both `www.` and bare domain returns HTTP 403 with a Cloudflare managed-challenge page instead of the file, checked 2026-08-03. Wayback CDX shows this block dates to at least March 2022. | Not reachable — the entire domain is behind the same challenge (§1). |
| `ipsos.com` / `ipsos.com/pt-br` (current Ipsos-Ipec channel) | Fetched 2026-08-03, HTTP 200, plain text. Only rule under "Manage AI Crawlers": `User-agent: PerplexityBot / Disallow: /`. No entry for GPTBot, CCBot, ClaudeBot/anthropic-ai, Google-Extended, Bytespider, or any other named AI crawler. Default rules disallow only CMS/admin paths (`/core/`, `/profiles/`, `/admin/`, `/search/`, login/register paths) — nothing blocks `/pt-br/`, `/pt-br/topic/eleicoes`, `/sites/default/files/` (PDF host), or `/sitemap.xml`. `Sitemap: https://www.ipsos.com/sitemap.xml` is declared. | `https://www.ipsos.com/pt-br/termos-legais` fetched 2026-08-03 — no clause found addressing automated access, scraping, crawlers, bots, or data mining (WebFetch-summarized read, not exhaustive line-by-line). |
| `cartacapital.com.br` (secondary media partner) | Same Cloudflare managed-challenge block as §1 — `curl` to `/robots.txt` returns HTTP 403 challenge page, checked 2026-08-03. | Not reachable. |
| `cnnbrasil.com.br` (occasional/historical media partner) | Fetched 2026-08-03, HTTP 200. Disallows `/wp-admin/`, `/wp-json/` (notably — REST API itself is disallowed, unlike Poder360/Quaest/Paraná), `/wp-includes/`, `/_next/` (except static), search/order query strings, `/author/`. No AI-crawler-specific entries. Not investigated further as a channel since it is not confirmed to be Ipsos-Ipec's current primary media partner (§7). | Not checked — not pursued as a primary channel. |

## Concrete example URLs (all fetched/observed live, 2026-08-03)

Ipsos-Ipec's own site:
- `https://www.ipsos.com/pt-br/topic/eleicoes` — listing/archive page, filterable by year.
- `https://www.ipsos.com/pt-br/disputa-pelo-governo-do-ceara-2026` — article, registros CE-05739/2026 and BR-07235/2026 in page text.
- `https://www.ipsos.com/pt-br/lula-lidera-hoje-todos-os-cenarios-testados-para-eleicoes-de-2026` — national presidential-scenario poll (Dec 2025, pre-mandatory-registration, no registro).
- `https://www.ipsos.com/sitemap.xml`, `https://www.ipsos.com/pt-br/sitemap.xml`, `https://www.ipsos.com/pt-br/sitemap.xml?page=1` — working sitemap chain.

Ipsos-Ipec PDFs (real, verified via HTTP 200 + downloaded + text-extracted):
- `https://www.ipsos.com/sites/default/files/ct/publication/documents/2026-07/26-059792%20Elei%C3%A7%C3%B5es%202026%20CE%20QT%20-%20Pesquisa%20Ipsos-Ipec_release.pdf` — registro `CE-05739/2026` / `BR-07235/2026` extracted.
- `https://www.ipsos.com/sites/default/files/ct/publication/documents/2026-07/Job_26_059792_Ceara_Relatorio_de_tabelas_Completo.pdf` — same registros extracted.

IPEC's own (blocked) domain — real URLs that exist per search-engine indexing but return HTTP 403 to automated fetches:
- `https://www.ipec-inteligencia.com.br/pesquisas/`
- `https://www.ipec-inteligencia.com.br/Repository/Files/2259/240305_ELEI%C3%87%C3%95ES_2024_VARGEM%20GRANDE%20PAULISTA%20-%20release.pdf`

Poder360 mirror (cross-referenced, per #11's established mechanism):
- `https://www.poder360.com.br/poder-eleicoes-2026/lula-tem-54-e-venceria-no-1o-turno-no-ceara-diz-ipsos-ipec/` — registro `BR-07235/2026` (matches Ipsos's own PDF), PDF re-hosted at `https://static.poder360.com.br/uploads/2026/07/Job_26_059792_Ceara_Relatorio_de_tabelas_Completo.pdf`.

No hypothetical/guessed URLs are included above — everything listed was independently fetched and its HTTP status/content observed.

## Open questions / needs human decision

1. **`ipec-inteligencia.com.br`'s crawl/ToS policy is fundamentally unknowable by automated means** — the Cloudflare challenge blocks even `robots.txt`. A human should decide whether it's worth manually solving the challenge in a real browser to at least read the policy, or whether the domain should simply be written off (this research's recommendation assumes the latter, since `ipsos.com/pt-br` supersedes it functionally).
2. **Coverage overlap between `ipsos.com/pt-br`'s own sitemap and Poder360's `poder-pesquisas` category was not exhaustively cross-referenced** — §6 confirms both channels carry at least the same Ceará poll, but not whether one has releases the other lacks, the way #15 quantified for Paraná Pesquisas. Worth a follow-up diff before finalizing polling frequency/priority.
3. **Whether `ipsos.com/pt-br/topic/eleicoes`'s pagination/year-filter fully enumerates Ipsos-Ipec's historical Brazil electoral output, or only recent items**, was not tested to exhaustion (only the first page/most-recent items were inspected).
4. **CartaCapital being behind the same Cloudflare-challenge signature as `ipec-inteligencia.com.br`** is a minor curiosity (both may share a CDN/security vendor or WAF template) but wasn't investigated further since neither is being recommended as a channel.
5. **The CNN Brasil / "Ipespe Analítica" finding in §7 is based on a single WebSearch result summary, not a directly fetched primary source** — worth a human double-check if CNN Brasil is ever considered as a future channel, since it appears CNN's current election-tracking product may not actually be Ipsos-Ipec data.

## Recommendation

**Own channel — `ipsos.com/pt-br` — as primary, with Poder360 as a supplementary/cross-check source. Do not attempt `ipec-inteligencia.com.br`.**

Reasoning:

- IPEC's originally-expected domain is a dead end for automated ingestion: a full-domain Cloudflare managed-bot-challenge has fronted every path (including `robots.txt`) since at least 2022 — this is a harder, more deliberate technical floor than either Datafolha's named-crawler `robots.txt` block (#14, still readable, still allows non-named bots) or CNT's client-rendered SPA (#16, at least theoretically scrapable with a headless browser). There is no reasonable automated path in here.
- The 2023 Ipsos acquisition changed the effective "own channel" for this institute: `ipsos.com/pt-br` is real, current (updated through Jul 31, 2026 per its own sitemap `lastmod`), not bot-blocked (`robots.txt` only disallows `PerplexityBot`), and exposes a genuine incremental-discovery primitive (the paginated sitemap's per-URL `lastmod`, cross-checked accurate against a known publication date).
- Its PDFs carry the TSE registro as clean, `pdftotext`-extractable text — confirmed on two independently downloaded files — putting it in the same "easy" category as AtlasIntel (#13) and Paraná Pesquisas (#15), not the "must scrape the HTML instead" category of Quaest (#12).
- Poder360 independently covers Ipsos-Ipec polls with matching registro numbers, so it remains valuable as a cross-validation/redundancy source and as a catch-all in case `ipsos.com/pt-br`'s listing ever misses an item — the same hybrid shape recommended for AtlasIntel — but building the primary ingester against Ipsos's own site is justified given it is a clean, stable, unblocked source with a real incremental-polling mechanism, unlike the Datafolha/CNT cases where "rely on Poder360 only" was the right call due to an adverse or absent direct-access floor.
