import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cleanKnowledgePage, isJunkKnowledgePage } from '../config/knowledgeBasePolicy.js';
import { mergeKnowledgeBase } from '../config/knowledgeBaseMerge.js';
import { isCompanyExplanationQuery, isGenericBrandOverviewQuery } from '../config/genericBrandQueries.js';
import { APP_CATALOG, getAppKnowledgeRecords, getAppLinksResponse } from '../config/appCatalog.js';
import { BMTC_FACTS_RECORD, getBmtcFactsAnswer } from '../config/bmtcFacts.js';
import {
  getTestpanClientsAnswer,
  getTestpanLeadershipAnswer,
  getTestpanNetworkStatsAnswer,
  getTestpanPersonAnswer,
  TESTPAN_CLIENTS_RECORD,
  TESTPAN_LEADERSHIP_RECORD,
  TESTPAN_MEENAKSHI_RECORD
} from '../config/testpanFacts.js';
import { RESTORED_TESTPAN_PAGES } from '../config/restoredTestpanPages.js';
import {
  getExplicitTargetSites,
  getTargetSites,
  pageMatchesSites
} from '../handlers/brandScope.js';
import { getKeywordCoverage, getTrustedKnowledgeContext } from '../handlers/retrievalConfidence.js';

assert.deepEqual(getExplicitTargetSites('Tell me about manpowerX'), ['manpower']);
assert.deepEqual(getExplicitTargetSites('How do I book my test centre?'), ['bmtc']);
assert.deepEqual(getExplicitTargetSites('Compare Testpan and BMTC'), ['testpan', 'bmtc']);
assert.deepEqual(getTargetSites('What services do you offer?', 'manpowerx'), ['manpower']);
assert.deepEqual(getTargetSites('How do I mark attendance?', 'testpan'), ['manpower']);
assert.deepEqual(getTargetSites('What is project status?', 'bmtc'), ['manpower']);
assert.deepEqual(getTargetSites('How do I reset my password in the app?', 'testpan'), ['manpower']);
assert.deepEqual(getTargetSites('How do I check test centre availability?', 'testpan'), ['bmtc']);
assert.deepEqual(getTargetSites('How do we check availability of seats?', 'testpan'), ['bmtc']);

const currentManpowerPage = {
  source_domain: 'manpowerx.co.in',
  url: 'https://manpowerx.co.in/services'
};
const bmtcClientPage = {
  source_domain: 'clients.bookmytestcenter.com',
  url: 'https://clients.bookmytestcenter.com/'
};
const mobileFaqPage = {
  source_domain: 'mobile-app',
  url: 'app://faq/attendance-mark'
};

assert.equal(pageMatchesSites(currentManpowerPage, ['manpower']), true);
assert.equal(pageMatchesSites(currentManpowerPage, ['bmtc']), false);
assert.equal(pageMatchesSites(bmtcClientPage, ['bmtc']), true);
assert.equal(pageMatchesSites(bmtcClientPage, ['testpan']), false);
assert.equal(pageMatchesSites(mobileFaqPage, ['manpower']), true);
assert.equal(pageMatchesSites(mobileFaqPage, ['testpan']), false);

