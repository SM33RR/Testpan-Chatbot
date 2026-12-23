import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRateLimiter, cleanText, normalizeIncomingMessage, sanitizeLead, buildAllowedOrigins, isAllowedOrigin, getClientIp } from '../handlers/security.js';
import { getPortalIntent, normalizeUserQuery } from '../handlers/intentMatcher.js';

// --- rate limiter
const rl = createRateLimiter({ limit: 3, windowMs: 1000 });
assert.equal([1,2,3,4].map(() => rl.allow('a')).join(), 'true,true,true,false');
assert.equal(rl.allow('b'), true);

// --- message validation
assert.equal(normalizeIncomingMessage('x'.repeat(501), 500).reason, 'too_long');
assert.equal(normalizeIncomingMessage('   ', 500).reason, 'empty');
assert.equal(normalizeIncomingMessage({a:1}, 500).reason, 'invalid');
assert.equal(normalizeIncomingMessage(' hi\u0000 ', 500).text, 'hi');

// --- lead sanitising
const good = sanitizeLead({ name: '<img src=x onerror=alert(1)>Ravi [x](javascript:alert(1))', phone: '+91 98101 47334', purposeOfVisit: '<b>hi</b>' }, 'BookMyTestCenter');
assert.ok(good); assert.ok(!/[<>\[\]()]/.test(good.name)); assert.equal(good.phone, '9810147334'); assert.ok(!/[<>]/.test(good.purposeOfVisit));
assert.equal(sanitizeLead({ name: 'A', phone: '12345' }), null);
assert.equal(sanitizeLead({ name: {$gt:''}, phone: '9810147334' }) && 1, 1); // object name becomes a harmless string
assert.equal(sanitizeLead(null), null);

// --- concise exam-hosting intent
assert.equal(getPortalIntent('I want to conduct an exam'), 'client-booking');
assert.equal(getPortalIntent('We want to host an examination'), 'client-booking');
assert.equal(getPortalIntent('How do we conduct a large exam through Testpan?'), null);
assert.equal(normalizeUserQuery('kasie passchanword reset karein'), 'kaise password reset karein');
assert.equal(normalizeUserQuery('aksie attendance lagaye'), 'kaise attendance lagaye');
assert.equal(normalizeUserQuery('satatd kya hai'), 'status kya hai');

const appFaq = JSON.parse(fs.readFileSync('mobileAppFaq.json', 'utf8'));
const knowledgeBase = JSON.parse(fs.readFileSync('knowledgeBase.json', 'utf8'));
assert.equal(appFaq.length, 13);
assert.equal(knowledgeBase.filter(item => item.source_type === 'curated-faq').length, 13);

// --- origins
const { all } = buildAllowedOrigins({});
assert.equal(isAllowedOrigin('https://evil.example', all), false);
assert.equal(isAllowedOrigin('https://bookmytestcenter.com', all), true);
assert.equal(isAllowedOrigin(undefined, all), true);
assert.equal(isAllowedOrigin('http://localhost:8080', all), false);
assert.equal(isAllowedOrigin('http://localhost:8080', buildAllowedOrigins({ ALLOW_LOCALHOST: 'true' }).all), true);

// --- client ip: forged left-most entries are ignored
const sock = { handshake: { headers: { 'x-forwarded-for': '6.6.6.6, 203.0.113.9' }, address: '10.0.0.1' } };
assert.equal(getClientIp(sock, 1), '203.0.113.9');

// --- widget helpers (extracted from the real file and executed)
const w = fs.readFileSync('public/chatWidget.js', 'utf8');
const grab = (name) => { const m = w.match(new RegExp(`  function ${name}\\([\\s\\S]*?\\n  }\\n`)); assert.ok(m, name); return m[0]; };
const ctx = {};
vm.createContext(ctx);
vm.runInContext(['escapeHtml','escapeAttr','escapeHtmlWithBreaks','isSafeUrl'].map(grab).join('\n'), ctx);
assert.equal(ctx.isSafeUrl('javascript:alert(1)'), false);
assert.equal(ctx.isSafeUrl(' JaVaScRiPt:alert(1)'), false);
assert.equal(ctx.isSafeUrl('data:text/html,<script>'), false);
assert.equal(ctx.isSafeUrl('https://clients.bookmytestcenter.com'), true);
assert.equal(ctx.isSafeUrl('tel:+919810147334'), true);
assert.equal(ctx.escapeHtmlWithBreaks('<img onerror=alert(1)>\nx'), '&lt;img onerror=alert(1)&gt;<br>x');

// --- AI output sanitiser (extracted from the real file and executed)
const a = fs.readFileSync('handlers/aiHandler.js', 'utf8');
const fn = a.match(/function sanitizeAIOutput\(text\) \{[\s\S]*?\n\}\n/)[0];
vm.runInContext(fn, ctx);
const out = ctx.sanitizeAIOutput('Hi <script>alert(1)</script> <img src=x onerror=alert(1)> [click](javascript:alert(1)) **ok** [site](https://testpanindia.com)');
assert.ok(!/<|javascript:/i.test(out), out);
assert.ok(out.includes('**ok**') && out.includes('https://testpanindia.com'));
console.log('ALL TESTS PASSED');
console.log('sample AI output after sanitising ->', out);
