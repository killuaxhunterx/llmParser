# llmParser

Ingests TSE-registered election polls (pesquisas), extracts their voting-intention questions (quesitos) from result PDFs via LLM, and matches each extracted candidato name against know-hyper-cube's official candidate registry.

## Language

**Pesquisa**:
A registered election poll, sourced from TSE. Registered against one or more Cargos at once — a single pesquisa can cover a joint race (e.g. a poll measuring both the gubernatorial and senatorial contest together).
_Avoid_: Poll, survey (as a standalone term — always "pesquisa" in code and discussion)

**Cargo**:
A single elected position/race (e.g. Governador, Senador, Deputado Federal). A Candidato always runs for exactly one Cargo within a given Uf and Ano — this is a legal constraint of Brazilian electoral registration, not just a data convention. A Pesquisa's Cargos field is a set because the poll can span multiple races; a Candidato's cargo is always singular.

**Quesito**:
A single voting-intention question extracted from a pesquisa's result PDF (e.g. one candidato's polling percentage for one tipo of question). Extracted by the LLM; does not itself carry a Cargo — it inherits the Cargo(s) of its parent Pesquisa.
_Avoid_: Question (in code/docs about this domain, "quesito" is the canonical term)

**Candidato**:
An officially registered candidate, sourced from know-hyper-cube's `cubo_fato_candidato` table — the authoritative registry, external to this system. Always scoped to exactly one Cargo, Uf, and Ano.

**CandidatoMatch**:
The result of resolving a Quesito's extracted candidato name against the Candidato registry, scoped to the Pesquisa's Cargos/Uf/Ano. May be unresolved (no match above the confidence threshold).
