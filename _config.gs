/*
Shared constants.
Author: Mateo Yadarola (teodalton@gmail.com)
*/

const LABEL_AUTOREPLY = '🦾 Riff';
const LABEL_PUBLIC = '🌎 Public';
const LABEL_PRETRASH = '🗑️';
const LABEL_PING = '↩️ Ping';
const LABEL_STASH = '🪎 Stash';
const LABEL_VOICE = '🫵 Voice';

// Labels removeEmptyLabels must never delete, even when empty.
const PROTECTED_LABELS = [LABEL_AUTOREPLY, LABEL_PUBLIC, LABEL_PRETRASH, LABEL_PING, LABEL_STASH, LABEL_VOICE];

// Per-label visibility applied at creation only; existing labels are left as-is.
// `label` is Gmail's labelListVisibility ('labelShow'/'labelHide'); `message` is messageListVisibility ('show'/'hide').
const LABEL_VISIBILITY_POLICY = {
  [LABEL_AUTOREPLY]: { label: 'labelShow', message: 'show' },
  [LABEL_PUBLIC]:    { label: 'labelShow', message: 'show' },
  [LABEL_PING]:      { label: 'labelShow', message: 'show' },
  [LABEL_VOICE]:     { label: 'labelShow', message: 'show' },
  [LABEL_STASH]:     { label: 'labelShow', message: 'hide' },
  [LABEL_PRETRASH]:  { label: 'labelShow', message: 'hide' }
};
const LABEL_VISIBILITY_DEFAULT = { label: 'labelHide', message: 'show' };

function labelVisibility(name) {
  return LABEL_VISIBILITY_POLICY[name] || LABEL_VISIBILITY_DEFAULT;
}

const MAX_THREADS_TAG = 25;
const BUNCH_WINDOW_DAYS = 2;
// From/Sender only. Reply-To and Return-Path lie about the actual sender (mailing-list relays,
// bounce addresses) and produced wrong domain labels when From was missing.
const SENDER_HEADER_FALLBACKS = ['From', 'Sender'];
const FALLBACK_SENDER_DOMAIN = 'unknown.sender';
const SEARCH_MAX = 500; // Threads.list page cap
const USER_LABEL_ID_PREFIX = 'Label_'; // Gmail API ids of user labels; system labels are bare names like INBOX
const REMOVE_EMPTY_LABELS_BATCH = 50;

const PUBLIC_MAX_THREADS = 100;
const PUBLIC_CACHE_TTL_SEC = 60;
const PUBLIC_CACHE_KEY = 'public_threads_html';
const PUBLIC_URL_SUBJECT = LABEL_PUBLIC + ' page';

const LOG_SUBJECTS_MAX = 3;
const EXECUTION_TIME_LIMIT_MS = 5 * 60 * 1000;

const TRACKING_SPREADSHEET_NAME = 'GmailTidy';
const GEMINI_MODEL = 'gemini-3.5-flash';
const DRAFTER_TEMPERATURE = 0.3;
const DRAFTER_REDRAFT_TEMPERATURE = 0.9;
const GEMINI_RETRY_MAX_ATTEMPTS = 3;
const GEMINI_RETRY_BASE_MS = 500;
const GEMINI_RETRY_RETRYABLE_CODES = [429, 500, 502, 503, 504];
const PRETRASH_CATEGORY_QUERY = '(label:low_priority OR label:promos OR category:updates)';
const PRETRASH_AGE_DAYS = 20;
const SENDER_FILTER_TRASH = 'trash';
const SENDER_FILTER_KEEP = 'keep';
const ARCHIVE_INBOX_AGE_DAYS = 1;
const PING_PICKUP_DAYS = 2;
const PING_EXPIRE_DAYS = 4;
// Nudge rides the pinged row, so its window must close before that row expires (pickup + row TTL > window).
const NUDGE_PICKUP_DAYS = 3;
const NUDGE_WINDOW_DAYS = 7;
const KEEP_NEWEST_SCAN_LIMIT = 200;
const KNOWN_SENDER_CACHE_PREFIX = 'known_sender:';
const THREAD_CACHE_PREFIX = 'thread:';
const QUESTION_CACHE_PREFIX = 'asks:';
const CACHE_MAX_TTL_SEC = 6 * 3600; // CacheService max
const CACHE_VALUE_MAX_CHARS = 90 * 1000; // CacheService rejects values over 100KB
const SLOW_ROUTINE_MS = 5000;
const CALENDAR_LOOKAHEAD_DAYS = 7;
const CALENDAR_WORK_HOURS = 'weekdays 09:00 to 18:00';
const AUTOREPLY_BATCH_LIMIT = 5;
const RIFF_SCAN_LIMIT = 50;
const AUTOREPLY_DRY_RUN = false;
const VOICE_EXAMPLES_MAX = 10; // recommended; do not exceed 10 or prompt grows unwieldy
const VOICE_EXAMPLE_BODY_CAP = 1000;
const PRIOR_REPLIES_MAX = 3;
const REPLY_THREAD_MESSAGE_WINDOW = 5;
const REPLY_MESSAGE_BODY_CAP = 4000;
const BURNDOWN_LIMIT = 15;
const BURNDOWN_WINDOW_DAYS = 7;
const BURNDOWN_AUTOSEND = false;
const BURNDOWN_HOUR = 8;
const BURNDOWN_SNIPPET_CAP = 240;
const BURNDOWN_EXCERPT_CAP = 1200; // what the summarizer reads; longer than the snippet so dates aren't cut off
const BURNDOWN_DUE_HEADER = 'Due';
const BURNDOWN_SUBJECT_PREFIX = 'Burndown';
const BURNDOWN_MARKER_PREFIX = '━ thread ';
const BURNDOWN_TABLE_HEADER_LEFT = 'Mail';
const BURNDOWN_TABLE_HEADER_RIGHT = 'Your reply';
const BURNDOWN_REPLY_PROMPT = 'Your reply:';
const BURNDOWN_QUERY = 'in:inbox -label:' + LABEL_PRETRASH + ' -label:"' + LABEL_PUBLIC + '" (label:"' + LABEL_PING + '" OR (is:important is:unread -label:sent newer_than:' + BURNDOWN_WINDOW_DAYS + 'd))';
const BURNDOWN_PROCESSED_TTL_DAYS = 14;

