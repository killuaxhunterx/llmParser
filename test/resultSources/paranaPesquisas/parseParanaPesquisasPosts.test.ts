import { parseParanaPesquisasPosts, type ParanaWpPost } from '../../../src/resultSources/paranaPesquisas/parseParanaPesquisasPosts';

function post(overrides: Partial<ParanaWpPost> & { id: number; titleText: string; contentHtml: string }): ParanaWpPost {
  return {
    id: overrides.id,
    date: overrides.date ?? '2026-07-07T10:00:00',
    link: overrides.link ?? `https://paranapesquisas.com.br/pesquisas/post-${overrides.id}/`,
    title: { rendered: overrides.titleText },
    content: { rendered: overrides.contentHtml },
  };
}

describe('parseParanaPesquisasPosts', () => {
  it('extracts a candidate from the registro-bearing title and the results-deck PDF', () => {
    // Modeled on the real Paraná/governador post, docs/research/parana-pesquisas-distribution.md §3/§7.
    const titleText =
      'Paraná Pesquisas divulga pesquisa no Estado do Paraná – Registro TSE n.º PR-01166/2026 – ' +
      'Situação eleitoral para o Executivo Estadual e Legislativo Federal em 2026 – Julho/2026';
    const contentHtml =
      '<div class="wp-block-file"><a href="https://paranapesquisas.com.br/wp-content/uploads/2026/07/PR_Jul26.pdf">Download</a></div>' +
      '<div class="wp-block-file"><a href="https://paranapesquisas.com.br/wp-content/uploads/2026/07/1-JOB026_126_PR_-RegistroTSE_PR-01166.pdf">Download</a></div>';

    const candidates = parseParanaPesquisasPosts([post({ id: 173643, titleText, contentHtml })]);

    expect(candidates).toEqual([
      {
        protocolo: 'PR-01166/2026',
        pdfUrl: 'https://paranapesquisas.com.br/wp-content/uploads/2026/07/PR_Jul26.pdf',
        sourceName: 'parana_pesquisas',
        publishedAt: new Date('2026-07-07T10:00:00'),
      },
    ]);
  });

  it('produces no candidate when the title has no registro (a non-electoral post sharing the category)', () => {
    const titleText = 'Paraná Pesquisas divulga estudo sobre maioridade penal – Julho/2026';
    const contentHtml =
      '<div class="wp-block-file"><a href="https://paranapesquisas.com.br/wp-content/uploads/2026/07/maioridade.pdf">Download</a></div>';

    expect(parseParanaPesquisasPosts([post({ id: 1, titleText, contentHtml })])).toEqual([]);
  });

  it('produces no candidate when only the saved TSE-registration-page PDF is present, no results deck', () => {
    const titleText = 'Paraná Pesquisas divulga pesquisa no Estado de Goiás – Registro TSE n.º GO-01366/2026';
    const contentHtml =
      '<div class="wp-block-file"><a href="https://paranapesquisas.com.br/wp-content/uploads/2026/07/1-JOB026_RegistroTSE_GO-01366.pdf">Download</a></div>';

    expect(parseParanaPesquisasPosts([post({ id: 2, titleText, contentHtml })])).toEqual([]);
  });

  it('returns nothing for an empty post list', () => {
    expect(parseParanaPesquisasPosts([])).toEqual([]);
  });
});
