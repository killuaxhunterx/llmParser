# llmParser

Descobre pesquisas eleitorais registradas no TSE, extrai os números de intenção de voto a partir dos PDFs de resultado via LLM, faz o match de cada candidato contra o cadastro oficial do know-hyper-cube, e expõe o resultado para o co-politics2 via uma API HTTP.

O vocabulário de domínio (Pesquisa, Cargo, Quesito, Candidato, CandidatoMatch) está definido em [CONTEXT.md](CONTEXT.md) — leia primeiro se algum termo abaixo não for familiar. Decisões arquiteturais ficam em [docs/adr/](docs/adr/).

## Como funciona

Um scheduler (`src/scheduler.ts`) conduz dois jobs recorrentes, ambos iniciados a partir de `src/main.ts`:

1. **Pipeline diário** (`runDailyPipeline`, a cada 24h) — para o ciclo eleitoral atual:
   - Descobre pesquisas recém-registradas no TSE e as registra (`pending_result`).
   - Consulta cada adapter de fonte de resultado (veja abaixo) por resultados publicados e os associa a uma pesquisa registrada (`pending_extraction`).
   - Extrai toda pesquisa pendente de extração: baixa o PDF de resultado, filtra para as páginas relevantes, roda o conteúdo por um LLM (`OpenAiLlmExtractor`) para extrair os quesitos, e faz o match de cada nome de candidato extraído contra o cadastro do know-hyper-cube (`extracted`, ou `failed` com um motivo se alguma etapa falhar).
   - Também tenta novamente pesquisas anteriormente `failed`, e dá uma fatia limitada do backlog de backfill histórico sua vez assim que o trabalho do ciclo atual termina (veja `DEFAULT_BACKFILL_BATCH_SIZE`).
2. **Descoberta de backfill histórico** (`runHistoricalBackfillDiscovery`, semanal) — registra pesquisas de ciclos eleitorais mais antigos, que mudam bem menos que o ciclo atual.

Cada etapa é isolada (`isolatedStep`): uma falha em parte de uma execução (TSE fora do ar, um adapter indisponível, a extração de uma pesquisa dando erro) nunca aborta o resto daquela execução.

**Adapters de fonte de resultado** (`src/resultSources/`) — o site/API de cada instituto para resultados de pesquisa publicados, normalizados para um formato comum: `atlasintel`, `poder360`, `parana_pesquisas`, `ipsos_ipec`.

**Ciclo de vida do status da pesquisa**: `pending_result` → `pending_extraction` → `extracted` (ou `failed`, que pode ser reprocessada via `POST /pesquisas/:protocolo/retry`).

**Revisão de quesitos**: extrações abaixo do limiar de confiança são marcadas como `needs_review` em vez de publicadas automaticamente; candidatos que não puderam ser confiavelmente identificados são expostos separadamente para resolução manual (veja a API abaixo).

## Requisitos

- Node.js >= 20
- pnpm (`corepack enable` detecta a versão fixada em `package.json`)
- Docker (para uma instância local de Postgres)
- Acesso de leitura a um banco know-hyper-cube (para o match de candidatos contra `cubo_fato_candidato`) — não é provido pelo `docker-compose.yml` deste repositório; aponte `CUBO_DATABASE_URL` para uma instância existente
- Uma `OPENAI_API_KEY` se você quiser que a etapa de extração via LLM do pipeline diário realmente rode

## Rodando localmente

1. Copie o template de variáveis de ambiente e ajuste se necessário:

   ```sh
   cp .env.example .env
   ```

2. Suba um Postgres local:

   ```sh
   docker compose up -d
   ```

3. Instale as dependências e rode as migrations pendentes:

   ```sh
   pnpm install
   pnpm migration:run
   ```

4. Suba o serviço em modo watch:

   ```sh
   pnpm start:dev
   ```

   `GET /health` retorna `200 {"status":"ok"}` assim que o serviço consegue alcançar o banco. Essa é a única rota sem autenticação — todas as outras exigem a API key compartilhada (veja abaixo).

