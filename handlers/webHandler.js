import crypto from 'crypto';
import {
  processAIQuery,
  shouldUseAI,
  isAIAvailable,
  getFallbackResponse,
} from "./aiHandler.js";
import { normalizeSite } from "../config/siteConfig.js";
import { getPortalIntent, normalizeUserQuery } from './intentMatcher.js';

const sessions = new Map();

/**
 * Simulates the "typing" effect over a complete, already-fetched AI
 * response by emitting the same `bot_chunk` events the client already
 * listens for, spaced out over time.
 */
function streamTextToSocket(socket, text, { delayMs = 18 } = {}) {
  return new Promise((resolve) => {
    const words = (text || '').match(/\S+\s*/g);

    if (!words || words.length === 0) {
      resolve(0);
      return;
    }

    let i = 0;

    const timer = setInterval(() => {
      if (!socket.connected) {
        clearInterval(timer);
        resolve(i);
        return;
      }

      if (i >= words.length) {
        clearInterval(timer);
        resolve(words.length);
        return;
      }

      socket.emit('bot_chunk', { chunk: words[i] });
      i++;
    }, delayMs);
  });
}

function getSession(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      state: 'GREETING'
    });
  }

  return sessions.get(sessionId);
}

export function updateSession(sessionId, data) {
  const session = getSession(sessionId);

  sessions.set(sessionId, {
    ...session,
    ...data
  });

  return getSession(sessionId);
}

