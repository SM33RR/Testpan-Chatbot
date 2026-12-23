import { createHash } from 'node:crypto';

function getRecordIdentity(page) {
  const url = String(page?.source_url || page?.url || '').trim();
  const content = String(page?.content || '');
  const contentHash = createHash('sha256').update(content).digest('hex');
  return `${url}\0${contentHash}`;
}

export function mergeKnowledgeBase(existingPages, newPages) {
  if (!Array.isArray(existingPages) || !Array.isArray(newPages)) {
    throw new TypeError('Knowledge-base data must be arrays of page records.');
  }

  const merged = [...existingPages];
  const knownRecords = new Set(existingPages.map(getRecordIdentity));

  newPages.forEach(page => {
    const identity = getRecordIdentity(page);
    if (knownRecords.has(identity)) return;
    merged.push(page);
    knownRecords.add(identity);
  });

  return merged;
}
