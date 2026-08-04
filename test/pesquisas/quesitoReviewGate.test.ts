import { reviewStatusForConfidence, QUESITO_CONFIDENCE_THRESHOLD } from '../../src/pesquisas/quesitoReviewGate';

describe('reviewStatusForConfidence', () => {
  it('returns auto_published when confidence is at or above the threshold', () => {
    expect(reviewStatusForConfidence(QUESITO_CONFIDENCE_THRESHOLD)).toBe('auto_published');
    expect(reviewStatusForConfidence(0.95)).toBe('auto_published');
  });

  it('returns needs_review when confidence is below the threshold', () => {
    expect(reviewStatusForConfidence(QUESITO_CONFIDENCE_THRESHOLD - 0.01)).toBe('needs_review');
    expect(reviewStatusForConfidence(0.1)).toBe('needs_review');
  });
});
