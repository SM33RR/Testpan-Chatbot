const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'can', 'could', 'do', 'does',
  'for', 'from', 'have', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on',
  'or', 'our', 'please', 'the', 'their', 'this', 'to', 'we', 'what', 'when',
  'where', 'which', 'who', 'why', 'with', 'you', 'your',
  'hai', 'hain', 'ho', 'ka', 'kar', 'karein', 'karo', 'kaise', 'kya', 'mein',
  'mujhe', 'se', 'aur', 'ya'
]);

function normalizedTerms(value) {
  return new Set(
    String(value || '')
      .toLocaleLowerCase()
      .match(/[\p{L}\p{N}]{2,}/gu)
      ?.filter(term => term.length > 1 && !STOP_WORDS.has(term))
      .map(term => term.length > 4 && term.endsWith('s') && !term.endsWith('ss')
        ? term.slice(0, -1)
        : term) || []
  );
}

/**
 * Estimate keyword fallback relevance using coverage of meaningful query
 * terms in the actual context selected for the model.
 */
export function getKeywordCoverage(query, context) {
  const queryTerms = normalizedTerms(query);
  if (!queryTerms.size) return 0;

  const contextTerms = normalizedTerms(context);
  const matched = [...queryTerms].filter(term => contextTerms.has(term)).length;
  return matched / queryTerms.size;
}

export function getTrustedKnowledgeContext(context, confidenceScore, threshold) {
  if (
    typeof context !== 'string' ||
    context.trim().length < 50 ||
    !Number.isFinite(confidenceScore) ||
    confidenceScore < threshold
  ) {
    return '';
  }
  return context;
}
