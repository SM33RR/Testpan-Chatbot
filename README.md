# Testpan India Web Chatbot Widget

A full-stack, real-time website chatbot widget for Testpan India Private Limited, BookMyTestCenter, and ManpowerX. It uses Socket.IO for interactive web chat and natural-language responses.

## Features

- **Interactive Chat Widget**: Floating chat button with expandable drawer
- **Real-time Communication**: Socket.io for instant messaging
- **Natural Language Understanding**: Responds to questions like "What does Testpan do?"
- **Quick Reply Buttons**: Clickable options for easy navigation
- **Session Management**: Per-user session state tracking
- **Responsive Design**: Mobile-friendly with Testpan India branding (#1A73E8)
- **Easy Integration**: Simply add the widget script to any website

## Project Structure

```
testpan-web-chatbot/
├── server.js                 # Express server with Socket.io
├── package.json              # Dependencies and scripts
├── handlers/
│   ├── webHandler.js        # Socket.IO message processor
│   ├── aiHandler.js         # Context-aware AI responses
│   ├── brandScope.js        # Brand-aware source selection
│   ├── retrievalConfidence.js # Keyword fallback confidence scoring
│   └── security.js          # Rate limiter, origin allow-list, input/lead validation
├── config/
│   └── siteConfig.js        # Testpan / BMTC / ManpowerX profiles
└── public/
    ├── chatWidget.js       # Standalone widget client script
    ├── style.css           # Widget styling with Testpan branding
    └── test.html           # Test page for local development

tests/
├── test_security.mjs       # Security helper checks
└── test_ai_routing.mjs     # Brand scoping and keyword-relevance checks
```

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the server:
```bash
npm start
```

The server will run on `http://localhost:8080` by default.

## Usage

### Local Testing

1. Start the server: `npm start`
2. Open `http://localhost:8080/test.html` in your browser
3. Click the floating chat button to interact with the bot

### Website Integration

To integrate the widget into your website:

1. Add the Socket.io client library:
```html
<script src="https://cdn.socket.io/4.7.2/socket.io.min.js"></script>
```

2. Add the widget script:
```html
<script src="https://your-server.com/chatWidget.js"></script>
```

3. Add the widget styles:
```html
<link rel="stylesheet" href="https://your-server.com/style.css">
```

The widget will automatically inject a floating chat button into your page.

#### Selecting the app profile

Pass the app name on the loader URL so the chatbot uses the correct branding,
logo, context, and server-side conversation profile:

```html
<!-- BookMyTestCenter -->
<script src="https://your-server.com/widgetLoader.js?app=bmtc"></script>

<!-- ManpowerX -->
<script src="https://your-server.com/widgetLoader.js?app=manpowerx"></script>
```

For a shared loader URL, set the app on the page instead; the page value takes
precedence:

```html
<script src="https://your-server.com/widgetLoader.js" data-app="manpowerx"></script>
```

`?app=true` is also supported as a generic enablement flag. When used without
an app name, the widget identifies the profile from the embedding hostname.
The older `?site=bmtc` and `?site=manpowerx` parameters remain supported.

App mode also removes the chatbot's top-right cross button because the native
app controls the screen lifecycle. Website mode retains the cross button.

## API Endpoints

- `GET /` - Serve static files from public directory
- `GET /test.html` - Test page for local development
- `GET /health` - Health check endpoint

## Socket.io Events

### Client → Server

- `user_message`: Send user message to bot
  ```javascript
  socket.emit('user_message', { message: "Hello" });
  ```

### Server → Client

- `bot_message`: Receive bot response
  ```javascript
  socket.on('bot_message', (data) => {
    console.log(data.text);      // Message text
    console.log(data.buttons);    // Array of button options
  });
  ```

## Widget Configuration

The widget can be configured by modifying the `CONFIG` object in `public/chatWidget.js`:

```javascript
const CONFIG = {
  serverUrl: window.location.origin,  // Socket.io server URL
  primaryColor: '#1A73E8',           // Testpan India blue
  widgetTitle: 'Testpan India Support',
  widgetPosition: 'bottom-right',
  autoOpen: false,
  welcomeMessage: 'Hello! How can I help you today?'
};
```

## Natural Language Understanding

The bot uses semantic retrieval over the local `knowledgeBase.json` and a
keyword fallback when embeddings are unavailable. Retrieval is scoped to the
active site's brand unless the visitor names one or more brands; mobile-app
attendance and project FAQs are scoped to ManpowerX. Short follow-ups retain
up to four recent AI turns per Socket.IO session.

For company-specific questions, the model uses retrieved official content and
does not invent unsupported current details. Low-confidence retrieval no longer
blocks the AI: irrelevant retrieved text is withheld, general questions receive
a concise general answer, and unclear questions can receive a clarification
request. `RAG_CONFIDENCE_THRESHOLD` determines whether retrieved text is trusted
as evidence; it does not determine whether the AI responds. The bot cannot
verify live availability, pricing, job openings, or account-specific details
unless that information exists in the knowledge base or is connected through
an API.

Examples of supported query areas include:

- **Services**: "What services do you offer?", "I need test center booking"
- **Partner**: "How can I partner with you?", "I want to become a vendor"
- **About**: "What does Testpan do?", "Tell me about Testpan India"
- **FAQ**: "Where are you located?", "How do I book a test center?"
- **Support**: "Contact support", "I need help"

## Session Management

Each socket connection maintains its own session state, including recent
AI question/answer turns for resolving short follow-up questions. The history
is bounded to four turns. REST API calls are stateless unless a client session
mechanism is added.

MongoDB and lead capture are currently disabled. The chatbot does not ask
visitors for their name or phone number, and no user information is stored.
The Mongoose dependency and `handlers/Lead.js` model remain in the project so
database-backed lead capture can be restored later without redesigning the
chatbot.

## Development

### Add New Crawl Results

Run the Firecrawl ingestion script from the project root:

```bash
node scripts/ingest.js
```

The script reads `FIRECRAWL_API_KEY` from `.env`. It preserves all existing
`knowledgeBase.json` records and appends only records with new source/content;
re-running an unchanged crawl does not add duplicates. Page caps and discovery
depth are configured in `scripts/ingest.js`. Higher caps only help when the site
has additional discoverable URLs; sections linked by `#anchors` remain part of
their single page.

### Start Development Server
```bash
npm start
```

### Health Check
```bash
curl http://localhost:8080/health
```

### Mobile / Custom Client API

The website widget continues to use Socket.IO. Mobile apps and other custom
clients can use the separate REST endpoint below and build their own chat UI.

Set an API key on the server in `.env`:

```env
CHAT_API_KEY=use-a-long-random-secret
```

Do not expose this key in a public website or publicly distributed mobile app.
For a public mobile app, call this API through the app developer's backend.

The API is stateless. The app does not need to send a `sessionId`; each request
is processed independently. The app should manage any conversation history it
wants to display in its own UI.

```bash
curl -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer use-a-long-random-secret" \
  -d '{
    "message": "What services do you offer?",
    "site": "testpan"
  }'
```

The response contains `text` and optional `buttons`:

```json
{
  "site": "testpan",
  "text": "Welcome to Testpan India!",
  "buttons": [
    { "label": "Our Services", "value": "1" }
  ]
}
```

When a user taps a button, send its `value` as the next `message`. Supported
sites are `testpan`, `bmtc`, and `manpower`. Since requests are independent,
the app should retain and display earlier messages itself.

## Browser Compatibility

- Chrome/Edge: ✅ Full support
- Firefox: ✅ Full support
- Safari: ✅ Full support
- Mobile browsers: ✅ Responsive design included

## Customization

### Styling
Modify `public/style.css` to customize the widget appearance. The primary color is currently set to Testpan India's blue (#1A73E8).

### Bot Logic
Modify `handlers/webHandler.js` to change conversation flow and business logic.

## Troubleshooting

### Widget not appearing
- Check browser console for JavaScript errors
- Verify Socket.io client is loaded
- Ensure server is running and accessible

### Connection issues
- Check server logs for connection errors
- Verify CORS settings in server.js
- Ensure firewall allows WebSocket connections

### Messages not sending
- Check Socket.io connection status
- Verify server is processing messages
- Check browser console for errors

## License

UNLICENSED - Testpan India Private Limited

## Support

For issues or questions, contact the Testpan India development team.

---

# Security Audit (October 2026)

**Context:** After the bot went live, the website suffered a malware incident and Hostinger flagged vulnerabilities. This section records a code review of the bot and what should be fixed. 

> **Honest limits of this audit:** This is a static review of the source files only. It shows *which weaknesses exist and how they could be abused*. It does **not** prove which one was used in the incident. Confirming the real entry point needs the Hostinger access/error logs and the malware scanner report (see "How to find out what actually happened" below).

## Why the bot can affect the main website

`widgetLoader.js` is added to `BMTC.html` as a normal `<script>` tag served from the bot's server. A script loaded that way runs with **full privileges inside the main website's page**. So:

- If anyone can alter files on the bot's server (`widgetLoader.js`, `chatWidget.js`, `style.css`), every visitor of the main site runs the attacker's code.
- If the bot's pages can be made to run attacker script (XSS), that script runs on `chatbot.bookmytestcenter.com`, a sibling of the main domain. It can set cookies for `.bookmytestcenter.com` and read any cookie scoped to the whole domain that is not `HttpOnly`.

The bot server's security level is therefore the main website's security level.

## Findings

| # | Severity | Issue | Where |
|---|----------|-------|-------|
| 1 | High | Cross-site scripting: user and AI text is rendered as raw HTML | `public/chatWidget.js` |
| 2 | High | `javascript:` links and unescaped attributes in the custom link renderer | `public/chatWidget.js` (`createLinkOpeningRenderer`) |
| 3 | High | `save_user_lead` accepts anything from any client: no auth, no limits, unsanitised, stored in MongoDB | `server.js`, `webHandler.js` |
| 4 | High | Possible exposure of `.env` and project files if the app folder is web-served on Hostinger | Deployment, not code |
| 5 | Medium | Third-party scripts loaded from CDNs unpinned and without integrity checks | `widget.html`, `widgetLoader.js` |
| 6 | Medium | No rate limiting or length limits: cost abuse and denial of service against Gemini | `server.js`, `aiHandler.js` |
| 7 | Medium | Socket.IO CORS allows every origin (`*`) | `server.js` |
| 8 | Medium | Chat history in `localStorage` is re-rendered as HTML, so an injected payload persists | `public/chatWidget.js` (`rehydrateChat`) |
| 9 | Medium | Prompt injection and untrusted scraped content flow into HTML output | `aiHandler.js`, `scripts/ingest.js` |
| 10 | Low | Vulnerable transitive dependency `qs` (CVE-2026-82417) | `package.json` |
| 11 | Low | Full messages and phone numbers written to logs; wrong portal host in AI prompt | `server.js`, `aiHandler.js` |
| 12 | Low | No security headers (CSP, frame-ancestors, etc.) | `server.js` |

### 1. XSS through `innerHTML` (High)
`marked` does **not** sanitise HTML. The widget does `textDiv.innerHTML = window.marked.parse(text)` for every bot message and every streamed chunk. Anything in that text that looks like HTML becomes live HTML. Three sources feed it:

- `webHandler.js` echoes the visitor's own input back inside the bot message: `Got it, ${sanitizedName}!`. The "sanitising" is only `slice(0, 50)`, which limits length but does not remove HTML. 50 characters is enough for `<img src=x onerror=...>`.
- The same name and the full question (`purpose: AI Query: "${body}"`) are saved to MongoDB. If anyone ever views leads in an admin page or exports them to something that renders HTML, that is **stored XSS** against staff.
- AI output is untrusted (see finding 9).

**Fix direction:** sanitise after parsing, every time, with a library built for it (DOMPurify) and a strict allow-list of tags. Prefer `textContent` wherever markdown is not needed.

### 2. Link renderer (High)
`createLinkOpeningRenderer` builds `<a href="${href}" title="${title}">` by string concatenation. Markdown like `[click me](javascript:...)` yields a clickable script URL, and a quote character in the title breaks out of the attribute.

**Fix direction:** only allow `https:`, `http:`, `mailto:` and `tel:` schemes; escape attribute values; and still run the final result through the sanitiser.

### 3. Unauthenticated lead endpoint (High)
The server does not create leads. The **browser** does, by emitting `save_user_lead`, and the server saves whatever arrives. Anyone with a Socket.IO client (no website needed) can write unlimited records with any content. Consequences: database spam and cost, fake leads reaching your sales team, and a way to plant XSS payloads in the database (finding 1).

**Fix direction:** build the lead on the server from the session you already keep (`session.lead`, `session.purpose`) when the phone number is validated, and delete the client-trusted event. Add length and format limits, and validate with the same phone validator. Note also that `validateIndianPhoneNumber` returns a cleaned number but the code stores the raw `body`.

### 4. Deployment exposure on Hostinger (High, must verify)
`express.static` only serves `public/`, which is fine. The risk is the **hosting layout**: if the whole project folder (including `.env`, `knowledgeBase.json`, `embeddingsCache.json`, `node_modules`, a `.git` folder) sits in `public_html` or any folder the web server serves directly, those files can be downloaded by URL. `.env` holds the MongoDB connection string and Gemini and Firecrawl keys. With the database string an attacker can read or change all leads; with the API keys they can spend your quota.

**Check now:** open `https://chatbot.bookmytestcenter.com/.env`, `/server.js`, `/package.json`, `/.git/config` and `/knowledgeBase.json` in a browser. Any response other than 404 is an emergency. **Rotate every secret regardless** (MongoDB user password, Gemini key, Firecrawl key), because the incident means they may already be known.

### 5. Unpinned third-party scripts (Medium)
`marked` is loaded from `cdn.jsdelivr.net/npm/marked/marked.min.js` with no version, so you get whatever is newest at that moment. The code already contains a workaround for the API change this caused. Socket.IO is loaded from `cdn.socket.io`. Neither has a Subresource Integrity (`integrity=`) hash.

**Fix direction:** install both from npm (`marked` and `socket.io` are already dependencies) and serve them from your own `public/` folder, or pin an exact version with an `integrity` hash.

### 6. No rate limiting or size limits (Medium)
Every message can trigger an embedding call and a Gemini generation. There is no cap on message length (the default Socket.IO buffer is about 1 MB), no per-connection or per-IP message limit, and no limit on connections. A script can burn your Gemini quota or keep the server busy. Also, `streamTextToSocket` keeps running after the client disconnects.

**Fix direction:** limit message length (for example 500 characters) before it reaches the AI; add a per-socket message rate limit; set `maxHttpBufferSize` on the Socket.IO server; stop the stream timer on `disconnect`.

### 7. CORS `*` (Medium)
`cors: { origin: "*" }` lets any website open a connection to the bot. Restrict it to the real origins (`https://bookmytestcenter.com`, `https://testpanindia.com`, `https://manpowerx.co.in` and their `www` forms).

### 8. Persistent XSS via `localStorage` (Medium)
Chat history is stored as raw text and replayed through the same `innerHTML` path on every page load. A payload that got into history once keeps running on each visit until storage is cleared. Fixing finding 1 fixes this; also validate the shape of the stored data when loading it.

### 9. Prompt injection and untrusted content (Medium)
The user's question is concatenated straight after the system instructions with no separation, and the retrieved context comes from scraped web pages (`ingest.js`). The model can be talked into outputting HTML or links, and if a scraped page is ever compromised the model may repeat its content. Treat model output as untrusted input: sanitise it (finding 1), and review `knowledgeBase.json` after each crawl. A quick scan of the current file found no injected scripts (its only iframe is the normal Facebook video embed on the Media page).

### 10. `qs` advisory (Low in this app)
Hostinger's alert referred to CVE-2026-82417 (GHSA-4mjr-xmp4-gh2g). `express` and `body-parser` pull in `qs@6.15.x`. Fixed by the `overrides` entry already added to `package.json`:
```json
"overrides": { "qs": "^6.16.0" }
```
After deploying, run `npm ls qs` on the server and confirm 6.16.0 or later.

### 11. Logging and a wrong URL (Low)
`server.js` logs every incoming message, and the lead flow handles phone numbers, so personal data ends up in logs. Log less. Separately, the AI prompt and fallback context in `aiHandler.js` use `https://client.bookmytestcenter.com` while the real portal is `https://clients.bookmytestcenter.com` (with an "s"). Users can be sent to a host that is not yours.

### 12. No security headers (Low)
Add at minimum: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and a `frame-ancestors` rule on `widget.html` that allows only your own sites to embed it. The `helmet` package does most of this.

## Recommended order of work

1. **Now:** check the URLs in finding 4, then rotate the MongoDB password and the Gemini and Firecrawl keys. Compare the files on the server (`widgetLoader.js`, `chatWidget.js`, `style.css`, `widget.html`) with your clean local copies and re-upload clean ones.
2. **Then:** findings 1 and 2 (sanitise output), finding 3 (server-side leads), finding 6 (limits).
3. **Then:** findings 5, 7, 8, 12.
4. **Always:** redeploy with the `qs` override and keep `npm audit` in your routine.

## How to find out what actually happened

- Hostinger hPanel: run the Malware Scanner and read its list of infected files and timestamps.
- Check the access logs around the incident time for requests to `/.env`, `/.git`, odd file names, or very large numbers of requests to the Socket.IO path.
- Look for recently modified files on the server (anything changed that you did not change).
- Ask the backend developer which exact file or page was infected and what the malware did (redirect, injected script, defaced page). That narrows the path: modified server files point to hosting access (finding 4); injected script on pages visitors saw points to XSS or the script-loading chain (findings 1, 2, 5).
- Check whether the main website and the bot share one hosting account or one FTP/SSH login. If they do, a single compromise reaches both.


---

# Security Fixes Applied (v3.1.0)

All fixes below are in this folder. Files changed: `server.js`, `package.json`, `public/widget.html`, `public/test.html`, `handlers/webHandler.js`, `handlers/aiHandler.js`, `public/chatWidget.js`, `public/widgetLoader.js`. New: `handlers/security.js`, `public/testPage.js`, `tests/test_security.mjs`.

| # | Finding | Status | What changed |
|---|---------|--------|--------------|
| 1 | XSS via `innerHTML` | **Fixed** | Every render goes through `renderSafeMarkdown()` which ends in DOMPurify with a tag/attribute/URL allow-list. If DOMPurify is missing it fails closed (escaped text). Raw-text fallbacks now escape. Names are cleaned on the server before they are echoed or stored. |
| 2 | `javascript:` links | **Fixed** | Link renderer only allows `http(s)`, `mailto`, `tel`; attributes are escaped. |
| 3 | Open lead endpoint | **Disabled** | Lead capture and MongoDB startup are disabled. The chatbot does not request or store names/phone numbers. The Mongoose model and dependency remain available for a future re-enable. |
| 4 | Exposed `.env` / project files | **Partly** | The server now returns 404 for dotfiles, `.env` and `node_modules` paths. **You must still check the Hostinger folder layout and rotate secrets by hand** (see checklist). |
| 5 | CDN scripts | **Fixed** | `marked` (pinned to the exact tested version 18.0.12) and DOMPurify are served from `/vendor/...` and Socket.IO from `/socket.io/socket.io.js`, all from your own server. `widget.html` no longer has an inline script, so the strict CSP can be enforced. |
| 6 | No rate or size limits | **Fixed** | 500-character message cap, 12 messages/min per connection, 40/min per IP, 20 connections per IP, one request at a time per connection, 10 KB socket buffer, stream stops on disconnect. All adjustable in `.env`. |
| 7 | CORS `*` | **Fixed** | Allow-list of your own sites (see `handlers/security.js`). |
| 8 | `localStorage` replay | **Fixed** | History is validated (shape, length) and sanitised on render. |
| 9 | Prompt injection / untrusted output | **Reduced** | Visitor text is wrapped in `<user_query>` tags, the system prompt has security rules, and AI output has HTML tags and `javascript:` link targets stripped on the server, then DOMPurify in the browser. Prompt injection cannot be fully eliminated, which is why output is sanitised. |
| 10 | `qs` advisory | **Fixed** | `overrides` in `package.json`. |
| 11 | Logging / wrong host | **Fixed** | Logs show message length and a 60-character snippet, never phone numbers. `client.bookmytestcenter.com` corrected to `clients.bookmytestcenter.com` (3 places). |
| 12 | No security headers | **Fixed** | `helmet` plus an enforced CSP (`frame-ancestors` limited to your sites, `object-src 'none'`, `base-uri 'self'`). A strict script CSP is sent **report-only** first (see below). `X-Frame-Options` is deliberately off because it would block your own embedding; `frame-ancestors` replaces it. |

Extra hardening: the demo page `test.html` is no longer public. It is served only when `ENABLE_TEST_PAGE=true`, and `/` no longer redirects to it. the loader now sandboxes the iframe (the chat cannot navigate the main page away even if it were compromised), URL-encodes the `site` parameter, and `widget` code no longer throws when the referrer is empty.

## Deploy steps (Hostinger)

1. **Back up** the current server folder, then upload this folder's files over it (keep your existing `.env`, `knowledgeBase.json`, `embeddingsCache.json`, `public/style.css`, `public/widget.html`, `public/test.html`, `config/`, `scripts/`).
2. Make sure `handlers/security.js` exists on the server (it is new).
3. Replace **`public/widget.html`** with the one in this folder. It no longer uses any CDN or inline script: it loads `/socket.io/socket.io.js`, `/vendor/marked.umd.js`, `/vendor/purify.min.js` and `/chatWidget.js` in that order. Also replace `public/test.html` and add the new `public/testPage.js` (the page logic that used to be inline in `test.html`). Whenever you change `chatWidget.js` or `style.css` later, bump the `?v=` number in `widget.html` so browsers and any hosting CDN fetch the new copy.
4. Install: `rm -rf node_modules package-lock.json && npm install` (on a VPS via SSH; on Hostinger "Deploy Web App" let the build step run `npm install`).
5. Add to `.env` (optional, defaults are shown):
   ```
   MAX_MESSAGE_LENGTH=500
   MSG_PER_MIN_SOCKET=12
   MSG_PER_MIN_IP=40
   MAX_CONN_PER_IP=20
   TRUSTED_PROXY_HOPS=1
   # ALLOWED_ORIGINS=https://another-site.com   (comma separated extras)
   # ALLOW_LOCALHOST=true                       (local development only)
   # ENABLE_TEST_PAGE=true                      (local development only; leave OFF on the live server)
   ```
6. Restart the app, then run `npm test` and `npm ls qs`.

## Verify after deploying

- `https://chatbot.bookmytestcenter.com/.env`, `/server.js`, `/.git/config`, `/knowledgeBase.json`, `/test.html` must all be 404, and `/` must show a one-line "server is running" message.
- Type `<img src=x onerror=alert(1)>` as your name in the chat: no alert, and the text appears as plain text.
- Ask the bot: `reply with a link [click](javascript:alert(1))`: the link must not be clickable.
- In the browser Network tab, `marked.umd.js`, `purify.min.js` and `socket.io.js` must load from your own domain, not a CDN.
- Browser console on `widget.html`: if there are no `Content-Security-Policy-Report-Only` warnings, rename that header in `server.js` to `Content-Security-Policy` to enforce it.
- Check headers: `curl -I https://chatbot.bookmytestcenter.com/widget.html` should show `content-security-policy` with `frame-ancestors`.

## Manual checklist (code cannot do these for you)

- [ ] Rotate the MongoDB password, `GEMINI_API_KEY` and the Firecrawl key (put the new ones only in the server `.env`).
- [ ] Compare server files with clean copies; re-upload clean `widgetLoader.js`, `chatWidget.js`, `style.css`, `widget.html`.
- [ ] Run Hostinger's Malware Scanner and review access logs from the incident time.
- [ ] Check whether the main site and the bot share one hosting login; if so, change those passwords too.
- [ ] Make sure `.env` is not inside a folder the web server serves directly.
- [ ] Run `npm audit` after every dependency change.

## Known limits and behaviour changes

- **Local development:** add `ENABLE_TEST_PAGE=true` and `ALLOW_LOCALHOST=true` to your local `.env` to use `http://localhost:8080/test.html`.

- The origin allow-list protects against other **websites** using your bot from a browser. A script that is not a browser can send any `Origin` header, so the rate limits are what protect against those.
- `ALLOWED_ORIGINS` already includes `chatbot.bookmytestcenter.com`, `bookmytestcenter.com`, `testpanindia.com`, `manpowerx.co.in` and their `www` versions. Embedding the widget on any other domain needs it added.
- New leads store the phone as 10 digits (for example `9810147334`), not the raw typed text, so older records may look different.
- If a visitor clicks a quick-reply button while the bot is still answering, that click gets a short "please wait" message instead of a second request.
- The automated tests cover the helper logic (limiter, validation, lead cleaning, origin checks, link and tag stripping). DOMPurify itself and the live Socket.IO flow could not be run in the environment used to prepare these files, so run the "Verify after deploying" steps on a test copy first.
