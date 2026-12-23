// public/testPage.js
// Page logic for test.html (moved out of an inline <script> so a strict
// Content-Security-Policy can be enforced). Runs before chatWidget.js.
(() => {
  const requested = new URLSearchParams(window.location.search).get('site');
  const aliases = { bmtc: 'bmtc', bookmytestcenter: 'bmtc', manpower: 'manpower', manpowerx: 'manpower' };
  const site = aliases[String(requested || '').toLowerCase().replace(/[^a-z0-9]/g, '')] || 'testpan';
  const profiles = {
    testpan: { name: 'Testpan India', logo: '/logo.png' },
    bmtc: { name: 'BookMyTestCenter', logo: '/logo2.png' },
    manpower: { name: 'ManpowerX', logo: '/logo3.png' }
  };
  const profile = profiles[site];

  window.TESTPAN_CHAT_SITE = site;
  document.getElementById('site-name').textContent = profile.name;
  document.title = `${profile.name} - Support`;

  // Show the real logo if it loads, otherwise keep the SVG fallback.
  const logo = document.getElementById('bot-logo');
  const fallbackSvg = document.getElementById('header-logo-svg');
  logo.addEventListener('load', () => {
    fallbackSvg.style.display = 'none';
    logo.style.display = 'block';
  });
  logo.addEventListener('error', () => {
    fallbackSvg.style.display = 'block';
    logo.style.display = 'none';
  });
  logo.src = profile.logo; // listeners are attached first, so neither event is missed
})();
