export const APP_CATALOG = {
  bmtc: {
    name: 'BookMyTestCenter',
    description: 'examination-center booking app',
    android: 'https://play.google.com/store/apps/details?id=com.testpan.bmtcapp',
    ios: 'https://apps.apple.com/in/app/bookmytestcenter/id6764005554',
    website: 'https://bookmytestcenter.com/'
  },
  manpower: {
    name: 'ManpowerX',
    description: 'ManpowerX app for workforce and examination operations',
    android: 'https://play.google.com/store/apps/details?id=com.manpowerx.testpan',
    ios: 'https://apps.apple.com/in/app/manpowerx/id6767198758',
    website: 'https://manpowerx.co.in/'
  }
};

const APP_TOPIC = /\b(?:app|apps|application|applications)\b/i;
const APP_AVAILABILITY_REQUEST =
  /\b(?:app|apps|application|applications)\b.*\b(?:available|download|get|install|link|links|store|play|android|ios|iphone|apple|google|have|has|offer|provide|hai|hain)\b|\b(?:available|download|get|install|link|links|store|play|android|ios|iphone|apple|google|have|has|offer|provide)\b.*\b(?:app|apps|application|applications)\b|\b(?:is|are)\s+there\b.*\b(?:app|apps|application|applications)\b/i;
const APP_DOWNLOAD_REQUEST = /\b(?:download|get|install|link|links|store|play|android|ios|iphone|apple|google)\b/i;
const APP_TASK_QUERY = /\b(?:how to|how do i|how can i|steps to|help me (?:with|to)|reset|mark|view|edit|login|log in|sign in)\b/i;

export function getAppLinksResponse(query, targetSites) {
  const text = String(query || '');
  if (!APP_TOPIC.test(text)) return null;

  const requestsLinks = APP_AVAILABILITY_REQUEST.test(text) ||
    /^(?:app|apps|application|applications)\??$/i.test(text.trim());
  const asksIfAppExists = /\b(?:is|are)\s+there\b|\b(?:do|does)\s+(?:you|testpan|manpowerx|bookmytestcenter)\s+have\b/i.test(text);
  if (!requestsLinks || APP_TASK_QUERY.test(text) && !APP_DOWNLOAD_REQUEST.test(text) && !asksIfAppExists) {
    return null;
  }

  const sites = [...new Set(targetSites)].filter(site => APP_CATALOG[site]);
  const response = [];

  if (targetSites.includes('testpan')) {
    const bmtc = APP_CATALOG.bmtc;
    const manpower = APP_CATALOG.manpower;
    response.push(
      `**Testpan India:** Testpan does not have a separate mobile app. The available apps are BookMyTestCenter (BMTC) and ManpowerX.\n\n` +
      `- [BookMyTestCenter on Google Play](${bmtc.android})\n` +
      `- [BookMyTestCenter on the Apple App Store](${bmtc.ios})\n` +
      `- [ManpowerX on Google Play](${manpower.android})\n` +
      `- [ManpowerX on the Apple App Store](${manpower.ios})`
    );
  }

  response.push(...sites.map(site => {
    const app = APP_CATALOG[site];
    const heading = site === 'bmtc'
      ? `**BookMyTestCenter:** Yes, the ${app.description} is available.`
      : `**ManpowerX:** Yes, the ${app.name} app is available.`;
    return `${heading}\n\n- [Google Play](${app.android})\n- [Apple App Store](${app.ios})`;
  }));
  return response.length ? response.join('\n\n') : null;
}

export function getAppKnowledgeRecords() {
  return Object.entries(APP_CATALOG).map(([site, app]) => {
    const sourceDomain = site === 'bmtc'
      ? 'bookmytestcenter.com'
      : 'manpowerx.co.in';
    return {
      url: `${app.website.replace(/\/$/, '')}/#app-download`,
      title: `${app.name} official app download links`,
      content: `${app.description}. The official app is available for Android on Google Play: ${app.android}\nIt is available for iPhone and iPad on the Apple App Store: ${app.ios}`,
      source_domain: sourceDomain,
      page_depth: 0,
      source_type: 'curated-app-links'
    };
  });
}
