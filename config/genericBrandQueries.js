const BRAND_TERMS = {
  testpan: '(?:testpan(?:\\s+india)?)',
  bmtc: '(?:bmtc|book\\s*my\\s*test\\s*cent(?:er|re))',
  manpower: '(?:manpower\\s*x?|mpx)'
};

export function isCompanyExplanationQuery(query) {
  const text = String(query || '')
    .toLowerCase()
    .replace(/[?!.,]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return /\bwhat\s+(?:(?:exactly|really|actually)\s+)?(?:does|do)\s+(?:(?:this|the|your|our)\s+)?(?:company|business|organization)\s+(?:(?:exactly|really|actually)\s+)?do\b/.test(text) ||
    /\bwhat\s+(?:(?:exactly|really|actually)\s+)?(?:(?:this|the|your|our)\s+)?(?:company|business|organization)\s+(?:does|do)\b/.test(text) ||
    /\bwhat\s+do\s+you(?:\s+guys)?\s+do\b/.test(text) ||
    /\bwhat\s+is\s+(?:(?:this|the|your|our)\s+)?(?:company|business|organization)\s+(?:about|for)\b/.test(text);
}

export function isGenericBrandOverviewQuery(query, site) {
  const brand = BRAND_TERMS[site];
  if (!brand) return false;

  const text = String(query || '')
    .toLowerCase()
    .replace(/[?!.,]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const overviewPrefix = '(?:(?:what is|what\'s|who is|tell me about|describe|about|give me an overview of|overview of)\\s+(?:the\\s+)?)';
  return new RegExp(`^${overviewPrefix}${brand}$`).test(text) ||
    new RegExp(`^${brand}$`).test(text) ||
    new RegExp(`^what does ${brand} do$`).test(text);
}
