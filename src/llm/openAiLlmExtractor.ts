import OpenAI from 'openai';
import type { ExtractedQuesito, LlmExtractor } from './llmExtractor';

const EXTRACTION_PROMPT =
  'Você recebe o PDF de resultado de uma pesquisa eleitoral brasileira. ' +
  'Extraia apenas o quesito de intenção de voto estimulada (não espontânea, ' +
  'não rejeição, não 2º turno) para o cargo principal da pesquisa. Para cada ' +
  'candidato listado nesse quesito, retorne o nome exatamente como impresso ' +
  'no PDF, o partido (ou null se não indicado), o percentual (número, sem o ' +
  'símbolo de %) e um confidenceScore de 0 a 1 refletindo sua confiança de ' +
  'que a leitura está correta.';

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    quesitos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          candidatoNomeExtraido: { type: 'string' },
          partido: { type: ['string', 'null'] },
          percentual: { type: 'number' },
          confidenceScore: { type: 'number' },
        },
        required: ['candidatoNomeExtraido', 'partido', 'percentual', 'confidenceScore'],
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

  async extractEstimulada(pdf: Buffer): Promise<ExtractedQuesito[]> {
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
              file_data: `data:application/pdf;base64,${pdf.toString('base64')}`,
            },
          ],
        },
      ],
      text: {
        format: {
          type: 'json_schema',
          name: 'quesitos_estimulada',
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
