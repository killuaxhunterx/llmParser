import OpenAI from 'openai';
import type { ExtractedQuesito, LlmExtractor } from './llmExtractor';
import { reducePdfToRelevantPages } from './reducePdfToRelevantPages';

const EXTRACTION_PROMPT =
  'Você recebe o PDF de resultado de uma pesquisa eleitoral brasileira. ' +
  'Extraia todo quesito de intenção de voto presente para o cargo principal ' +
  'da pesquisa: estimulada, espontânea, rejeição, e cada cenário de 2º turno ' +
  'simulado. Marque cada quesito extraído com seu tipo ("estimulada", ' +
  '"espontanea", "rejeicao" ou "segundo_turno_cenario"). Para cada candidato ' +
  'listado em um quesito, retorne o nome exatamente como impresso no PDF, o ' +
  'partido (ou null se não indicado), o percentual (número, sem o símbolo de ' +
  '%) e um confidenceScore de 0 a 1 refletindo sua confiança de que a leitura ' +
  'está correta. Para um quesito do tipo "segundo_turno_cenario", cada ' +
  'candidato da dupla simulada é um registro separado, com ' +
  'adversarioNomeExtraido preenchido com o nome do outro candidato da mesma ' +
  'dupla; para todo outro tipo, adversarioNomeExtraido é null.';

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    quesitos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          tipo: { type: 'string', enum: ['estimulada', 'espontanea', 'rejeicao', 'segundo_turno_cenario'] },
          candidatoNomeExtraido: { type: 'string' },
          partido: { type: ['string', 'null'] },
          percentual: { type: 'number' },
          confidenceScore: { type: 'number' },
          adversarioNomeExtraido: { type: ['string', 'null'] },
        },
        required: [
          'tipo',
          'candidatoNomeExtraido',
          'partido',
          'percentual',
          'confidenceScore',
          'adversarioNomeExtraido',
        ],
        additionalProperties: false,
      },
    },
  },
  required: ['quesitos'],
  additionalProperties: false,
} as const;

/**
 * Real OpenAI-backed extractor using structured outputs over the native PDF
 * (Responses API, file input as base64). Not exercised by the test suite —
 * requires a live OPENAI_API_KEY and network access, neither available in
 * this sandbox; verify manually before relying on it in production.
 */
export class OpenAiLlmExtractor implements LlmExtractor {
  constructor(
    private readonly client: OpenAI = new OpenAI(),
    private readonly model = 'gpt-5',
  ) {}

  async extractQuesitos(pdf: Buffer): Promise<ExtractedQuesito[]> {
    const reducedPdf = await reducePdfToRelevantPages(pdf);
    const response = await this.client.responses.create({
      model: this.model,
      input: [
        {
          role: 'user',
          content: [
            { type: 'input_text', text: EXTRACTION_PROMPT },
            {
              type: 'input_file',
              filename: 'pesquisa.pdf',
              file_data: `data:application/pdf;base64,${reducedPdf.toString('base64')}`,
            },
          ],
        },
      ],
      text: {
        format: {
          type: 'json_schema',
          name: 'quesitos',
          schema: RESPONSE_SCHEMA,
          strict: true,
        },
      },
    });

    const message = response.output.find((item) => item.type === 'message');
    const textContent = message?.content.find((content) => content.type === 'output_text');
    if (!textContent || textContent.type !== 'output_text') {
      throw new Error('OpenAI extraction returned no text output');
    }

    const parsed = JSON.parse(textContent.text) as { quesitos: ExtractedQuesito[] };
    return parsed.quesitos;
  }
}
