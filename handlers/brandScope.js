import { getSiteProfile, normalizeSite, SITE_PROFILES } from '../config/siteConfig.js';

const BRAND_PATTERNS = {
  testpan: /\btestpan(?:\s+india)?\b/i,
  bmtc: /\bbmtc\b|\bbook\s*my\s*test\s*cent(?:er|re)\b/i,
  manpower: /\bmanpower\s*x?\b|\bmpx\b/i
};

function getSourceDomain(page) {
  const domain = String(page?.source_domain || '').toLowerCase();
  if (domain) return domain;
  try {
    return new URL(page?.url || '').hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Use explicitly named brands when the visitor asks about them; otherwise keep
 * retrieval within the website they are currently using.
 */
export function getExplicitTargetSites(query) {
  const text = String(query || '');
  return Object.entries(BRAND_PATTERNS)
    .filter(([, pattern]) => pattern.test(text))
    .map(([site]) => site);
}

export function getTargetSites(query, activeSite = 'testpan') {
  const explicitSites = getExplicitTargetSites(query);
  if (explicitSites.length) return explicitSites;
  const text = String(query || '');
  const active = normalizeSite(activeSite);
  if (
    /\b(attendance|punch[\s-]?(?:in|out)|salary deduction|regulari[sz]e attendance|offline audit|online audit|project section|project status|my projects)\b/i.test(text) ||
    (active !== 'bmtc' && /\b(?:password|profile)\b/i.test(text))
  ) {
    return ['manpower'];
  }
  if (
    (
      /\b(?:test|exam)?\s*cent(?:er|re)s?\b|\bvenues?\b/i.test(text) ||
      (/\b(?:seats?|capacity|slots?)\b/i.test(text) && /\b(?:exam|test|center|centre|available|availability|book|booking|check|find)\b/i.test(text))
    ) &&
    /\b(?:book|booking|available|availability|seats?|dates?|capacity|slot|reserve|register|partner|find|search|check)\b/i.test(text)
  ) {
    return ['bmtc'];
  }
  return [active];
}

export function pageMatchesSites(page, sites) {
  const domain = getSourceDomain(page);
  if (domain === 'mobile-app') return sites.includes('manpower');

  return sites.some(site => {
    const { domains } = getSiteProfile(site);
    return domains.some(
      candidate => domain === candidate || domain.endsWith(`.${candidate}`)
    );
  });
}

export function getTargetSiteContext(sites) {
  return sites.map(site => {
    const profile = SITE_PROFILES[site];
    return `${profile.name}: ${profile.primaryContext} Priority domains: ${profile.domains.join(', ')}`;
  }).join('\n');
}