export async function processMessage(
  socket,
  messageBody,
  currentSite = "testpan"
) {
  const body = (messageBody || "").trim();
  const site = normalizeSite(currentSite);
  const session = getSession(socket.id);

  if (!body) {
    return {
      text: "Please send a message.",
      buttons: [
        {
          label: "🏠 Main Menu",
          value: "menu"
        }
      ]
    };
  }

  try {
    const lowerBody = normalizeUserQuery(body);

    const greetingPattern =
      /^(hi|hello|hey|hii|hiii|helo|hola|namaste|pranam|good morning|good afternoon|good evening)$/i;

    if (greetingPattern.test(lowerBody)) {
      updateSession(socket.id, {
        state: 'GREETING'
      });

      return getMainMenuResponse(
        site,
        "Hello there! How can I help you today?"
      );
    }

    if (lowerBody === "menu" || lowerBody === "0") {
      updateSession(socket.id, {
        state: 'GREETING'
      });

      return getMainMenuResponse(site);
    }

    /*
     * Simple portal queries are handled immediately.
     * More complex questions are allowed to continue to the AI/RAG flow.
     */
    if (isSimplePortalQuery(lowerBody)) {
      const portalResponse = getPortalResponse(lowerBody);

      if (portalResponse) {
        return portalResponse;
      }
    }

    if (lowerBody === "1") {
      const servicesText = site === 'manpower'
        ? "💼 **ManpowerX Services**\n\n" +
          "We provide examination staffing, including invigilators, administrative staff, technical support, and security personnel for exam operations."
        : site === 'bmtc'
          ? "🏢 **BookMyTestCenter Services**\n\n" +
            "We help clients find, verify, book, and manage examination centers, and provide a registration route for center owners who want to partner with us."
          : "💻 **Our Services**\n\n" +
            "We specialize in a range of examination solutions:\n\n" +
            "*   **Computer-Based Testing (CBT)**: End-to-end infrastructure for online exams.\n" +
            "*   **Exam Center Management**: Comprehensive management of test venues.\n" +
            "*   **ManpowerX**: Our dedicated workforce and staffing solution.\n" +
            "*   **BookMyTestCenter**: A one-stop portal for booking exam centers.";
      const response = {
        text: servicesText,

        buttons: [
          {
            label: "⬅️ Back",
            value: "0"
          },
          {
            label: "🏠 Main Menu",
            value: "menu"
          }
        ]
      };

      return updateSessionAndReturn(
        socket.id,
        { state: 'GREETING' },
        response
      );
    }

    if (lowerBody === "2") {
      const partnershipText = site === 'manpower'
        ? "🤝 **Partner with ManpowerX**\n\n" +
          "For examination staffing requirements or workforce partnerships, contact our team at info@testpanindia.com or +91 98101 47334."
        : site === 'bmtc'
          ? "🤝 **Partner with BookMyTestCenter**\n\n" +
            "Test-center owners can register to partner with us at https://center.bookmytestcenter.com."
          : "🤝 **Partner With Us**\n\n" +
            "We are always looking to partner with institutions, colleges, and testing centers nationwide. " +
            "Reach out to our team to learn how you can set up an exam venue with our IT and security support.";
      const response = {
        text: partnershipText,

        buttons: [
          {
            label: "⬅️ Back",
            value: "0"
          },
          {
            label: "🏠 Main Menu",
            value: "menu"
          }
        ]
      };

      return updateSessionAndReturn(
        socket.id,
        { state: 'GREETING' },
        response
      );
    }

    if (lowerBody === "3") {
      let responseText;
      switch (site) {
        case 'manpower':
          responseText =
            "ℹ️ **About ManpowerX**\n\n" +
            "ManpowerX is our examination staffing service. We provide invigilators, technical support, and administrative staff for examination operations.";
          break;

        case 'bmtc':
          responseText =
            "ℹ️ **About BookMyTestCenter**\n\n" +
            "BookMyTestCenter (BMTC) is our one-stop digital platform for booking and managing examination centers. It streamlines finding, verifying, and securing test centers for assessment bodies nationwide.";
          break;

        case 'testpan':
        default:
          responseText =
            "ℹ️ **About Testpan India**\n\n" +
            "Founded in 2016 by our CEO, **Mr. Rajesh Setia**, Testpan India is a premier provider of examination center management, IT infrastructure, and computer-based testing (CBT) solutions across India.";
          break;
      }

      return updateSessionAndReturn(
        socket.id,
        { state: 'GREETING' },
        {
          text: responseText,
          buttons: [
            { label: "⬅️ Back", value: "0" },
            { label: "🏠 Main Menu", value: "menu" }
          ]
        }
      );
    }

    if (lowerBody === "4") {
      const faqText = site === 'manpower'
        ? "⁉️ **ManpowerX FAQs**\n\n" +
          "*   **How do I mark attendance?**\n" +
          "    Open Projects from the app navigation or tap a Project Card on the Home Screen.\n\n" +
          "*   **How do I change my password?**\n" +
          "    Open the Left Side Drawer, tap Settings, and select Reset Password.\n\n" +
          "*   **How do I get help?**\n" +
          "    Use Help & Support in the app or contact your assigned coordinator.\n\n" +
          "Feel free to type your question below."
        : site === 'bmtc'
          ? "⁉️ **BookMyTestCenter FAQs**\n\n" +
            "*   **How do I book an exam center?**\n" +
            "    Visit https://clients.bookmytestcenter.com.\n\n" +
            "*   **How do I register my test center?**\n" +
            "    Visit https://center.bookmytestcenter.com.\n\n" +
            "Feel free to type your question below."
          : "⁉️ **Frequently Asked Questions**\n\n" +
            "*   **How do I book a test center for an exam?**\n" +
            "    Visit our client portal at https://clients.bookmytestcenter.com.\n\n" +
            "*   **How do I register my test center?**\n" +
            "    To partner with us, register at https://center.bookmytestcenter.com.\n\n" +
            "*   **What is ManpowerX?**\n" +
            "    ManpowerX is our dedicated staffing solution for invigilators and exam staff.\n\n" +
            "Feel free to type your own question below to ask our AI assistant!";
      const response = {
        text: faqText,

        buttons: [
          {
            label: "⬅️ Back",
            value: "0"
          },
          {
            label: "🏠 Main Menu",
            value: "menu"
          }
        ]
      };

      return updateSessionAndReturn(
        socket.id,
        {
          state: 'GREETING'
        },
        response
      );
    }

    if (lowerBody === "5") {
      return {
        text:
          "📲 **Customer Support**\n\n" +
          "You can reach our support team directly by:\n\n" +
          "*   **Phone**: +91 98101 47334\n" +
          "*   **Email**: info@testpanindia.com",

        buttons: [
          {
            label: "⬅️ Back",
            value: "0"
          },
          {
            label: "🏠 Main Menu",
            value: "menu"
          }
        ]
      };
    }

    /*
     * AI / RAG FLOW
     */
    if (shouldUseAI(body)) {
      // Inform the user that the AI is processing, as it might take a moment.
      socket.emit('bot_typing');
      if (isAIAvailable()) {
        const aiResult = await processAIQuery(
          body,
          site,
          session
        );

        /*
         * Real Gemini response:
         * stream it to the frontend so the existing typing effect remains.
         */
        if (
          aiResult.success &&
          aiResult.source === 'ai' &&
          typeof aiResult.text === 'string'
        ) {
          const requestStart =
            aiResult.timing?.requestStart ?? Date.now();

          socket.emit('bot_message', {
            text: '',
            buttons: []
          });

          const chunkCount = await streamTextToSocket(
            socket,
            aiResult.text
          );

          if (chunkCount === 0) {
            console.log(
              `[AI TIMING] AI returned no text. Sending fallback.`
            );

            const fallbackChunk =
              "I'm sorry, I was unable to generate a response for that. " +
              "Please try rephrasing your question, or select an option from the menu.";

            socket.emit('bot_chunk', {
              chunk: fallbackChunk
            });
          }

          console.log(
            `[AI TIMING] Response fully sent: ${chunkCount} chunks, ` +
            `${Date.now() - requestStart}ms end-to-end`
          );

          return null;
        }

        /*
         * Fast-path / fallback responses from aiHandler.js already contain
         * their own complete text, so return them directly.
         *
         * IMPORTANT:
         * This is also what allows Gemini failures to show a useful
         * fallback instead of falling through to another generic response.
         */
        else if (aiResult.success) {
          return {
            text: aiResult.text || aiResult.response,
            buttons: aiResult.buttons || [
              {
                label: "⬅️ Back",
                value: "0"
              },
              {
                label: "🏠 Main Menu",
                value: "menu"
              }
            ]
          };
        }
      }

      /*
       * Final fallback if AI is unavailable.
       */
      return {
        text: getFallbackResponse(body, site),

        buttons: [
          {
            label: "⬅️ Back",
            value: "0"
          },
          {
            label: "🏠 Main Menu",
            value: "menu"
          }
        ]
      };
    }

    const empatheticPreamble =
      "My apologies, I didn't quite understand that. " +
      "I'm still in training and learning new things every day! " +
      "Could you perhaps rephrase your question? Or, you can select one of the options below to get started.";

    return getMainMenuResponse(
      site,
      empatheticPreamble
    );

  } catch (error) {
    console.error(
      'Message processing error:',
      error
    );

    return {
      text:
        "It seems I've encountered a technical glitch. " +
        "I've logged the issue for my human colleagues to review. " +
        "In the meantime, you can try asking your question again or select an option from the menu.",

      buttons: [
        {
          label: "⬅️ Back",
          value: "0"
        },
        {
          label: "🏠 Main Menu",
          value: "menu"
        }
      ]
    };
  }
}

