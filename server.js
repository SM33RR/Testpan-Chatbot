import 'dotenv/config';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import express from 'express';
import helmet from 'helmet';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { processMessage, processApiMessage, clearSession } from './handlers/webHandler.js';
import { normalizeSite } from './config/siteConfig.js';
import {
  buildAllowedOrigins,
  isAllowedOrigin,
  getClientIp,
  createRateLimiter,
  isTrue,
  normalizeIncomingMessage
} from './handlers/security.js';

process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled promise rejection (server stayed up):', reason);
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------------------------------------------------------------
// Security configuration (all overridable from .env)
// ---------------------------------------------------------------------------
const MAX_MESSAGE_LENGTH = Number(process.env.MAX_MESSAGE_LENGTH) || 500;
const MAX_CONN_PER_IP = Number(process.env.MAX_CONN_PER_IP) || 20;
const { all: ALLOWED_ORIGINS, site: SITE_ORIGINS } = buildAllowedOrigins();

const socketMessageLimiter = createRateLimiter({
  limit: Number(process.env.MSG_PER_MIN_SOCKET) || 12,
  windowMs: 60_000
});
const ipMessageLimiter = createRateLimiter({
  limit: Number(process.env.MSG_PER_MIN_IP) || 40,
  windowMs: 60_000
});
const apiMessageLimiter = createRateLimiter({
  limit: Number(process.env.MSG_PER_MIN_API) || 40,
  windowMs: 60_000
});
const connectionsByIp = new Map();

const app = express();
const httpServer = createServer(app);

app.use(express.json({ limit: '10kb' }));

// MongoDB/lead storage is intentionally disabled for now. The Mongoose model
// and dependency remain available for a future lead-capture feature.

// ---------------------------------------------------------------------------
// HTTP security headers
// ---------------------------------------------------------------------------
const FRAME_ANCESTORS = ["'self'", ...SITE_ORIGINS];

app.use(helmet({
  // helmet's CSP is switched off on purpose: its API insists on a default-src,
  // and we want an enforced policy with only three directives. We set that
  // header ourselves in the next middleware instead.
  contentSecurityPolicy: false,
  // The widget is embedded cross-site, so X-Frame-Options (which cannot allow a
  // list) is replaced by CSP frame-ancestors below, and assets must be loadable
  // from the customer websites.
  frameguard: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  crossOriginEmbedderPolicy: false
}));

// ENFORCED: only our own sites may embed the widget; no plugins; no <base> tricks.
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    `frame-ancestors ${FRAME_ANCESTORS.join(' ')}; object-src 'none'; base-uri 'self'`
  );
  next();
});

// REPORT-ONLY: a strict script policy. It blocks nothing; open the browser
// console on widget.html and look for "Content-Security-Policy-Report-Only"
// messages. When there are none, rename this header to Content-Security-Policy.
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy-Report-Only',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data:; font-src 'self' data:; connect-src 'self' ws: wss:; " +
    "object-src 'none'; base-uri 'self'; frame-ancestors " + FRAME_ANCESTORS.join(' ')
  );
  next();
});

// Never serve dotfiles, git data, dependencies or env files, whatever the folder layout.
app.use((req, res, next) => {
  let requested;
  try {
    requested = decodeURIComponent(req.path);
  } catch (e) {
    return res.status(400).end();
  }
  const isDotPath = /(^|\/)\.(?!well-known(\/|$))/i.test(requested);
  if (isDotPath || /node_modules|\.env/i.test(requested)) {
    return res.status(404).end();
  }
  next();
});

// ---------------------------------------------------------------------------
// Third-party browser libraries served from OUR server (no CDN, no surprises).
// ---------------------------------------------------------------------------
const VENDOR_FILES = {
  '/vendor/marked.umd.js': path.join(__dirname, 'node_modules', 'marked', 'lib', 'marked.umd.js'),
  '/vendor/purify.min.js': path.join(__dirname, 'node_modules', 'dompurify', 'dist', 'purify.min.js')
};