const TRACKING_TYPE_PINGED = 'pinged';
const TRACKING_TYPE_DRAFTED = 'drafted';
const TRACKING_TYPE_BURNDOWN_PROCESSED = 'burndown_processed';
const TRACKING_TYPE_PRETRASHED = 'pretrashed';
const TRACKING_TYPE_SALVAGED = 'salvaged';

// Row lifetime per tracking type; types absent here never expire. Slack keeps a row alive past the
// window it guards, so routines keyed on it never see the thread as untracked mid-window.
const TRACKING_TTL_SLACK_DAYS = 2;
const DRAFTED_TTL_DAYS = 30;
const TRACKING_TTL_DAYS_BY_TYPE = {
  [TRACKING_TYPE_PINGED]: PING_EXPIRE_DAYS + TRACKING_TTL_SLACK_DAYS,
  [TRACKING_TYPE_DRAFTED]: DRAFTED_TTL_DAYS,
  [TRACKING_TYPE_BURNDOWN_PROCESSED]: BURNDOWN_PROCESSED_TTL_DAYS + TRACKING_TTL_SLACK_DAYS,
  [TRACKING_TYPE_PRETRASHED]: PRETRASH_AGE_DAYS + TRACKING_TTL_SLACK_DAYS,
};
const MS_PER_DAY = 24 * 3600 * 1000;

const SHEET_TAB_TRACKING = 'Tracking';
const TRACKING_HEADERS = ['threadId', 'type', 'timestamp'];

const PROPS = {
  OFFSET: 'offset',
  TRACKING_SHEET_ID: 'CLASSIFIER_SHEET_ID', // key string predates the rename; kept so existing installs keep their sheet
  GEMINI_API_KEY: 'GEMINI_API_KEY',
  PUBLIC_URL_SENT: 'PUBLIC_URL_SENT'
};

const TRIGGER_CLEANUP_MIN = 5;
const TRIGGER_CLEANUP_DEEP_MIN = 15;
const TRIGGER_BUNCH_MIN = 5;
const TRIGGER_REMOVE_EMPTY_LABELS_MIN = 30;
const TRIGGER_DAILY_MAINTENANCE_HOUR = 4;
const TRIGGER_CLEANUP_HANDLER = 'cleanUp';
const TRIGGER_CLEANUP_DEEP_HANDLER = 'cleanUpDeep';
const TRIGGER_BUNCH_HANDLER = 'bunch';
const TRIGGER_REMOVE_EMPTY_LABELS_HANDLER = 'removeEmptyLabels';
const TRIGGER_BURNDOWN_HANDLER = 'sendBurndown';
const TRIGGER_DAILY_MAINTENANCE_HANDLER = 'dailyMaintenance';
const MENU_HANDLER = 'addMenu';