### Variáveis de ambiente

| Variável             | Finalidade                                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `PORT`                | Porta HTTP (padrão `3000`).                                                                                |
| `DATABASE_URL`        | O Postgres deste próprio serviço (corresponde ao `docker-compose.yml`).                                    |
| `CUBO_DATABASE_URL`   | Conexão somente leitura ao know-hyper-cube, para o match de candidatos (`src/candidatos/pgCandidatoMatcher.ts`). |
| `API_KEY`             | Segredo compartilhado com o qual o co-politics2 (e qualquer outro chamador) se autentica — `Authorization: Bearer <API_KEY>`. Obrigatória; o serviço recusa iniciar sem ela. |
| `OPENAI_API_KEY`      | Usada implicitamente pelo SDK da OpenAI na etapa de extração de PDF do pipeline diário (`OpenAiLlmExtractor`). |

## API

Todas as rotas abaixo (exceto `/health`) exigem `Authorization: Bearer <API_KEY>`.

| Método e rota                          | Finalidade                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| `GET /health`                           | Checagem de liveness/readiness, sem autenticação.                                          |
| `GET /pesquisas`                        | Lista pesquisas com seus quesitos. Filtros: `cargo`, `uf`, `from`/`to` (`YYYY-MM-DD`), `candidato_id`. |
| `GET /pesquisas/:protocolo`             | Uma única pesquisa pelo protocolo, com seus quesitos.                                      |
| `GET /pesquisas/failed`                 | Pesquisas cuja última tentativa de extração falhou, com o motivo da falha.                 |
| `POST /pesquisas/:protocolo/retry`      | Reseta uma pesquisa `failed` para `pending_extraction` para que a próxima execução agendada tente novamente mais cedo. |
| `GET /candidatos/:candidatoId/pesquisas`| A trajetória de um único candidato ao longo das pesquisas (quesitos filtrados para esse candidato). |
| `GET /quesitos/needs-review`            | Quesitos cuja confiança de extração ficou abaixo do limiar de publicação automática.        |
| `PATCH /quesitos/:id/correction`        | Aplica uma correção manual a um quesito e o marca como revisado.                           |
| `GET /quesitos/unresolved-candidato`    | Quesitos cujo candidato não pôde ser confiavelmente identificado contra o cadastro.         |
| `PATCH /quesitos/:id/candidato`         | Define manualmente o `candidatoId` resolvido de um quesito.                                |

Exemplo:

```sh
curl -H "Authorization: Bearer $API_KEY" http://localhost:3000/pesquisas?cargo=Governador&uf=SP
```

## Migrations

As migrations ficam em `src/db/migrations` e são gerenciadas pela CLI do TypeORM:

```sh
pnpm migration:generate src/db/migrations/<Name>   # gera a partir de mudanças nas entities
pnpm migration:run                                  # aplica as migrations pendentes
pnpm migration:revert                                # reverte a última migration
```

## Testes

```sh
pnpm test        # roda a suíte de testes
pnpm typecheck    # checa os tipos sem gerar output
```

Os testes rodam a aplicação contra um banco fake (veja `test/health.test.ts`) e não exigem Postgres nem uma `CUBO_DATABASE_URL`/`OPENAI_API_KEY` reais. As suítes são organizadas por área em `test/` (`auth`, `candidatos`, `llm`, `pesquisas`, `resultSources/<adapter>`, `tse`), espelhando `src/`.

O CI (`.github/workflows/ci.yml`) roda `pnpm typecheck`, `pnpm build` e `pnpm test` em todo push para `master` e em todo pull request.

## Build

```sh
pnpm build   # compila para dist/
pnpm start   # roda o serviço compilado (precisa de DATABASE_URL, CUBO_DATABASE_URL e API_KEY definidas)
```