const cleanedTestpanPage = cleanKnowledgePage({
  source_domain: 'testpanindia.com',
  content: '- 121 King Street, Melbourne Australia.\n- [Email: consalti@example.com](mailto:consalti@example.com)\n- [Call Us: +36 (0) 1779 228 338](tel:1779228338)\n- info@testpanindia.com'
});
assert.doesNotMatch(cleanedTestpanPage.content, /121 King Street|consalti@example\.com|\+36/);
assert.match(cleanedTestpanPage.content, /info@testpanindia\.com/);
assert.doesNotMatch(cleanKnowledgePage({
  source_domain: 'bookmytestcenter.com',
  content: '## Connecting All Your Daily Payment  Needs Easily With Bestkit\n\nManage examination centers'
}).content, /Bestkit/);
assert.doesNotMatch(cleanKnowledgePage({
  source_domain: 'testpanindia.com',
  content: 'Lorem Ipsum is placeholder copy.\n## Exam delivery\nBy D. jhon shikon milon'
}).content, /Lorem Ipsum|jhon shikon/i);
assert.equal(getTestpanLeadershipAnswer('Who is the CEO?', 'testpan'), 'Rajesh Setia is the Founder, CEO, and Managing Director of Testpan India.');
assert.equal(getTestpanLeadershipAnswer('CEO kaun hai?', 'testpan', true), 'Testpan India ke Founder, CEO aur Managing Director Rajesh Setia hain.');
assert.equal(getTestpanLeadershipAnswer('Who is the CEO?', 'bmtc'), null);
assert.match(getTestpanClientsAnswer('Who are your clients?', 'testpan'), /Some of our major clients include Aptech[\s\S]*TCS iON[\s\S]*full list of clients[\s\S]*https:\/\/testpanindia\.com\/clients/);
assert.match(getTestpanClientsAnswer('Who are the clients of Testpan?', 'testpan'), /Automation Anywhere/);
assert.equal(getTestpanNetworkStatsAnswer('How many centres?', 'testpan'), "Testpan India's website-reported figures include 3,587 examination centres.");
assert.equal(getTestpanNetworkStatsAnswer('How many centers does Testpan have?', 'testpan'), "Testpan India's website-reported figures include 3,587 examination centres.");
assert.equal(getTestpanNetworkStatsAnswer('How many active clients?', 'testpan'), "Testpan India's website-reported figures include 61 active clients.");
assert.equal(getTestpanNetworkStatsAnswer('How many centres?', 'bmtc'), null);
assert.match(getBmtcFactsAnswer('Is there a subscription on BMTC?'), /Silver[\s\S]*₹5,000[\s\S]*Gold[\s\S]*₹10,000[\s\S]*Platinum[\s\S]*₹15,000/);
assert.match(getBmtcFactsAnswer('How do I contact BMTC?'), /info@bookmytestcenter\.com[\s\S]*\+91 9801 47334[\s\S]*#contactSection/);
assert.match(getBmtcFactsAnswer('BMTC subscription hai kya?', true), /Haan[\s\S]*₹5,000[\s\S]*#Subscription/);
assert.match(getBmtcFactsAnswer('Is there a subscription and how do I contact BMTC?'), /₹5,000[\s\S]*#Subscription[\s\S]*info@bookmytestcenter\.com[\s\S]*#contactSection/);
assert.equal(getBmtcFactsAnswer('How do I contact BMTC?', false)?.includes('Subscription'), false);
assert.equal(getBmtcFactsAnswer('Tell me a general fact', false), null);
const existingKnowledge = [
  { url: 'https://example.com', content: 'Old content to preserve.' },
  { url: 'https://example.com/curated', content: 'Curated content.' }
];
const firstKnowledgeMerge = mergeKnowledgeBase(existingKnowledge, [
  { url: 'https://example.com', content: 'New content from a later crawl.' },
  { url: 'https://example.com/curated', content: 'Curated content.' },
  { url: 'https://example.com/new', content: 'A newly discovered page.' }
]);
assert.deepEqual(firstKnowledgeMerge.slice(0, existingKnowledge.length), existingKnowledge);
assert.equal(firstKnowledgeMerge.length, 4);
assert.equal(
  mergeKnowledgeBase(firstKnowledgeMerge, [
    { url: 'https://example.com', content: 'New content from a later crawl.' },
    { url: 'https://example.com/new', content: 'A newly discovered page.' }
  ]).length,
  firstKnowledgeMerge.length
);
assert.match(getTestpanNetworkStatsAnswer('What are Testpan network figures?', 'testpan'), /17 countries, 523 cities, 672,134 seats, 3,587 examination centres, 61 active clients/);
assert.match(getTestpanPersonAnswer('Who is Meenakshi Setia?', 'testpan'), /Director at Testpan[\s\S]*20 years/);
assert.equal(isGenericBrandOverviewQuery('Tell me about Testpan', 'testpan'), true);
assert.equal(isGenericBrandOverviewQuery('What does Testpan do?', 'testpan'), true);
assert.equal(isGenericBrandOverviewQuery('Who are your clients?', 'testpan'), false);
assert.equal(isGenericBrandOverviewQuery('Who are the clients of Testpan?', 'testpan'), false);
assert.equal(isGenericBrandOverviewQuery('What services does Testpan offer?', 'testpan'), false);
assert.equal(isGenericBrandOverviewQuery('What does BMTC offer?', 'bmtc'), false);
assert.equal(isGenericBrandOverviewQuery('What services does ManpowerX provide?', 'manpower'), false);
assert.equal(isGenericBrandOverviewQuery('Tell me about BMTC', 'bmtc'), true);
assert.equal(isGenericBrandOverviewQuery('What is ManpowerX?', 'manpower'), true);
assert.equal(isCompanyExplanationQuery("I don't understand what this company does"), true);
assert.equal(isCompanyExplanationQuery('Can you explain what your business does?'), true);
assert.equal(isCompanyExplanationQuery('I do not understand how to mark my attendance'), false);

for (const site of ['bmtc', 'manpower']) {
  const response = getAppLinksResponse('Is there an app?', [site]);
  assert.match(response, /\bYes\b/);
  assert.ok(response.includes(APP_CATALOG[site].android));
  assert.ok(response.includes(APP_CATALOG[site].ios));
}
assert.match(getAppLinksResponse(
  'Does Testpan have a mobile app?',
  getTargetSites('Does Testpan have a mobile app?', 'testpan')
), /does not have a separate mobile app[\s\S]*BookMyTestCenter on Google Play[\s\S]*ManpowerX on Google Play/);
assert.match(getAppLinksResponse('Kya ManpowerX app hai?', ['manpower']), /Google Play/);
assert.match(getAppLinksResponse('Does ManpowerX have a mobile app for attendance?', ['manpower']), /\bYes\b/);
assert.match(getAppLinksResponse('What apps are available?', ['testpan', 'manpower']), /Testpan India[\s\S]*ManpowerX/);
assert.equal(getAppLinksResponse('How do I reset my password in the app?', ['manpower']), null);
assert.equal(getAppLinksResponse('What services do you offer?', ['testpan']), null);

assert.ok(getKeywordCoverage(
  'How do I mark attendance?',
  'You can mark your attendance from the Projects section.'
) > 0.6);
assert.ok(getKeywordCoverage(
  'What is the staffing price?',
  'Our staffing team provides invigilators and technical support.'
) < 0.6);
assert.equal(
  getTrustedKnowledgeContext('Verified company details are present in this official context.', 0.8, 0.6),
  'Verified company details are present in this official context.'
);
assert.equal(
  getTrustedKnowledgeContext('Unrelated retrieved text should not be used as evidence.', 0.2, 0.6),
  ''
);
assert.equal(getTrustedKnowledgeContext('', 1, 0.6), '');

const knowledgeBase = JSON.parse(fs.readFileSync(new URL('../knowledgeBase.json', import.meta.url), 'utf8'));
assert.ok(RESTORED_TESTPAN_PAGES.every(record =>
  knowledgeBase.some(page => page.url === record.url)
));
assert.equal(knowledgeBase.some(isJunkKnowledgePage), true);
assert.ok(knowledgeBase.some(page => page.url === TESTPAN_LEADERSHIP_RECORD.url && page.content === TESTPAN_LEADERSHIP_RECORD.content));
assert.ok(knowledgeBase.some(page => page.url === TESTPAN_CLIENTS_RECORD.url && page.content === TESTPAN_CLIENTS_RECORD.content));
assert.ok(knowledgeBase.some(page => page.url === TESTPAN_MEENAKSHI_RECORD.url && page.content === TESTPAN_MEENAKSHI_RECORD.content));
assert.ok(knowledgeBase.some(page => page.url === BMTC_FACTS_RECORD.url && page.content === BMTC_FACTS_RECORD.content));
assert.ok(knowledgeBase.some(page => /121 King Street[\s\S]*consalti@example\.com[\s\S]*1779 228 338/.test(page.content || '')));
assert.ok(knowledgeBase.some(page => /Lorem Ipsum/.test(page.content || '')));
assert.ok(knowledgeBase.some(page => /Bestkit/.test(page.content || '')));
assert.ok(getAppKnowledgeRecords().every(record =>
  knowledgeBase.some(page => page.url === record.url && page.content === record.content)
));
assert.equal(knowledgeBase.some(page => page.source_domain === 'testpanindia.com' && page.source_type === 'curated-app-links'), false);
assert.deepEqual(getAppKnowledgeRecords().map(record => record.source_domain).sort(), [
  'bookmytestcenter.com',
  'manpowerx.co.in'
]);
const contextFor = site => knowledgeBase
  .filter(page => pageMatchesSites(page, [site]))
  .map(page => `${page.title}\n${page.content}`)
  .join('\n');

assert.ok(getKeywordCoverage('attendance kaise lagaye', contextFor('manpower')) > 0.6);
assert.ok(getKeywordCoverage('How do I book a test center?', contextFor('bmtc')) > 0.6);
assert.ok(getKeywordCoverage('What does Testpan do?', contextFor('testpan')) > 0.6);
assert.ok(getKeywordCoverage('How many countries, cities, seats and examination centers does Testpan cover?', contextFor('testpan')) > 0.6);
assert.ok(getKeywordCoverage('What are some of Testpan clients?', contextFor('testpan')) > 0.6);
assert.match(contextFor('testpan'), /672,134 seats[\s\S]*3,587 examination centers[\s\S]*61 active clients/);
assert.match(contextFor('testpan'), /Automation Anywhere[\s\S]*TCS iON/);

console.log('AI routing tests passed');