for (const [route, file] of Object.entries(VENDOR_FILES)) {
  if (!fs.existsSync(file)) {
    console.warn(`⚠️  Missing ${file}. Run "npm install". Route ${route} will return 404.`);
  }
  app.get(route, (req, res) => {
    res.sendFile(file, { maxAge: '7d' }, (err) => {
      if (err && !res.headersSent) res.status(404).end();
    });
  });
}

// The demo page is for development. Public in production it only helps attackers
// and confuses customers, so it is OFF unless ENABLE_TEST_PAGE=true is in .env.
const TEST_PAGE_ENABLED = isTrue(process.env.ENABLE_TEST_PAGE);
const TEST_PAGE_FILES = new Set(['/test.html', '/testPage.js']);
app.use((req, res, next) => {
  if (!TEST_PAGE_ENABLED && TEST_PAGE_FILES.has(req.path)) {
    return res.status(404).end();
  }
  next();
});

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public'), { dotfiles: 'ignore' }));

// Root route
app.get('/', (req, res) => {
  if (TEST_PAGE_ENABLED) return res.redirect('/test.html');
  res.type('text/plain').send('Testpan chatbot server is running.');
});

// Serve the test page (development only)
if (TEST_PAGE_ENABLED) {
  app.get('/test.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'test.html'));
  });
}

// Serve the dedicated widget page for iframe embedding
app.get('/widget.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'widget.html'));
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ---------------------------------------------------------------------------
// REST API for mobile and other custom clients
// ---------------------------------------------------------------------------
function apiKeyMatches(providedKey, configuredKey) {
  if (!providedKey || !configuredKey) return false;
  const provided = Buffer.from(providedKey);
  const configured = Buffer.from(configuredKey);
  return provided.length === configured.length &&
    crypto.timingSafeEqual(provided, configured);
}

function getApiClientKey(req) {
  const authorization = req.get('authorization') || '';
  return authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : '';
}

app.post('/api/chat', async (req, res) => {
  const configuredApiKey = process.env.CHAT_API_KEY;
  if (!configuredApiKey) {
    return res.status(503).json({
      error: 'Chat API is not configured on this server.'
    });
  }

  if (!apiKeyMatches(getApiClientKey(req), configuredApiKey)) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!apiMessageLimiter.allow(clientIp)) {
    return res.status(429).json({
      error: 'Too many requests. Please try again later.'
    });
  }

  const { message, site } = req.body || {};
  const checked = normalizeIncomingMessage(message, MAX_MESSAGE_LENGTH);
  if (!checked.ok) {
    return res.status(400).json({
      error: checked.reason === 'too_long'
        ? `message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`
        : 'message must be a non-empty string.'
    });
  }

  const normalizedSite = normalizeSite(site);
  try {
    const response = await processApiMessage(checked.text, normalizedSite);

    return res.json({
      site: normalizedSite,
      ...response
    });
  } catch (error) {
    console.error('Error processing REST chat message:', error);
    return res.status(500).json({
      error: 'Unable to process the chat message.'
    });
  }
});

// ---------------------------------------------------------------------------
// Socket.IO
// ---------------------------------------------------------------------------
// The demo page only works on localhost, so enabling it also allows localhost origins.
const ALLOW_LOCALHOST = isTrue(process.env.ALLOW_LOCALHOST) || TEST_PAGE_ENABLED;
const warnedOrigins = new Set();

function originOk(origin) {
  const ok = isAllowedOrigin(origin, ALLOWED_ORIGINS, ALLOW_LOCALHOST);
  if (!ok && !warnedOrigins.has(origin)) {
    warnedOrigins.add(origin); // log each rejected origin once, not on every retry
    console.warn(
      `🚫 Chat connection REJECTED: origin "${origin}" is not allowed. ` +
      `To allow it add it to ALLOWED_ORIGINS in .env` +
      (ALLOW_LOCALHOST ? '.' : ', or set ALLOW_LOCALHOST=true for local development.')
    );
  }
  return ok;
}

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => callback(null, originOk(origin)),
    methods: ['GET', 'POST']
  },
  // Also reject at the transport level (covers WebSocket upgrades).
  allowRequest: (req, callback) => callback(null, originOk(req.headers.origin)),
  // A chat message never needs more than a few KB.
  maxHttpBufferSize: 10 * 1024
});

