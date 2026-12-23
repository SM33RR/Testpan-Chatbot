(function() {
  /**
   * Testpan India Chatbot Widget
   * Standalone client script that dynamically injects a floating chat widget
   */

  const SITE_ALIASES = {
    testpan: 'testpan',
    testpanindia: 'testpan',

    bmtc: 'bmtc',
    bookmytestcenter: 'bmtc',
    bookmytestcentre: 'bmtc',

    manpower: 'manpower',
    manpowerx: 'manpower',
    mpx: 'manpower'
  };

  const SITE_PROFILES = {
    testpan: {
      key: 'testpan',
      name: 'Testpan India',
      logo: '/logo.png',
      headerLogoBackground: 'transparent'
    },

    bmtc: {
      key: 'bmtc',
      name: 'BookMyTestCenter',
      logo: '/logo2.png',
      headerLogoBackground: 'white'
    },

    manpower: {
      key: 'manpower',
      name: 'ManpowerX',
      logo: '/logo3.png',
      headerLogoBackground: 'white'
    }
  };

  const isIframe = window.self !== window.top;

  // Read the site parameter directly from the config object set by the loader.
  // Get site parameter from the current window's URL (which is the iframe's URL)
  const urlParams = new URLSearchParams(
    isIframe ? window.location.search : window.parent.location.search
  );
  const appParam = urlParams.get('app');
  const isAppMode = appParam !== null;
  let suppliedSite = appParam || urlParams.get('site');

  // Fallback to hostname if no 'site' parameter is explicitly provided
  // In an iframe, this is the parent hostname. Otherwise, it's the current hostname.
  if (!suppliedSite) {
    suppliedSite = isIframe ? safeReferrerHostname() : window.location.hostname;
  }

  // `app=true` is a generic enablement flag, not a profile name. In that
  // case use the embedding site's hostname below to select the profile.
  if (!suppliedSite || String(suppliedSite).toLowerCase() === 'true') {
    suppliedSite = isIframe ? safeReferrerHostname() : window.location.hostname;
  }

  const normalized =
    String(suppliedSite)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

  const key =
    SITE_ALIASES[normalized] ||
    (normalized.includes('manpowerx') && 'manpower') ||
    (normalized.includes('bookmytestcenter') && 'bmtc') ||
    'testpan'; // Default to 'testpan' if no other condition is met

  // Ensure ACTIVE_SITE is never undefined by falling back to the default.
  const ACTIVE_SITE = SITE_PROFILES[key] || SITE_PROFILES['testpan'];
  const isManpower = ACTIVE_SITE.key === 'manpower';
  const isTestpan = ACTIVE_SITE.key === 'testpan';
  const isBmtc = ACTIVE_SITE.key === 'bmtc';

  // Determine serverUrl from the script's own origin.
  // This ensures the widget connects to the same server it was loaded from.
  let serverUrl = window.location.origin;
  const currentScript = document.currentScript;
  if (currentScript) {
    const scriptUrl = new URL(currentScript.src);
    serverUrl = scriptUrl.origin;
  }

  const CONFIG = {
    serverUrl: serverUrl,
    primaryColor: '#0052A3',
    accentColor: '#FF9500',
    widgetTitle: `${ACTIVE_SITE.name} Support`,
    widgetPosition: 'bottom-right',
    autoOpen: false,
    welcomeMessage: 'Hello! How can I help you today?'
  };

  /**
   * Returns a marked.js renderer that (a) always opens links in a new tab,
   * and (b) works whether marked calls renderer.link with the OLD API
   * (three positional args: href, title, text) or the NEW API (a single
   * { href, title, text, tokens } object, standard since marked v13,
   * released June 2024).
   */
  function createLinkOpeningRenderer() {
    const renderer = new window.marked.Renderer();
    renderer.link = function (hrefOrToken, maybeTitle, maybeText) {
      let href, title, text;
      if (hrefOrToken && typeof hrefOrToken === 'object') {
        // marked v13+ single-object API
        href = hrefOrToken.href;
        title = hrefOrToken.title;
        text = hrefOrToken.text;
        if (!text && hrefOrToken.tokens && this.parser && typeof this.parser.parseInline === 'function') {
          text = this.parser.parseInline(hrefOrToken.tokens);
        }
      } else {
        // pre-v13 positional API
        href = hrefOrToken;
        title = maybeTitle;
        text = maybeText;
      }
      text = text || href || '';
      // SECURITY: only allow http(s), mailto and tel links, and escape attributes.
      // Anything else (javascript:, data:, vbscript: ...) is rendered as plain text.
      if (!isSafeUrl(href)) {
        return String(text);
      }
      return `<a target="_blank" rel="noopener noreferrer" href="${escapeAttr(href)}" title="${escapeAttr(title || '')}">${text}</a>`;
    };
    return renderer;
  }

  // ---------------------------------------------------------------------
  // SECURITY HELPERS
  // Everything the bot or the visitor writes is untrusted. Text is turned
  // into HTML only through renderSafeMarkdown(), which ends in DOMPurify.
  // If DOMPurify is not loaded we FAIL CLOSED (escaped text, no HTML).
  // ---------------------------------------------------------------------
  function safeReferrerHostname() {
    try {
      return new URL(document.referrer).hostname;
    } catch (e) {
      return window.location.hostname;
    }
  }

  function getParentOrigin() {
    try {
      return new URL(document.referrer).origin;
    } catch (e) {
      return '*';
    }
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function escapeHtmlWithBreaks(value) {
    return escapeHtml(value).replace(/\n/g, '<br>');
  }

  function isSafeUrl(url) {
    return /^(?:https?:|mailto:|tel:)/i.test(String(url == null ? '' : url).trim());
  }

  const SANITIZE_CONFIG = {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a', 'code',
      'pre', 'blockquote', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'table', 'thead', 'tbody', 'tr', 'th', 'td'
    ],
    ALLOWED_ATTR: ['href', 'title', 'target', 'rel'],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|tel:)/i,
    ALLOW_DATA_ATTR: false
  };

  let sanitizerHookInstalled = false;

  function sanitizeHtml(dirtyHtml) {
    if (!window.DOMPurify || typeof window.DOMPurify.sanitize !== 'function') {
      // Fail closed: show the text, never the markup.
      return escapeHtmlWithBreaks(String(dirtyHtml).replace(/<[^>]*>/g, ''));
    }
    if (!sanitizerHookInstalled) {
      window.DOMPurify.addHook('afterSanitizeAttributes', (node) => {
        if (node.tagName === 'A') {
          node.setAttribute('target', '_blank');
          node.setAttribute('rel', 'noopener noreferrer');
        }
      });
      sanitizerHookInstalled = true;
    }
    return window.DOMPurify.sanitize(String(dirtyHtml), SANITIZE_CONFIG);
  }

  function renderSafeMarkdown(markdownText, markedOptions) {
    const parsed = window.marked.parse(String(markdownText == null ? '' : markdownText), markedOptions);
    return sanitizeHtml(parsed);
  }

  function isValidHistoryButton(button) {
    return button &&
      typeof button.label === 'string' && button.label.length <= 80 &&
      typeof button.value === 'string' && button.value.length <= 200;
  }

  // Widget state
  let socket = null;
  let isWidgetOpen = false;
  let messageHistory = [];
  let setOrbStateFn = null;

  const HISTORY_KEY = 'testpan_chat_history';

  const QUICK_REPLY_COMMANDS = {
    '💻 Our Services': '1',
    '🤝 Partner with us': '2',
    'ℹ️ About Testpan India': '3',
    '⁉️ FAQ': '4',
    '📲 Customer Support': '5',
    '⬅️ Back': '0',
    '🏠 Main Menu': 'menu'
  };

  const TESTPAN_MAIN_MENU_BUTTONS = [
    { label: '💻 Our Services', value: '1' },
    { label: '🤝 Partner with us', value: '2' },
    { label: 'ℹ️ About Testpan India', value: '3' },
    { label: '⁉️ FAQ', value: '4' },
    { label: '📲 Customer Support', value: '5' }
  ];

  const MANPOWER_MAIN_MENU_BUTTONS = [
    { label: '💻 Our Services', value: '1' },
    { label: '🤝 Partner with us', value: '2' },
    { label: 'ℹ️ About ManpowerX', value: '3' },
    { label: '⁉️ FAQ', value: '4' },
    { label: '📲 Customer Support', value: '5' }
  ];

  /**
   * Initializes the widget after ensuring all dependencies (Socket.IO, Marked.js) are loaded.
   * This prevents race conditions where this script executes before its dependencies.
   */
  function init() {
    console.log('chatWidget.js: init() called. Dependencies are pre-loaded.');

    createWidget(window.self !== window.top);

    // rehydrateChat();

    // In floating mode, auto-open if configured.
    if (!isIframe && CONFIG.autoOpen) {
      setTimeout(toggleWidget, 1000);
    }
  }

  function createWidget(isIframe = false) {
    console.log('chatWidget.js: createWidget() called. isIframe:', isIframe);

    // Create main container.
    const widgetContainer = document.createElement('div');
    widgetContainer.id = 'testpan-chat-widget';
    widgetContainer.className =
      `testpan-widget-container${isManpower ? ' manpower-theme' : ''}${isTestpan ? ' testpan-theme' : ''}${isBmtc ? ' bmtc-theme' : ''}`;

    // Only create Siri-style plasma orb launcher outside iframe.
    if (!isIframe) {
      const launcher = document.createElement('button');
      launcher.id = 'testpan-chat-launcher';
      launcher.className = `testpan-launcher ai-orb-launcher${isManpower ? ' manpower-theme' : ''}`;
      launcher.setAttribute('data-state', 'idle');
      launcher.setAttribute('aria-label', 'Open Support Chat');
      launcher.innerHTML = `
        <span class="orb-aura"></span>
        <canvas id="testpan-orb-canvas" width="128" height="128"></canvas>
        <span class="orb-glass"></span>
      `;

      launcher.addEventListener('click', toggleWidget);
      widgetContainer.appendChild(launcher);

      setOrbStateFn = initOrbAnimation(launcher);
    }

    // Create chat window.
    const chatWindow = document.createElement('div');
    chatWindow.id = 'testpan-chat-window';
    chatWindow.className = 'testpan-chat-window';

    // Create header.
    const header = document.createElement('div');
    header.className = 'testpan-chat-header';

    header.innerHTML = `
      <div class="testpan-header-content">
        <div
          class="testpan-logo"
          data-logo-background="${ACTIVE_SITE.headerLogoBackground}"
        >
          <img
            id="testpan-logo-img"
            src="${serverUrl}${ACTIVE_SITE.logo}"
            alt="${ACTIVE_SITE.name} Logo"
            style="display: block;"
          />
        </div>

        <div class="testpan-header-info">
          <h3>${isTestpan ? 'Testpan AI Assistant' : isBmtc ? 'BMTC AI Assistant' : isManpower ? 'ManpowerX AI Assistant' : ACTIVE_SITE.name}</h3>
          ${isTestpan
            ? `<div class="testpan-header-subtitle">
                <span class="testpan-status-indicator online"></span>
                <span class="testpan-status-text">Online • Examination Delivery Support</span>
              </div>`
            : isBmtc
              ? `<div class="testpan-header-subtitle">
                  <span class="testpan-status-indicator online"></span>
                  <span class="testpan-status-text">Online • Exam Center Booking Support</span>
                </div>`
              : isManpower
                ? `<div class="testpan-header-subtitle">
                    <span class="testpan-status-indicator online"></span>
                    <span class="testpan-status-text">Online • Examination Staffing Support</span>
                  </div>`
                : `<span class="testpan-status-indicator online"></span>
                  <span class="testpan-status-text">Online</span>`}
        </div>
      </div>

      ${isAppMode ? '' : `
        <button
          class="testpan-minimize-btn"
          id="testpan-minimize-btn"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M15 5L5 15M5 5L15 15"
              stroke="white"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </button>
      `}
    `;

    // Messages container.
    const messagesContainer = document.createElement('div');
    messagesContainer.id = 'testpan-messages-container';
    messagesContainer.className = 'testpan-messages-container';

    const suggestionsContainer = isTestpan || isBmtc || isManpower ? document.createElement('div') : null;
    if (suggestionsContainer) {
      suggestionsContainer.id = 'testpan-suggestions-container';
      suggestionsContainer.className = 'testpan-suggestions-container';
    }

    // Input area.
    const inputArea = document.createElement('div');
    inputArea.className = 'testpan-input-area';

    inputArea.innerHTML = `
      <input
        type="text"
        id="testpan-message-input"
        class="testpan-message-input"
        placeholder="Type your message..."
      />

      <button
        id="testpan-send-btn"
        class="testpan-send-btn"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M18 2L2 10L18 18L18 2Z"
            fill="white"
          />
        </svg>
      </button>
    `;

    // Assemble chat window.
    chatWindow.appendChild(header);
    chatWindow.appendChild(messagesContainer);
    if (suggestionsContainer) chatWindow.appendChild(suggestionsContainer);
    chatWindow.appendChild(inputArea);

    // Iframe mode.
    if (isIframe) {
      chatWindow.classList.add('open');
      chatWindow.style.width = '100%';
      chatWindow.style.height = '100%';
      chatWindow.style.maxHeight = 'none';
      chatWindow.style.borderRadius = '0';
      chatWindow.style.right = '0';
      chatWindow.style.bottom = '0';
      chatWindow.style.top = '0';
      chatWindow.style.position = 'absolute';

      widgetContainer.style.width = '100%';
      widgetContainer.style.height = '100%';
      widgetContainer.style.top = '0';
      widgetContainer.style.left = '0';
      widgetContainer.style.bottom = '0';
      widgetContainer.style.right = '0';
    }

    // Set global state.
    isWidgetOpen = isIframe;

    widgetContainer.appendChild(chatWindow);

    // Add to page.
    document.body.appendChild(widgetContainer);

    // Setup event listeners.
    requestAnimationFrame(setupEventListeners);

    console.log('chatWidget.js: setupEventListeners() called.');

    if (isIframe) {
      initializeSocket();
    }
  }

  function initOrbAnimation(launcher) {
    const canvas = launcher.querySelector('#testpan-orb-canvas');
    if (!canvas) return function() {};
    const ctx = canvas.getContext('2d');

    const STATES = {
      idle:      { speed: 0.025, amp: 5,  scale: 1.0  },
      listening: { speed: 0.055, amp: 10, scale: 1.08 },
      thinking:  { speed: 0.095, amp: 8,  scale: 1.04 },
      speaking:  { speed: 0.075, amp: 14, scale: 1.12 }
    };

    let current = { ...STATES.idle };
    let target = STATES.idle;
    let phase = 0;

    function setOrbState(state) {
      if (!STATES[state]) return;
      launcher.setAttribute('data-state', state);
      target = STATES[state];
    }

    launcher.addEventListener('mouseenter', () => {
      if (launcher.getAttribute('data-state') === 'idle') setOrbState('listening');
    });

    launcher.addEventListener('mouseleave', () => {
      if (launcher.getAttribute('data-state') === 'listening') setOrbState('idle');
    });

    const waves = [
      { color: 'rgba(56, 189, 248, 0.78)', freq: 3, offset: 0.0 },
      { color: 'rgba(168, 85, 247, 0.72)', freq: 4, offset: 2.1 },
      { color: 'rgba(236, 72, 153, 0.65)', freq: 2, offset: 4.2 }
    ];

    function renderOrb() {
      // Pause canvas draw loop when tab is hidden OR when chat window is open
      if (!document.hidden && !isWidgetOpen) {
        current.speed += (target.speed - current.speed) * 0.08;
        current.amp   += (target.amp - current.amp) * 0.08;
        current.scale += (target.scale - current.scale) * 0.08;
        phase += current.speed;

        const w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2;
        ctx.clearRect(0, 0, w, h);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 56, 0, Math.PI * 2);
        ctx.clip();

        ctx.globalCompositeOperation = 'screen';
        waves.forEach((wave) => {
          ctx.beginPath();
          for (let i = 0; i <= 64; i++) {
            const angle = (i / 64) * Math.PI * 2;
            const r = 34 * current.scale
              + Math.sin(angle * wave.freq + phase + wave.offset) * current.amp
              + Math.cos(angle * 2 - phase * 1.3) * (current.amp * 0.45);
            const x = cx + Math.cos(angle) * r;
            const y = cy + Math.sin(angle) * r;
            i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fillStyle = wave.color;
          ctx.fill();
        });

        const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 32 * current.scale);
        core.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        core.addColorStop(0.5, 'rgba(192, 132, 252, 0.35)');
        core.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(cx, cy, 34 * current.scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      requestAnimationFrame(renderOrb);
    }

    renderOrb();
    return setOrbState;
  }

  function setupEventListeners() {
    const input = document.getElementById('testpan-message-input');
    const sendBtn = document.getElementById('testpan-send-btn');
    const minimizeBtn = document.getElementById('testpan-minimize-btn');

    if (input) {
      input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          sendMessage();
        }
      });
    }

    if (sendBtn) {
      sendBtn.addEventListener('click', sendMessage);
    }

    if (minimizeBtn) {
      minimizeBtn.addEventListener('click', toggleWidget);
    }
  }

  function toggleWidget() {
    const chatWindow = document.getElementById('testpan-chat-window');
    const launcher = document.getElementById('testpan-chat-launcher');
    const isIframe = window.self !== window.top;

    // Iframe mode.
    if (isIframe && chatWindow) {
      window.parent.postMessage('testpan-chat-close', getParentOrigin());
      return;
    }

    // Normal widget mode.
    if (chatWindow && launcher) {
      isWidgetOpen = !isWidgetOpen;
      chatWindow.classList.toggle('open', isWidgetOpen);
      launcher.classList.toggle('hidden', isWidgetOpen);

      if (!isWidgetOpen && setOrbStateFn) {
        setOrbStateFn('idle');
      }

      if (isWidgetOpen && !socket) {
        initializeSocket();
      }

      if (isWidgetOpen) {
        const input = document.getElementById('testpan-message-input');
        if (input) {
          input.focus();
        }
      }
    }
  }

  function initializeSocket() {
    if (socket && socket.connected) {
      return;
    }

    console.log('chatWidget.js: Initializing Socket.io connection...');
    try {
      console.log(`Initializing Socket.io connection to: ${CONFIG.serverUrl} for site: ${ACTIVE_SITE.key}`);
      socket = io(CONFIG.serverUrl, {
        query: {
          site: ACTIVE_SITE.key
        },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000
      });

      socket.on('connect', () => {
        console.log('Connected to chat server');
        addSystemMessage(`Connected to ${ACTIVE_SITE.name} support`);
      });

      socket.on('bot_message', (data) => {
        removeTypingIndicator();
        addBotMessage(data.text, data.buttons);
      });

      socket.on('bot_status_update', (data) => {
        if (data && data.text) {
          addSystemMessage(data.text);
        }
      });

      // Streamed AI response chunks.
      socket.on('bot_chunk', (data) => {
        if (!data || !data.chunk) {
          return;
        }

        const container = document.getElementById('testpan-messages-container');
        if (!container) {
          return;
        }

        const messages = container.querySelectorAll('.testpan-bot-message');
        const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
        const lastMessageText = lastMessage ? lastMessage.querySelector('.testpan-message-text') : null;

        if (!lastMessage || !lastMessageText) {
          return;
        }

        const updatedText = (lastMessage.dataset.rawText || '') + data.chunk;
        lastMessage.dataset.rawText = updatedText;

        if (typeof window.marked !== 'undefined' && typeof window.marked.parse === 'function') {
          try {
            lastMessageText.innerHTML = renderSafeMarkdown(
              updatedText,
              { renderer: createLinkOpeningRenderer() }
            );
          } catch (e) {
            lastMessageText.innerHTML = escapeHtmlWithBreaks(updatedText);
          }
        } else {
          lastMessageText.innerHTML = escapeHtmlWithBreaks(updatedText);
        }

        scrollToBottom();
      });

      socket.on('bot_typing', showTypingIndicator);

      socket.on('disconnect', () => {
        addSystemMessage('Disconnected from server');
        socket = null;
      });

      socket.on('connect_error', (error) => {
        console.error('Connection error:', error);
        addSystemMessage('Connection error. Retrying...');
      });

      socket.on('error', (error) => {
        console.error('Socket error:', error);
        addSystemMessage('Connection error: ' + error.message);
      });
    } catch (error) {
      console.error('Failed to initialize socket:', error);
      addSystemMessage('Failed to connect to chat server');
    }
  }

  function sendMessage() {
    const input = document.getElementById('testpan-message-input');
    if (!input) {
      return;
    }

    const message = input.value.trim();
    if (message) {
      sendUserMessage(message);
      input.value = '';
    }
  }

  function sendUserMessage(message, displayText = message) {
    if (!socket || !socket.connected) {
      addSystemMessage(`Connecting to ${ACTIVE_SITE.name} support. Please try again in a moment.`);
      return;
    }

    document.querySelectorAll('#testpan-suggestions-container .testpan-quick-reply-btn')
      .forEach(button => { button.disabled = true; });
    addUserMessage(displayText);
    showTypingIndicator();

    socket.emit('user_message', {
      message,
      source: 'quick_reply'
    });
  }

  function sendQuickReply(button) {
    const command = String(
      button?.value ??
      QUICK_REPLY_COMMANDS[button?.label] ??
      button?.label ??
      ''
    ).trim();

    if (!command) {
      return;
    }

    sendUserMessage(command, button.label || command);
  }

  function addUserMessage(text) {
    const container = document.getElementById('testpan-messages-container');
    if (!container) {
      return;
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = 'testpan-message testpan-user-message';
    messageDiv.textContent = text;

    container.appendChild(messageDiv);
    scrollToBottom();

    messageHistory.push({
      type: 'user',
      text
    });

    // saveChatHistory();
  }

  function addBotMessage(text, buttons = []) {
    const container = document.getElementById('testpan-messages-container');
    if (!container) {
      return;
    }

    removeTypingIndicator();
    const suggestionsContainer = document.getElementById('testpan-suggestions-container');

    const messageDiv = document.createElement('div');
    messageDiv.className = 'testpan-message testpan-bot-message';
    messageDiv.dataset.rawText = text || '';

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'testpan-bot-avatar';
    avatarDiv.innerHTML = `
      <img
        class="testpan-avatar-img"
        src="${ACTIVE_SITE.logo}"
        alt="${ACTIVE_SITE.name} bot"
        onerror="this.style.display='none';"
      />
    `;
    messageDiv.appendChild(avatarDiv);

    const contentDiv = document.createElement('div');
    contentDiv.className = 'testpan-message-content';

    const textDiv = document.createElement('div');
    textDiv.className = 'testpan-message-text';

    if (typeof window.marked !== 'undefined' && typeof window.marked.parse === 'function') {
      const renderer = createLinkOpeningRenderer();
      try {
        textDiv.innerHTML = renderSafeMarkdown(text || '', { renderer });
      } catch (e) {
        textDiv.innerHTML = escapeHtmlWithBreaks(text || '');
      }
    } else {
      textDiv.innerHTML = escapeHtmlWithBreaks(text || '');
    }

    contentDiv.appendChild(textDiv);

    if (buttons && buttons.length > 0) {
      if (isTestpan) {
        renderTestpanSuggestions(buttons);
      } else if (isBmtc) {
        renderBmtcSuggestions(buttons);
      } else if (isManpower) {
        renderManpowerSuggestions(buttons);
      } else {
        const buttonsDiv = document.createElement('div');
        buttonsDiv.className = 'testpan-message-buttons';
        buttons.forEach(button => {
          const buttonEl = createQuickReplyButton(button);
          buttonsDiv.appendChild(buttonEl);
        });
        contentDiv.appendChild(buttonsDiv);
      }
    } else if (isTestpan) {
      renderTestpanSuggestions();
    } else if (isBmtc) {
      renderBmtcSuggestions();
    } else if (isManpower) {
      renderManpowerSuggestions();
    }

    messageDiv.appendChild(contentDiv);
    container.appendChild(messageDiv);

    messageDiv.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  function createQuickReplyButton(button) {
    const buttonEl = document.createElement('button');
    buttonEl.className = 'testpan-quick-reply-btn';
    buttonEl.textContent = button.label;
    buttonEl.type = 'button';
    buttonEl.addEventListener('click', () => {
      buttonEl.disabled = true;
      sendQuickReply(button);
    }, { once: true });
    return buttonEl;
  }

  function renderTestpanSuggestions(responseButtons = []) {
    const suggestionsContainer = document.getElementById('testpan-suggestions-container');
    if (!suggestionsContainer) return;

    const persistentValues = new Set([
      ...TESTPAN_MAIN_MENU_BUTTONS.map(button => button.value),
      'menu'
    ]);
    const persistentLabels = new Set(TESTPAN_MAIN_MENU_BUTTONS.map(button => button.label));
    const additionalButtons = responseButtons.filter(button =>
      button &&
      typeof button.label === 'string' &&
      !persistentLabels.has(button.label) &&
      !persistentValues.has(String(button.value ?? ''))
    );
    const buttonsDiv = document.createElement('div');
    buttonsDiv.className = 'testpan-message-buttons';

    [...TESTPAN_MAIN_MENU_BUTTONS, ...additionalButtons].forEach(button => {
      buttonsDiv.appendChild(createQuickReplyButton(button));
    });

    suggestionsContainer.replaceChildren(buttonsDiv);
  }

  function renderBmtcSuggestions(responseButtons = []) {
    const suggestionsContainer = document.getElementById('testpan-suggestions-container');
    if (!suggestionsContainer) return;

    const buttonsDiv = document.createElement('div');
    buttonsDiv.className = 'testpan-message-buttons';
    responseButtons
      .filter(button => button && typeof button.label === 'string')
      .forEach(button => buttonsDiv.appendChild(createQuickReplyButton(button)));
    suggestionsContainer.replaceChildren(buttonsDiv);
  }

  function renderManpowerSuggestions(responseButtons = []) {
    const suggestionsContainer = document.getElementById('testpan-suggestions-container');
    if (!suggestionsContainer) return;

    const persistentValues = new Set(MANPOWER_MAIN_MENU_BUTTONS.map(button => button.value));
    const persistentLabels = new Set(MANPOWER_MAIN_MENU_BUTTONS.map(button => button.label));
    const additionalButtons = responseButtons.filter(button =>
      button &&
      typeof button.label === 'string' &&
      !persistentLabels.has(button.label) &&
      !persistentValues.has(String(button.value ?? ''))
    );
    const buttonsDiv = document.createElement('div');
    buttonsDiv.className = 'testpan-message-buttons';
    [...MANPOWER_MAIN_MENU_BUTTONS, ...additionalButtons]
      .forEach(button => buttonsDiv.appendChild(createQuickReplyButton(button)));
    suggestionsContainer.replaceChildren(buttonsDiv);
  }

  function showTypingIndicator() {
    const container = document.getElementById('testpan-messages-container');
    if (!container) {
      return;
    }

    removeTypingIndicator();

    const typingDiv = document.createElement('div');
    typingDiv.id = 'testpan-typing-indicator';
    typingDiv.className = 'testpan-message testpan-bot-message testpan-typing-indicator';
    typingDiv.innerHTML = `
      <div class="testpan-message-bubble">
        <div class="typing-dots">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    `;

    container.appendChild(typingDiv);
    typingDiv.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });

    return typingDiv;
  }

  function removeTypingIndicator() {
    const typingDiv = document.getElementById('testpan-typing-indicator');
    if (typingDiv) {
      typingDiv.remove();
    }
  }

  function addSystemMessage(text) {
    const container = document.getElementById('testpan-messages-container');
    if (!container) {
      return;
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = 'testpan-message testpan-system-message';
    messageDiv.textContent = text;

    container.appendChild(messageDiv);
    scrollToBottom();
  }

  function scrollToBottom() {
    const container = document.getElementById('testpan-messages-container');
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }

  function getInput() {
    return document.getElementById('testpan-message-input');
  }

  function saveChatHistory() {
    try {
      const recentHistory = messageHistory.slice(-20);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(recentHistory));
    } catch (error) {
      console.error('Could not save chat history:', error);
    }
  }

  function rehydrateChat() {
    try {
      const savedHistory = localStorage.getItem(HISTORY_KEY);
      if (!savedHistory) return;

      const parsed = JSON.parse(savedHistory);
      if (!Array.isArray(parsed)) throw new Error('History is not an array');

      const history = parsed.slice(-20).filter(msg =>
        msg &&
        (msg.type === 'user' || msg.type === 'bot') &&
        typeof msg.text === 'string' &&
        msg.text.length <= 5000
      ).map(msg => ({
        type: msg.type,
        text: msg.text,
        buttons: Array.isArray(msg.buttons) ? msg.buttons.filter(isValidHistoryButton).slice(0, 10) : []
      }));

      messageHistory = history;
      history.forEach(msg => {
        if (msg.type === 'user') {
          addUserMessage(msg.text);
        } else if (msg.type === 'bot') {
          addBotMessage(msg.text, msg.buttons);
        }
      });
    } catch (error) {
      console.error('Could not rehydrate chat from localStorage:', error);
      localStorage.removeItem(HISTORY_KEY);
    }
  }

  function clearChatHistory() {
    localStorage.removeItem(HISTORY_KEY);
    const container = document.getElementById('testpan-messages-container');
    if (container) container.innerHTML = '';
  }

  // Wait for the DOM to be ready before starting the bootstrap process.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();