/**
 * Processes one REST API message without requiring a Socket.IO connection.
 * The existing processor can stream AI responses through socket events, so
 * this adapter collects those events and returns the completed response.
 */
export async function processApiMessage(
  messageBody,
  currentSite = "testpan"
) {
  const sessionId = `api-${crypto.randomUUID()}`;
  const events = [];
  const socket = {
    id: sessionId,
    connected: true,
    emit(event, data) {
      events.push({ event, data });
    }
  };

  try {
    const response = await processMessage(socket, messageBody, currentSite);
    if (response) {
      return response;
    }

    const streamedText = events
      .filter(({ event }) => event === 'bot_chunk')
      .map(({ data }) => data?.chunk || '')
      .join('');

    if (streamedText) {
      return {
        text: streamedText,
        buttons: [
          { label: "⬅️ Back", value: "0" },
          { label: "🏠 Main Menu", value: "menu" }
        ]
      };
    }

    return {
      text: "Sorry, I was unable to generate a response. Please try again.",
      buttons: [
        { label: "⬅️ Back", value: "0" },
        { label: "🏠 Main Menu", value: "menu" }
      ]
    };
  } finally {
    clearSession(sessionId);
  }
}

function getMainMenuResponse(
  site = 'testpan',
  customPreamble = null
) {
  let headerText = customPreamble;

  switch (site) {
    case 'bmtc':
      headerText =
        headerText ||
        "Welcome to BookMyTestCenter! 🏢 How can I help you book or locate an exam test center today?";
      break;

    case 'manpower':
      headerText =
        headerText ||
        "Welcome to ManpowerX! 💼 Looking for workforce solutions or job opportunities? Let's get started.";
      break;

    case 'testpan':
    default:
      headerText =
        headerText ||
        "Welcome to Testpan India! 🚀 How can we assist you today?";
      break;
  }

  const aboutButtonLabel = {
    testpan: "ℹ️ About Testpan India",
    bmtc: "ℹ️ About BookMyTestCenter",
    manpower: "ℹ️ About ManpowerX",
  }[site] || "ℹ️ About Us";

  return {
    text: headerText,

    buttons: [
      {
        label: "💻 Our Services",
        value: "1",
      },
      {
        label: "🤝 Partner with us",
        value: "2",
      },
      {
        label: aboutButtonLabel,
        value: "3",
      },
      {
        label: "⁉️ FAQ",
        value: "4",
      },
      {
        label: "📲 Customer Support",
        value: "5",
      },
    ],
  };
}

