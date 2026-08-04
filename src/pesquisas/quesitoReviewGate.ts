import type { ReviewStatus } from './quesito.entity';

// Below this, extraction confidence is too likely to contain an error to
// publish without a human check first — routed to needs_review instead of
// auto_published. Both are still published; this only decides review_status.
export const QUESITO_CONFIDENCE_THRESHOLD = 0.7;

export function reviewStatusForConfidence(confidenceScore: number): ReviewStatus {
  return confidenceScore >= QUESITO_CONFIDENCE_THRESHOLD ? 'auto_published' : 'needs_review';
}
