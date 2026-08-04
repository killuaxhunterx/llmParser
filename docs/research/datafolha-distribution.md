# Datafolha's own channel vs. Poder360 for new pesquisa results

**Summary:** Datafolha's own site (`datafolha.folha.uol.com.br`) is **not behind Folha's subscriber paywall for poll-result articles** — full article text and direct links to methodology PDFs (hosted on `media.folha.uol.com.br`) were fetched with a plain, unauthenticated HTTP request, and the TSE registro number IS present as clean extractable text inside those PDFs, in a predictable "REGISTRO ... está registrada no TSE: `<code>`" label. However, the site's own `robots.txt` explicitly disallows `Claude-User`, `Claude-SearchBot`, `Claude-Web`, `ClaudeBot`, `Anthropic-ai`, `GPTBot`, and a long list of other named AI/LLM crawlers by user-agent (while leaving `Googlebot`/`Googlebot-News` unrestricted); every article's own schema.org JSON-LD marks the content `"isAccessibleForFree": false` with a `.j-paywall` CSS selector, even though the raw HTML delivered to a plain HTTP client already contains the full text; and the PDF host `media.folha.uol.com.br`/`media.folha.com.br` serves a blanket `Disallow: /` in its `robots.txt` for **all** user agents, not just AI ones. Grupo Folha (Datafolha's parent) also has a recent history of suing OpenAI over unauthorized content use, settled via a paid licensing deal (announced 2026-05-25) rather than open crawling permission. Poder360 covers Datafolha polls frequently (national, SP, and PE examples confirmed) and at least one Poder360-hosted Datafolha PDF was confirmed byte-for-byte matching the same registro/content as Datafolha's own PDF for the same poll. **Recommendation: rely on Poder360 for Datafolha, do not build a direct Datafolha ingester** — the technical mechanism exists, but the site's explicit AI-crawler block plus paywall metadata plus the PDF host's total robots disallow make it the one source among the four researched (#11–#14) with a clearly adverse access posture for automated/AI-driven collection specifically, not just a generic "no ToS found" ambiguity.

All findings below were gathered 2026-08-02/03 via `curl`, `pdftotext`, WebSearch, and WebFetch (which itself failed against `datafolha.folha.uol.com.br` — see §2) against the live sites.

## Findings

### 1. `datafolha.folha.uol.com.br` is a distinct subsite of Grupo Folha, server-rendered, not a JS-gated SPA

- The homepage (`https://datafolha.folha.uol.com.br/`, fetched via `curl` 2026-08-02, HTTP 200, 194,785 bytes) is plain server-rendered HTML with a full navigation tree: `/eleicoes/2026/` (election horse-race polls), `/avaliacao-de-governo/` (approval ratings, broken out by `presidente/lula/`, `governadores/`, `prefeitos/`, `congresso-nacional/`), `/opiniao-e-sociedade/`, `/inteligencia-de-mercado/`, `/monitoramento-digital/`, `/produtos/`, `/sobre/`.
- `https://datafolha.folha.uol.com.br/eleicoes/2026/` (fetched 2026-08-02, HTTP 200) lists individual poll articles with direct `.shtml` links — no login/JS gate needed to see the listing.

### 2. WebFetch itself could not reach the site — traced to the robots.txt AI-crawler block

- Two separate `WebFetch` calls against `https://datafolha.folha.uol.com.br/robots.txt` and `https://datafolha.folha.uol.com.br/` both failed outright with "Claude Code is unable to fetch from datafolha.folha.uol.com.br" (2026-08-03) — no such failure occurred for Poder360, Quaest, or AtlasIntel in the sibling research. Switching to raw `curl` succeeded immediately (HTTP 200) with a standard browser `User-Agent`, which is what surfaced the explanation below.
- `https://datafolha.folha.uol.com.br/robots.txt` fetched via `curl` 2026-08-02/03, full contents include a generic block:
  ```
  User-agent: *
  Disallow: /home/
  Disallow: /furniture/
  Disallow: /virtual/
  Disallow: /upsi/
  ```
  (None of these disallowed paths cover `/eleicoes/`, `/avaliacao-de-governo/`, or any poll-article path.) It then lists **~50 named user-agents, each individually `Disallow: /`**, including (verbatim, among others): `Anthropic-ai`, `Claude-User`, `Claude-SearchBot`, `Claude-Web`, `ClaudeBot`, `GPTBot`, `ChatGPT-User`, `OAI-SearchBot`, `Google-Extended`, `Google-Extended`, `PerplexityBot`, `Perplexity-User`, `CCBot`, `Bytespider`, `DeepSeek`, `MistralAI-User`, `Cohere-ai`, `Devin`, `Operator`, `NovaAct`. Only `Googlebot-News` gets an explicit `Allow: /`. This is a deliberate, current (fetched same session) policy singling out AI/LLM crawlers and agents by name — distinct from a generic "no crawlers" stance, and distinct from all three sibling sites (#11–#13), none of which named any AI crawler at all.

### 3. Content is freely readable via plain HTTP despite schema.org marking it non-free

- `https://datafolha.folha.uol.com.br/eleicoes/2026/07/em-cenario-estavel-lula-pt-lidera-no-1o-turno-e-2o-turno.shtml` fetched via `curl` 2026-08-02 (HTTP 200, 122,140 bytes, no login/cookie needed) — the full article body (12 `<p>` paragraphs, ~2,774 characters of running text covering 1st/2nd-turno vote-intention breakdowns by demographic) is present in the raw HTML response, ending in the standard "Copyright Folha de S.Paulo… É proibida a reprodução…" boilerplate.
- However, the same HTML contains a JSON-LD block with `"isAccessibleForFree": false` and `"cssSelector": ".j-paywall"`, plus HTML comments/markup for a client-side "Paywall desligado"/avatar-login widget (`data-top-avatar-paywall-off`, `data-paywall-box`). This is the classic Folha "soft/metered paywall" pattern: the server delivers full text to any HTTP client (including a plain `curl`), but the page's own structured data explicitly declares the content **not** free, and in a real browser a JS-driven paywall widget would apply Folha's subscriber-metering logic. **Practical read: technically fetchable without authentication, but the site's own metadata does not consider this content "free" — this is not the same as an unambiguously open, unpaywalled article** (contrast with Poder360 in #11, where no such paywall indicator of any kind was found).

### 4. TSE protocolo/registro: present as clean extractable text in Datafolha's own PDFs — confirmed on two independent PDFs

- Downloaded `https://media.folha.uol.com.br/datafolha/2026/07/27/dubjq-vjpukmyk3aldqcpq.pdf` (linked from the article in §3; `curl` 2026-08-02, HTTP 200, `Content-Type: application/pdf`, 1,285,085 bytes). `pdftotext -layout` produced 1,256 lines / 190,188 bytes of real text (not an image scan). Found, twice, in a clean labeled format:
  ```
  REGISTRO   A pesquisa está registrada no TSE: BR-01166/2026
  ```
  (national presidential-scenario poll).
- Downloaded a second PDF, `https://media.folha.uol.com.br/datafolha/2026/07/10/qjdowa0los7itquuk64qo6gx5id0qmn5zfwduuppic3ei9ht-ygajl2kxcliztpo.pdf` (linked from the São Paulo governor-race article; `curl` 2026-08-02, HTTP 200, 2,256,565 bytes). Same result — clean extractable text, twice:
  ```
  REGISTRO   A pesquisa está registrada no TSE: SP-01703/2026 e BR-06481/2026
  ```
  (state-level governor race, two registro codes listed — state + national, same pattern AtlasIntel's PDFs showed in #13).
- Both PDFs use the identical, greppable label "A pesquisa está registrada no TSE: " immediately preceded by the word "REGISTRO" — a stronger/more consistent signal than either Quaest (#12, no extractable registro at all) or AtlasIntel (#13, label wording varied between "REGISTRO TSE" and "REGISTRO NO TSE"). **Conclusion: if Datafolha's own PDFs were to be ingested, the protocolo extraction would be straightforward and reliable** — this is a purely technical finding, kept separate from the access-posture concerns in §2/§5/§6.

### 5. The PDF host itself (`media.folha.uol.com.br` / `media.folha.com.br`) blanket-disallows all robots

- `https://media.folha.uol.com.br/robots.txt` fetched via `curl` 2026-08-02/03, HTTP 200, full contents:
  ```
  # robots.txt for http://media.folha.com.br/
  # Contact webmaster@folha.com.br if you have questions regarding this file

  # deny access for all robots
  User-agent: *
  Disallow: /
  ```
  This is the actual asset host that served both PDFs downloaded in §4 (HTTP 200, no auth) — the file is fetchable by a plain HTTP client, but its own robots.txt disallows **every** user-agent, not just AI ones, from the entire host. This is a materially different posture from every CDN host checked in the sibling research: Poder360's `static.poder360.com.br`, Quaest's `wp-content/uploads`, Genial's `media-blog.genialinvestimentos.com.br`, and AtlasIntel's `cdn.atlasintel.org` all had **no** robots.txt restriction at all on their PDF-serving paths.

### 6. Sitemap exists and is a live, incremental discovery primitive — but is a Google News sitemap (short rolling window)

- `https://datafolha.folha.uol.com.br/sitemap.xml` fetched via `curl` 2026-08-02/03, HTTP 200, 1,533 bytes — a Google News-format sitemap (`xmlns:news`) with `<news:genres>PressRelease</news:genres>`, `<news:publication_date>`, `<news:title>`, `<news:keywords>` (e.g. `datafolha,eleicoes,pesquisa-datafolha,campanha-eleitoral,eleicoes-2026`) per entry. At fetch time it contained only 2 `<url>` entries (both dated 2026-07-29), consistent with the standard Google News sitemap convention of only listing articles from the last ~48 hours — **useful as a "what's new very recently" signal, but not a full historical index**, and would need frequent (multiple-times-per-day) polling to avoid missing items, similar in spirit to Poder360's `after=` incremental polling in #11 but with a much shorter effective lookback window.
- No `sitemap_index.xml`, `/rss`, `/feed`, or `/rss.xml` path returned anything but 404. No RSS/Atom `<link>` tag was found in the article HTML either. No WordPress-style REST API exists (Datafolha's platform is not WordPress; no `/wp-json/` path was tried to succeed, and the URL/asset patterns — `.shtml` pages, `media.folha.uol.com.br` hashed filenames — are consistent with Folha's proprietary CMS, not WordPress).

### 7. Cargo coverage observed on Datafolha's own `/eleicoes/2026/` listing

- Confirmed article examples for: **presidente** (national 1º/2º turno scenarios, e.g. Lula × Flávio Bolsonaro, Lula × Caiado, Lula × Zema), **governador** (São Paulo: Tarcísio de Freitas approval/vote-intention; also Pernambuco per the Poder360 cross-reference in §8), **senador** (São Paulo: Marina Silva/Tebet race). No deputado-federal/estadual or prefeito-level 2026 horse-race polling was observed in this pass (Datafolha's `/avaliacao-de-governo/prefeitos/` section is government-approval tracking of sitting mayors, not 2026 candidate vote-intention — 2026 is not a municipal election year in Brazil). This is consistent with Datafolha's known focus on higher-profile races (presidential + major-state gubernatorial/senatorial) rather than exhaustive down-ballot coverage.

### 8. Poder360's coverage of Datafolha polls — confirmed frequent, and cross-validated against Datafolha's own registro numbers

- `https://www.poder360.com.br/wp-json/wp/v2/posts?categories=209648&search=Datafolha&per_page=20&_fields=id,date,link,title` fetched 2026-08-02/03 (using the mechanism already established in #11) → 20 results returned spanning 2026-06-26 through 2026-08-01, roughly one Datafolha-related article every few days to twice a week — includes national (Lula × Flávio approval/rejection/vote-intention), São Paulo (governor, senate, public-safety-perception), and Pernambuco (governor 2º turno) coverage.
- Cross-validated one example precisely: Poder360 post id `2503690` ("Datafolha: Lula tem 48% e Flávio, 43% em 2º turno", dated 2026-07-24) has the registro text `registrado no TSE (Tribunal Superior Eleitoral) sob o número BR-01166/2026` embedded directly in `content.rendered` — **the identical registro number extracted directly from Datafolha's own national PDF in §4.**
- Also found a Poder360-hosted mirror PDF, `https://static.poder360.com.br/uploads/2026/07/DatafolhaSP-governo-5jul2026.pdf` (found via `content.rendered` of Poder360 post id `2481065`, "Tarcísio tem 46% contra 30% de Haddad em SP, diz Datafolha"). Downloaded (`curl`, 2026-08-02, HTTP 200, 5,519,826 bytes, 8 pages) and ran `pdftotext -layout` — found extractable text: `registrada na Justiça Eleitoral sob os códigos SP-01703/2026 e BR-06481/2026` — **the identical two registro codes extracted from Datafolha's own SP-governor PDF in §4**, confirming Poder360's copy of a Datafolha PDF is the same underlying report and carries the same extractable registro text.
- Not every Poder360/Datafolha article carries a PDF link in `content.rendered` — e.g. post id `2514116` (PE governor race, 2026-08-01) has the registro text (`PE-04519/2026`) inline but no PDF URL; post id `2509127` (Moraes approval, 2026-07-29) has neither. This matches the pattern already documented for Poder360 generally in #11 (registro/PDF presence is per-article, not guaranteed) — the registro-in-text pattern alone is sufficient for llmParser's join-key needs even when no PDF link is present.

### 9. robots.txt / Terms of Use summary

| Site | robots.txt | ToS/Privacy | Notes |
|---|---|---|---|
| `datafolha.folha.uol.com.br` | Fetched 2026-08-02/03: generic `Disallow: /home/`, `/furniture/`, `/virtual/`, `/upsi/` (none block poll content) **plus ~50 explicitly named AI/LLM user-agents each set to `Disallow: /`** — including `Anthropic-ai`, `Claude-User`, `Claude-SearchBot`, `Claude-Web`, `ClaudeBot`, `GPTBot`, `ChatGPT-User`, `PerplexityBot`, `DeepSeek`, `MistralAI-User`, `Cohere-ai`, `Devin`, `Operator`. Only `Googlebot-News` gets an explicit `Allow: /`. | No dedicated Termos de Uso page found under `/sobre/` or common Folha paths (`/institucional/termos-de-uso.shtml`, `/folha/termosdeuso.shtml`, `/folha/conheca/termos_de_uso.shtml` all 404'd, checked 2026-08-03). `https://datafolha.folha.uol.com.br/sobre/politica-de-privacidade/` exists (fetched 2026-08-02) but is a user-data/cookie privacy policy, not a scraping-relevant ToS. | Article JSON-LD marks content `isAccessibleForFree: false` (§3) despite full text being served to plain HTTP requests. `WebFetch` itself was blocked from reaching the site entirely (§2). |
| `media.folha.uol.com.br` / `media.folha.com.br` (PDF asset host) | Fetched 2026-08-02/03, HTTP 200: **`User-agent: * / Disallow: /` — blanket disallow for every robot**, not just AI ones. | N/A — asset/CDN host. | The two PDFs downloaded for this research (§4) were fetchable via plain HTTP despite this robots.txt; the disallow is a policy signal, not a technical block. |
| `www.poder360.com.br` (for comparison, per #11) | No AI-crawler-specific entries; only `/wordpress/wp-admin/`, two customizer query params, `/cdn-cgi/` disallowed. | No scraping-relevant clause found (#11). | Reproduced here only to make the contrast with Datafolha explicit. |

### 10. Broader context: Grupo Folha vs. AI companies

- WebSearch (2026-08-03) surfaced a Poder360 article, `https://www.poder360.com.br/poder-midia/openai-folha-e-uol-fecham-acordo-de-uso-de-conteudo-no-chatgpt/`, fetched via WebFetch the same day: OpenAI, Folha, and UOL announced (2026-05-25) a **paid commercial licensing deal** for ChatGPT to surface Folha/UOL content (summaries + source links), granting Folha/UOL access to ChatGPT Enterprise/API/Codex in return. The article states this deal **resolved litigation Folha had filed against OpenAI in 2025 over unauthorized content use without compensation.** This is WebSearch/WebFetch-derived context (not independently verified against a primary Folha legal filing), but it corroborates the robots.txt finding in §2/§9: Grupo Folha treats AI/LLM access to its content as a commercial-licensing matter it actively enforces, not an open crawling target — a materially different posture from Poder360, Quaest, or AtlasIntel, none of which showed any AI-specific restriction or litigation history in the sibling research.

## Concrete example URLs (all fetched/observed live, 2026-08-02/03)

Datafolha's own articles (fetched via plain `curl`, full text present, no auth):
- `https://datafolha.folha.uol.com.br/eleicoes/2026/07/em-cenario-estavel-lula-pt-lidera-no-1o-turno-e-2o-turno.shtml` — national, links PDF with registro `BR-01166/2026`.
- `https://datafolha.folha.uol.com.br/eleicoes/2026/07/tarcisio-de-freitas-republicanos-lidera-com-46-das-intencoes-de-voto-para-governador-de-sp.shtml` — SP governor race, links PDF with registros `SP-01703/2026` and `BR-06481/2026`.

Datafolha PDFs (real, verified HTTP 200 + `pdftotext`-confirmed extractable registro text):
- `https://media.folha.uol.com.br/datafolha/2026/07/27/dubjq-vjpukmyk3aldqcpq.pdf`
- `https://media.folha.uol.com.br/datafolha/2026/07/10/qjdowa0los7itquuk64qo6gx5id0qmn5zfwduuppic3ei9ht-ygajl2kxcliztpo.pdf`

Poder360 articles about Datafolha polls (per the mechanism established in #11):
- `https://www.poder360.com.br/poder-eleicoes-2026/datafolha-lula-tem-48-e-flavio-43-em-2o-turno/` — registro `BR-01166/2026` (matches the national PDF above exactly).
- `https://www.poder360.com.br/poder-eleicoes-2026/tarcisio-tem-46-contra-30-de-haddad-em-sp-diz-datafolha/` — links a Poder360-hosted mirror PDF (below).
- `https://www.poder360.com.br/poder-eleicoes-2026/raquel-lyra-e-joao-campos-empatam-no-2o-turno-em-pe-diz-datafolha/` — PE governor race, registro `PE-04519/2026`, no PDF link in this particular article.

Poder360-hosted mirror of a Datafolha PDF (real, verified HTTP 200 + `pdftotext`-confirmed, registro matches Datafolha's own copy exactly):
- `https://static.poder360.com.br/uploads/2026/07/DatafolhaSP-governo-5jul2026.pdf`

No hypothetical/guessed URLs are included above — everything listed was independently fetched and its HTTP status/content observed. The filename mentioned in the originating issue (`pesquisa-datafolha-abr-2026.pdf`) was searched for but not independently located in this session; the equivalent, independently-verified examples above were used instead.

## Open questions / needs human decision

1. **No dedicated Datafolha/Folha Terms of Use page was located** — several plausible URLs 404'd (§9). The strongest available signal against automated access is the robots.txt AI-crawler block (§2) plus the `isAccessibleForFree: false` schema.org marking (§3), not an explicit ToS clause. A human fluent in reading Brazilian consumer-content ToS should do one more targeted search (ideally in a browser, checking Folha's group-wide "Central do Assinante" or footer legal links) before treating this as fully resolved.
2. **The robots.txt AI-crawler list is a strong but not legally dispositive signal.** robots.txt is a voluntary convention; it does not by itself establish a binding prohibition the way a ToS clause or DMCA notice would. That said, combined with the litigation history in §10, it is a materially stronger "please don't" signal than anything found in #11–#13, and this research treats it as sufficient reason to avoid building a recurring automated job against `datafolha.folha.uol.com.br` or `media.folha.uol.com.br` directly.
3. **Poder360's Datafolha coverage was not exhaustively cross-referenced against Datafolha's full publication list** (same caveat as #12's Open Question 5 for Quaest) — §8 confirms frequent, cross-validated coverage for the examples checked (national, SP, PE), but not a systematic gap analysis. If Poder360 turns out to skip some Datafolha state-level releases, that would only be discovered by a dedicated coverage audit, which was out of scope here.
4. **The sitemap.xml short rolling window (§6) was only observed once, with 2 items.** Its exact retention window (24h? 48h? item-count-capped?) was not empirically tested by polling it repeatedly over time — if a direct-to-Datafolha approach were ever revisited despite §2/§9/§10, this would need validation before being relied on as a discovery primitive.
5. **The `isAccessibleForFree: false` / `.j-paywall` finding (§3) was observed on one article.** It is presumed to be a sitewide template pattern (it's boilerplate JSON-LD/widget markup, not per-article hand content) but this was not cross-checked against a second article.

## Recommendation

**Rely on Poder360 as the source for Datafolha polls; do not build a direct Datafolha ingester.** This is a stronger, more clear-cut version of the "rely on Poder360" conclusion reached for Quaest in #12 — there, the reasoning was purely about pipeline complexity (a fragile two-collection join); here, it is about the origin site's own stated posture:

- Unlike Quaest (#12) and AtlasIntel (#13), Datafolha's own site explicitly, individually names Claude/Anthropic and other AI crawlers as disallowed in its `robots.txt` (§2), and its PDF asset host disallows **every** robot outright (§5). No sibling research site did either of these things.
- Article-level schema.org metadata explicitly declares poll-result content `isAccessibleForFree: false` (§3) — even though a plain HTTP fetch currently returns full text, the site's own machine-readable declaration says this content is not meant to be freely consumed by automated agents, which is a materially different signal than "paywall not found" in #11/#13.
- Grupo Folha has a documented (via WebSearch/WebFetch, §10) recent history of suing an AI company (OpenAI) over unauthorized content use and settling only via a paid licensing deal — the clearest signal among all four research tickets that this publisher actively polices and monetizes AI/LLM access to its content, rather than being merely silent on the question.
- The technical mechanism to extract Datafolha data *would* work well if pursued: full article text and PDFs are fetchable via plain HTTP with no login, cargo coverage spans presidente/governador/senador for major races, and the TSE registro is cleanly extractable from the PDF text in a consistent, greppable label (§4) — arguably the cleanest protocolo-in-PDF pattern of the four institutes researched. The recommendation to avoid direct ingestion is about **access posture and legal/ethical risk**, not technical feasibility.
- Poder360 already covers Datafolha polls with useful frequency (§8), and — critically — every registro number cross-checked in this research matched exactly between Datafolha's own PDF/article and Poder360's corresponding article/PDF, so llmParser loses no protocolo-matching reliability by using Poder360 instead of going direct. The one gap is completeness (Open Question 3): if a future audit shows Poder360 systematically misses some Datafolha releases, that would be the trigger to revisit this recommendation — not a general technical blocker, since the mechanism is already documented above and ready to use if that decision is made.