const PORTAL_COMPLEXITY_MARKERS =
  /\b(how|what|why|large|dates?|seats?|available|availability|cost|price|cities|city|company|started|check|before|confirm|verify|download|app)\b/i;

function isSimplePortalQuery(query) {
  const wordCount =
    query
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .length;

  const isCenterOwnerHostingQuery =
    /\b(?:owner|proprietor|my\s+(?:test\s+)?cent(?:er|re)|i\s+have\s+(?:a\s+)?(?:test\s+)?cent(?:er|re))\b/.test(query) &&
    /\b(?:conduct|host|organize|organise)\b/.test(query) &&
    /\b(?:exam|examination)\b/.test(query);

  return (
    isCenterOwnerHostingQuery ||
    (wordCount <= 6 && !PORTAL_COMPLEXITY_MARKERS.test(query))
  );
}

function getPortalResponse(query) {
  const intent = getPortalIntent(query);

  if (intent === 'centre-registration') {
    return {
      text:
        'To register or partner your test centre with us, please visit https://center.bookmytestcenter.com.',

      buttons: [
        {
          label: '🏠 Main Menu',
          value: 'menu'
        }
      ]
    };
  }

  if (intent === 'client-booking') {
    return {
      text:
        'To book test centres or host an exam as a client, please visit https://clients.bookmytestcenter.com.',

      buttons: [
        {
          label: '🏠 Main Menu',
          value: 'menu'
        }
      ]
    };
  }

  return null;
}

function updateSessionAndReturn(
  sessionId,
  sessionData,
  response
) {
  updateSession(
    sessionId,
    sessionData
  );

  return response;
}

export function clearSession(sessionId) {
  sessions.delete(sessionId);

  console.log(
    `Session cleared: ${sessionId}`
  );
}