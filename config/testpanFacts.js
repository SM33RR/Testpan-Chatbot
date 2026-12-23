export function getTestpanLeadershipAnswer(query, targetSite, hinglish = false) {
  const text = String(query || '');
  if (targetSite !== 'testpan' || !/\b(?:ceo|founder|managing director|chief executive officer)\b/i.test(text)) {
    return null;
  }
  if (!/\b(?:who|what|tell|about|is|name|ceo|founder|managing director|chief executive officer)\b/i.test(text)) {
    return null;
  }
  if (text.trim().split(/\s+/).length > 10) return null;
  return hinglish
    ? 'Testpan India ke Founder, CEO aur Managing Director Rajesh Setia hain.'
    : 'Rajesh Setia is the Founder, CEO, and Managing Director of Testpan India.';
}

export const TESTPAN_LEADERSHIP_RECORD = {
  url: 'https://testpanindia.com/#leadership',
  title: 'Testpan India leadership',
  content: 'Testpan India identifies Rajesh Setia as its Founder, CEO, and Managing Director. Source: https://testpanindia.com/',
  source_domain: 'testpanindia.com',
  page_depth: 0,
  source_type: 'curated-site-fact'
};

export function getTestpanClientsAnswer(query, targetSite, hinglish = false) {
  const text = String(query || '');
  if (
    targetSite !== 'testpan' ||
    !/\bclients?\b/i.test(text) ||
    !/\b(?:who|what|which|list|name|some|examples?|tell|are|is)\b/i.test(text) ||
    /\b(?:become|register|hire|booking|book|partner with)\b/i.test(text) ||
    text.trim().split(/\s+/).length > 16
  ) {
    return null;
  }

  return hinglish
    ? 'Hamare kuch major clients mein Aptech, Automation Anywhere, Anglo-Eastern, NSE aur TCS iON shamil hain. Clients ki poori list hamare [clients page](https://testpanindia.com/clients/) par dekhein.'
    : 'Some of our major clients include Aptech, Automation Anywhere, Anglo-Eastern, NSE, and TCS iON. You can see the full list of clients on our [clients page](https://testpanindia.com/clients/).';
}

export const TESTPAN_CLIENTS_RECORD = {
  url: 'https://testpanindia.com/clients/#readable-client-names',
  title: 'Testpan India client examples',
  content: 'Some of Testpan India’s major clients include Aptech, Automation Anywhere, Anglo-Eastern, NSE, and TCS iON. See the full list on the official clients page: https://testpanindia.com/clients/',
  source_domain: 'testpanindia.com',
  page_depth: 0,
  source_type: 'curated-site-fact'
};

const TESTPAN_NETWORK_FIGURES = {
  countries: '17 countries',
  cities: '523 cities',
  seats: '672,134 seats',
  centres: '3,587 examination centres',
  clients: '61 active clients'
};

export function getTestpanNetworkStatsAnswer(query, targetSite, hinglish = false) {
  const text = String(query || '').toLowerCase();
  if (targetSite !== 'testpan') return null;

  const asksForCount = /\b(?:how many|number of|count of|total|quantity|kitne|kitni)\b/.test(text);
  const figures = [
    { match: /\b(?:countries|country|desh)\b/, value: TESTPAN_NETWORK_FIGURES.countries },
    { match: /\b(?:cities|city|shahar|shehar)\b/, value: TESTPAN_NETWORK_FIGURES.cities },
    { match: /\b(?:seats|seat|capacity)\b/, value: TESTPAN_NETWORK_FIGURES.seats },
    { match: /\b(?:cent(?:er|re)s?|exam(?:ination)?\s+cent(?:er|re)s?|kendr|kendra)\b/, value: TESTPAN_NETWORK_FIGURES.centres },
    { match: /\b(?:active\s+)?clients?\b/, value: TESTPAN_NETWORK_FIGURES.clients }
  ];
  const requested = figures.filter(({ match }) => match.test(text));

  if (requested.length) {
    if (!asksForCount && !/\b(?:figures|stats|statistics|network|coverage)\b/.test(text)) return null;
    const values = requested.map(({ value }) => value).join(', ');
    return hinglish
      ? `Testpan India ke website-reported network figures mein ${values} shamil hain.`
      : `Testpan India's website-reported figures include ${values}.`;
  }

  if (/\b(?:network|coverage|figures|stats|statistics)\b/.test(text)) {
    const values = Object.values(TESTPAN_NETWORK_FIGURES).join(', ');
    return hinglish
      ? `Testpan India ke website-reported network figures hain: ${values}.`
      : `Testpan India's website-reported network figures are: ${values}.`;
  }

  return null;
}

export function getTestpanPersonAnswer(query, targetSite, hinglish = false) {
  const text = String(query || '');
  if (
    targetSite !== 'testpan' ||
    !/\b(?:meenakshi|meenaksi)\s+setia\b/i.test(text) ||
    !/\b(?:who|what|tell|about|is|director|profile)\b/i.test(text) ||
    text.trim().split(/\s+/).length > 14
  ) {
    return null;
  }

  return hinglish
    ? 'Meenakshi Setia Testpan ki Director hain. Official profile ke mutabik, unke paas IT industry mein 20 saal ka experience hai aur woh operations aur human resources sambhalti hain.'
    : 'Meenakshi Setia is a Director at Testpan. Her official profile says she has 20 years of IT-industry experience and works on operations and human resources.';
}

export const TESTPAN_MEENAKSHI_RECORD = {
  url: 'https://testpanindia.com/meenaksi-setia/#profile',
  title: 'Meenakshi Setia - Testpan India Director',
  content: 'The Testpan website identifies Meenakshi Setia as a Director at Testpan. Her profile says she has 20 years of experience in the IT industry and has led cross-geographical and global teams. Her work includes optimizing operations and managing human resources. Source: https://testpanindia.com/meenaksi-setia/',
  source_domain: 'testpanindia.com',
  page_depth: 0,
  source_type: 'curated-site-fact'
};
