/**
 * Testpan Chatbot Widget Loader
 *
 * This script is responsible for:
 * 1. Creating the chat launcher button and the iframe container.
 * 2. Dynamically loading all necessary assets (CSS, Socket.IO, widget script).
 * 3. Managing the visibility of the launcher and the chat iframe.
 */


(function() {
  // Find this script element to determine the server URL.
  const thisScript = document.currentScript;

  if (!thisScript) {
    console.error("Testpan Chat Widget: Could not find the loader script tag.");
    return;
  }

  const scriptUrl = new URL(thisScript.src);
  const serverUrl = scriptUrl.origin;

  /*
   * IMPORTANT:
   *
   * The loader itself is loaded as:
   * /widgetLoader.js
   *
   * But widget.html may be opened as:
   * /widget.html?app=bmtc
   *
   * Therefore, check the current page URL first, then the loader script URL.
   * This lets each app page override a shared/cached loader URL.
   */
  const pageParams = new URLSearchParams(window.location.search);
  const appParam =
    pageParams.get('app') ||
    thisScript.getAttribute('data-app') ||
    scriptUrl.searchParams.get('app');
  const siteParam =
    pageParams.get('site') ||
    thisScript.getAttribute('data-site') ||
    scriptUrl.searchParams.get('site');
  const profileParam = appParam || siteParam;
  const requestedProfile =
    profileParam && String(profileParam).toLowerCase() !== 'true'
      ? profileParam
      : window.location.hostname;
  const normalizedProfile = String(requestedProfile).toLowerCase().replace(/[^a-z0-9]/g, '');
  const isManpower = normalizedProfile === 'manpower' ||
    normalizedProfile === 'mpx' ||
    normalizedProfile.includes('manpowerx');
  const isTestpan = normalizedProfile === 'testpan' ||
    normalizedProfile === 'testpanindia' ||
    normalizedProfile.includes('testpanindia');
  const isBmtc = normalizedProfile === 'bmtc' ||
    normalizedProfile.includes('bookmytestcenter') ||
    normalizedProfile.includes('bookmytestcentre');

  const widgetPosition = thisScript.getAttribute('data-position') || 'bottom-right';
  const autoOpen = thisScript.getAttribute('data-auto-open') === 'true';
  const primaryColor = thisScript.getAttribute('data-primary-color') || '#0052A3';

  // Use a timestamp as a cache-busting query parameter.
  const cacheBuster = `v=${new Date().getTime()}`;

  const assets = {
    socketio: `${serverUrl}/socket.io/socket.io.js`,
    css: `${serverUrl}/style.css?${cacheBuster}`,
    marked: `${serverUrl}/vendor/marked.umd.js?v=18.0.12`,
    purify: `${serverUrl}/vendor/purify.min.js`,
    widget: `${serverUrl}/chatWidget.js?${cacheBuster}`,
  };

  // Create widget elements
  const launcher = document.createElement('button');
  launcher.id = 'testpan-chat-launcher';
  launcher.className =
    `testpan-launcher${isManpower ? ' manpower-theme' : ''}`;
  if (isManpower) {
    launcher.type = 'button';
  }
  if (!isManpower) launcher.style.backgroundColor = primaryColor;
  launcher.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 2H4C2.9 2 2 2.9 2 4V22L6 18H20C21.1 18 22 17.1 22 16V4C22 2.9 21.1 2 20 2Z" fill="white"/>
    </svg>
  `;

  const iframeContainer = document.createElement('div');
  iframeContainer.id = 'testpan-chat-iframe-container';
  iframeContainer.className =
    `testpan-iframe-container ${widgetPosition}${isManpower ? ' manpower-theme' : ''}${isTestpan ? ' testpan-theme' : ''}${isBmtc ? ' bmtc-theme' : ''}`;

  const iframe = document.createElement('iframe');
  iframe.id = 'testpan-chat-iframe';
  iframe.src = `${serverUrl}/widget.html?app=${encodeURIComponent(profileParam || '')}&${cacheBuster}`;
  // Sandbox: the chat may run its own scripts but can never navigate the host page away.
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
  iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  iframe.style.border = 'none';
  iframe.style.width = '100%';
  iframe.style.height = '100%';

  iframeContainer.appendChild(iframe);
  document.body.appendChild(launcher);
  document.body.appendChild(iframeContainer);

  // Load CSS for launcher and iframe container
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = assets.css;
  document.head.appendChild(link);

  let isWidgetOpen = false;

  function openWidget() {
    if (isWidgetOpen) return;
    iframeContainer.style.display = 'block';
    launcher.style.display = 'none';
    isWidgetOpen = true;
  }

  function closeWidget() {
    if (!isWidgetOpen) return;
    iframeContainer.style.display = 'none';
    launcher.style.display = 'block';
    isWidgetOpen = false;
  }

  // Event listeners
  launcher.addEventListener('click', openWidget);

  window.addEventListener('message', (event) => {
    if (event.source !== iframe.contentWindow) return;

    if (event.data === 'testpan-chat-close') {
      closeWidget();
    }
  });

  // Initial state
  if (autoOpen) {
    openWidget();
  } else {
    closeWidget();
  }

  // The following is only needed for the non-iframe version (test.html)
  if (window.location.pathname.includes('test.html')) {
    /**
     * Loads a <script> dynamically into the document's <head>.
     */
    function loadScript(src) {
      return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
        document.head.appendChild(script);
      });
    }

    window.TESTPAN_CHAT_CONFIG = {
      serverUrl: serverUrl,
      site: profileParam || window.location.hostname
    };

    // Chain script loading for non-iframe context
    loadScript(assets.socketio)
      .then(() => loadScript(assets.marked))
      .then(() => loadScript(assets.purify))
      .then(() => loadScript(assets.widget))
      .catch(error => console.error('Testpan Chat Widget failed to load a critical script:', error));
  }
})();