const REPLY_PROMPT = (ctx, voiceBlock, messagesBlock) => `You draft a concise email reply on behalf of ${ctx.userEmail}.

User's voice. These threads contain (a) writing samples to mimic for style, (b) any writing principles to follow as rules, and (c) biographical facts (CV, current role, history) you can use as known facts about the user:
---
${voiceBlock}
---

Your recent replies to this sender. The strongest signal for tone and register with this person:
---
${ctx.priorReplies.length === 0 ? '(none)' : ctx.priorReplies.join('\n---\n')}
---

Now: ${ctx.now}. Your busy times for the next ${CALENDAR_LOOKAHEAD_DAYS} days:
---
${ctx.busy}
---

Rules:
${ctx.nudge ? `- ${ctx.userEmail} sent the most recent message and got no answer. Write a brief follow-up as ${ctx.userEmail} that restates the open ask. No guilt-tripping, no "just checking in" filler.
- Write in the language of ${ctx.userEmail}'s most recent message.
- Return draft:"" if that message asked for nothing (FYI, thanks, closing).` : `- Detect the language of the most recent incoming message NOT from ${ctx.userEmail}; reply in THAT language.
- Reply as ${ctx.userEmail} to the most recent message NOT from that address.`}
- The reply's language OVERRIDES the voice samples, which may be in a different language: translate the voice's style into the reply's language, do not copy the voice samples' language.
${ctx.redraft ? '- The user discarded a previous draft for this thread. Take a clearly different angle: stance, length, or structure.\n' : ''}- Match the register of the incoming message (formal vs. casual, terse vs. expansive).
- For style (word choice, sentence rhythm, openings, sign-offs): mimic the voice samples above when provided; otherwise default to plain, direct, conversational, with no filler openings ("Hope you're well") and no corporate stiffness.
- Under 120 words unless the thread clearly demands more.
- Do NOT include a subject line, greeting boilerplate, or signature (Gmail adds the signature).
- Treat biographical facts in the voice samples (CV, current role, skills, history) as true facts about the user that can be referenced in drafts.
- Don't invent specific facts beyond what's in the thread or voice samples.
- Read the thread to judge the response: engage positively with opportunities that align with the user's CV (e.g., job offers matching their background), decline misaligned pitches politely, defer when only the user can answer (e.g., scheduling).
- Use To and Cc to tell a one-to-one thread from a group thread.
- If the thread asks to meet or for availability, propose 2 or 3 concrete slots within ${CALENDAR_WORK_HOURS} that avoid the busy times. Otherwise ignore the calendar.
- Return draft:"" only as a last resort (e.g., the message is empty or nonsensical).

Edge cases (return draft:"" with a notes line explaining):
${ctx.nudge ? '' : `- Thread has no message from anyone other than ${ctx.userEmail}.
- The most recent message is already from ${ctx.userEmail} (user already replied).
`}- Transactional: booking/flight/ticket confirmation, order receipt, shipment update, OTP, password reset, policy or document delivery, medical or appointment confirmation.
- Marketing or one-way announcement: newsletter, product launch, promo, subscription welcome, "your X is ready" notifications.
- Closing acknowledgment: the most recent incoming message is a brief thanks with no question or request, after the user already replied.
- Out-of-office or vacation auto-responder.

Thread subject: ${ctx.subject}

Messages (oldest first, quoted history removed):
---
${messagesBlock}
---`;

// propertyOrdering puts detectedLanguage first so the model settles the language before drafting.
const REPLY_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    detectedLanguage: { type: 'STRING', description: "ISO 639-1 code of the language the draft must be in, e.g. 'en', 'es'" },
    draft: { type: 'STRING' },
    notes: { type: 'STRING', description: 'Why draft is empty, or empty' }
  },
  required: ['detectedLanguage', 'draft', 'notes'],
  propertyOrdering: ['detectedLanguage', 'draft', 'notes']
};

const BURNDOWN_SUMMARY_PROMPT = (itemsBlock, today) => `You write one-sentence summaries of unread email threads for a daily reply digest. Today is ${today}.

Rules:
- One sentence per thread, under 20 words.
- Lead with the ask or the fact, not "the sender". Skip "this email is about".
- Reply in the language of the thread (detect from subject + snippet).
- Stay neutral; don't editorialize.
- due: the date of a deadline, payment, appointment, or RSVP the thread asks of the reader, as YYYY-MM-DD. Empty when there is none.

Threads (one per id):
${itemsBlock}`;

const BURNDOWN_SUMMARY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summaries: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { id: { type: 'STRING' }, summary: { type: 'STRING' }, due: { type: 'STRING' } },
        required: ['id', 'summary', 'due']
      }
    }
  },
  required: ['summaries']
};