function botNotice(socket, text) {
  socket.emit('bot_message', {
    text,
    buttons: [{ label: '🏠 Main Menu', value: 'menu' }]
  });
}

io.on('connection', (socket) => {
  const ip = getClientIp(socket);

  // Cap concurrent connections per IP.
  const open = connectionsByIp.get(ip) || 0;
  if (open >= MAX_CONN_PER_IP) {
    botNotice(socket, 'Too many chats are open from your network. Please close some and try again.');
    socket.disconnect(true);
    return;
  }
  connectionsByIp.set(ip, open + 1);

  const site = normalizeSite(socket.handshake.query.site);
  socket.data.currentSite = site;
  socket.data.busy = false;
  console.log(`Client connected: ${socket.id} (${site})`);

  // Send initial welcome message by triggering the 'menu' command
  processMessage(socket, 'menu', site)
    .then(response => { if (response) socket.emit('bot_message', response); })
    .catch(error => console.error('Error sending welcome message:', error.message));

  // Handle incoming messages from client
  socket.on('user_message', async (data) => {
    const raw = typeof data === 'string' ? data : data?.message ?? data?.intent;
    const checked = normalizeIncomingMessage(raw, MAX_MESSAGE_LENGTH);

    if (!checked.ok) {
      if (checked.reason === 'too_long') {
        botNotice(socket, `Please keep your message under ${MAX_MESSAGE_LENGTH} characters.`);
      } else {
        botNotice(socket, "Sorry, I couldn't read that message. Please try again.");
      }
      return;
    }

    if (!socketMessageLimiter.allow(socket.id) || !ipMessageLimiter.allow(ip)) {
      botNotice(socket, "You're sending messages very quickly. Please wait a moment and try again.");
      return;
    }

    if (socket.data.busy) {
      botNotice(socket, "I'm still answering your previous message. Please wait a moment.");
      return;
    }

    const message = checked.text;
    socket.data.busy = true;
    const handlerStart = Date.now();
    console.log(`Message from ${socket.id}: ${message.length} chars`);

    try {
      // Confirm activity as soon as the event reaches the server
      socket.emit('bot_typing');

      // Process the message through the menu handler
      const response = await processMessage(socket, message, socket.data.currentSite);
      console.log(`[AI TIMING] processMessage() resolved in ${Date.now() - handlerStart}ms`);

      // If the response is not null (i.e., it wasn't a stream handled directly), send it.
      if (response) {
        socket.emit('bot_message', response);
      }
    } catch (error) {
      console.error('Error processing message:', error);
      socket.emit('bot_message', {
        text: 'Sorry, I encountered an error processing your message. Please try again.',
        buttons: [
          { label: '⬅️ Back', value: '0' },
          { label: '🏠 Main Menu', value: 'menu' }
        ]
      });
    } finally {
      socket.data.busy = false;
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
    clearSession(socket.id);
    socketMessageLimiter.reset(socket.id);

    const remaining = (connectionsByIp.get(ip) || 1) - 1;
    if (remaining <= 0) connectionsByIp.delete(ip);
    else connectionsByIp.set(ip, remaining);
  });
});

const PORT = process.env.PORT || 8080;
httpServer.listen(PORT, () => {
  console.log(`Testpan India Chatbot Server running on http://localhost:${PORT}`);
  console.log(`Chat origins: ALLOW_LOCALHOST=${ALLOW_LOCALHOST}, test page=${TEST_PAGE_ENABLED}`);
  if (TEST_PAGE_ENABLED) {
    console.log(`Test page available at http://localhost:${PORT}/test.html`);
    console.warn('⚠️  ENABLE_TEST_PAGE=true: switch this off on the live server.');
  }
  console.log(`Health check: http://localhost:${PORT}/health`);
});