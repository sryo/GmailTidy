/*
Fast pass: labels, archives, ping, stash.
Author: Mateo Yadarola (teodalton@gmail.com)
*/

function cleanUp() {
  safely_('markDoneAsRead',            markDoneAsRead);
  safely_('markPinnedAsImportant',     markPinnedAsImportant);
  safely_('filterHandTrashedSenders_',  filterHandTrashedSenders_);
  safely_('salvagePretrashOnSignals_', salvagePretrashOnSignals_);
  safely_('archivePretrash_',          archivePretrash_);
  safely_('deleteOlder',               deleteOlder);
  safely_('preTrashLowPriority',       preTrashLowPriority);
  safely_('keepNewest_',               keepNewest_);
  safely_('markTrashAsUnimportant',    markTrashAsUnimportant);
  safely_('dismissMutedPings_',        dismissMutedPings_);
  safely_('archiveDismissedPings_',    archiveDismissedPings_);
  safely_('archiveStalePings_',        archiveStalePings_);
  safely_('ping',                      ping);
  safely_('nudge',                     nudge);
  safely_('syncManualPings_',          syncManualPings_);
  safely_('stash',                     stash);
  safely_('archiveInbox',              archiveInbox);
}

function archiveInbox() {
  // is:read and -label: match per message, and a sent reply never carries 🦾, ↩️ or UNREAD; recheck the thread.
  const keepIds = ['UNREAD', labelId_(LABEL_PING), labelId_(LABEL_AUTOREPLY)];
  const ids = getThreads_(searchIds_('label:inbox is:read older_than:' + ARCHIVE_INBOX_AGE_DAYS + 'd -label:pinned -label:snoozed -label:"' + LABEL_PING + '" -label:"' + LABEL_AUTOREPLY + '"'))
    .filter(t => !hasAnyLabel_(t, keepIds)).map(t => t.id);
  if (ids.length === 0) return;
  console.log('📦 Archiving ' + ids.length + ' read threads' + subjects_(ids));
  modifyThreads_(ids, [], ['INBOX']);
}

function ping() {
  const pinged = trackingIndex_(TRACKING_TYPE_PINGED);
  const unpinged = searchIds_('is:read older_than:' + PING_PICKUP_DAYS + 'd newer_than:' + PING_EXPIRE_DAYS + 'd -label:sent -is:muted -label:done -label:pinned -label:snoozed -label:"' + LABEL_PING + '" -label:' + LABEL_PRETRASH + ' -label:"' + LABEL_AUTOREPLY + '" -label:"' + LABEL_VOICE + '" -in:trash')
    .filter(id => !pinged[id]);
  // A lone unsent draft is read and unsent too; it's yours to finish, not a forgotten read.
  const candidates = getThreads_(unpinged).filter(t => t.messages.length === 1 && !t.messages[0].draft).map(t => t.id);
  if (candidates.length === 0) return;
  console.log('↩️ Pinging ' + candidates.length + ' forgotten reads' + subjects_(candidates));
  applyPingTo_(candidates, [labelId_(LABEL_PING)]);
}

// Your unanswered question comes back as a ping; Riff drafts the follow-up.
function nudge() {
  const pinged = trackingIndex_(TRACKING_TYPE_PINGED);
  const unpinged = searchIds_('label:sent older_than:' + NUDGE_PICKUP_DAYS + 'd newer_than:' + NUDGE_WINDOW_DAYS + 'd -filename:ics -is:muted -label:done -label:pinned -label:snoozed -label:"' + LABEL_PING + '" -label:' + LABEL_PRETRASH + ' -label:"' + LABEL_AUTOREPLY + '" -label:"' + LABEL_VOICE + '" -in:trash')
    .filter(id => !pinged[id]);
  const skipIds = [labelId_(LABEL_PING), labelId_(LABEL_AUTOREPLY), labelId_(LABEL_PRETRASH), labelId_(LABEL_VOICE)];
  const candidates = getThreads_(unpinged).filter(t => {
    const last = t.messages.filter(m => !m.draft).pop();
    return last && !hasAnyLabel_(t, skipIds) && isFromMe_(last.from) && !isFromMe_(last.to)
      && businessDaysSince_(last.date, Date.now()) >= NUDGE_PICKUP_DAYS
      && asksQuestion_(last.id);
  }).map(t => t.id);
  if (candidates.length === 0) return;
  console.log('↩️ Nudging ' + candidates.length + ' unanswered questions' + subjects_(candidates));
  applyPingTo_(candidates, [labelId_(LABEL_PING)]);
}

// A sent message never changes, so its verdict is cached by message id.
function asksQuestion_(messageId) {
  const cache = CacheService.getScriptCache();
  const key = QUESTION_CACHE_PREFIX + messageId;
  const hit = cache.get(key);
  if (hit !== null) return hit === '1';
  const asks = stripQuotedReplyHistory_(plainBody_(messageId)).includes('?');
  cache.put(key, asks ? '1' : '0', CACHE_MAX_TTL_SEC);
  return asks;
}

// Mute is Gmail's "I'm done with this conversation"; treat it as dismissing the ping.
function dismissMutedPings_() {
  const ids = searchIds_('is:muted (label:"' + LABEL_PING + '" OR label:"' + LABEL_AUTOREPLY + '")');
  if (ids.length === 0) return;
  console.log('🔇 Dismissing ' + ids.length + ' muted pings' + subjects_(ids));
  modifyThreads_(ids, [], [labelId_(LABEL_PING), labelId_(LABEL_AUTOREPLY), 'INBOX']);
}

function salvagePretrashOnSignals_() {
  // Documented contract: star, important, reply, 🦾, ↩️ all signal KEEP.
  // Strip 🗑️ as soon as any of those appear so deleteOlder doesn't trash a thread the user revived.
  // label:sent (not from:me): from:me false-matches forwarded mail from Send-As aliases.
  const ids = searchIds_('label:' + LABEL_PRETRASH + ' (is:starred OR is:important OR label:sent OR label:"' + LABEL_AUTOREPLY + '" OR label:"' + LABEL_PING + '")');
  if (ids.length === 0) return;
  // Star or important on a 🗑️ thread keeps its sender too; reply is covered by hasWrittenTo_.
  const kept = searchIds_('label:' + LABEL_PRETRASH + ' (is:starred OR is:important)');
  if (kept.length > 0) setSenderFilter_(getThreads_(kept).map(senderOf_), SENDER_FILTER_KEEP);
  console.log('🗑️ Salvaging ' + ids.length + ' pretrashed threads with KEEP signals' + subjects_(ids));
  modifyThreads_(ids, [], [labelId_(LABEL_PRETRASH)]);
}

// A new message on a 🗑️ thread brings it back to the inbox; the label still says it belongs in pretrash.
function archivePretrash_() {
  const ids = searchIds_('in:inbox label:' + LABEL_PRETRASH);
  if (ids.length === 0) return;
  console.log('🗑️ Archiving ' + ids.length + ' pretrashed threads back in the inbox' + subjects_(ids));
  modifyThreads_(ids, [], ['INBOX']);
}

function syncManualPings_() {
  // Detects threads the user labeled ↩️ themselves and treats them like an auto-ping.
  // A manual ↩️ on a 🗑️ thread is a salvage; salvagePretrashOnSignals_ strips 🗑️ earlier in the same pass.
  const pinged = trackingIndex_(TRACKING_TYPE_PINGED);
  const untracked = searchIds_('label:"' + LABEL_PING + '" -in:trash').filter(id => !pinged[id]);
  if (untracked.length === 0) return;
  console.log('↩️ Syncing ' + untracked.length + ' manually pinged threads' + subjects_(untracked));
  applyPingTo_(untracked);
}

// Every ping, auto or manual, gets a Riff draft and returns to the inbox.
function applyPingTo_(ids, extraLabelIds = []) {
  modifyThreads_(ids, extraLabelIds.concat(labelId_(LABEL_AUTOREPLY), 'INBOX'), []);
  safely_('ping track', () => recordTrackingRows(ids, TRACKING_TYPE_PINGED));
}

function archiveDismissedPings_() {
  // Dismissal: the user removes ↩️; its absence on a tracked thread is the gesture. A reply that
  // arrived after the ping is new mail, not a dismissal, so that thread stays.
  const pingedAt = trackingTimes_(TRACKING_TYPE_PINGED);
  if (Object.keys(pingedAt).length === 0) return;
  const tracked = searchIds_('in:inbox -label:"' + LABEL_PING + '"')
    .filter(id => pingedAt[id]);
  // -label: is evaluated per message, so a fresh Riff draft makes a pinged thread match; recheck the thread.
  const toArchive = getThreads_(tracked)
    .filter(t => !hasAnyLabel_(t, [labelId_(LABEL_PING)]) && !hasIncomingSince_(t, pingedAt[t.id])).map(t => t.id);
  if (toArchive.length === 0) return;
  console.log('📦 Archiving ' + toArchive.length + ' dismissed pings' + subjects_(toArchive));
  modifyThreads_(toArchive, [], [labelId_(LABEL_AUTOREPLY), 'INBOX']);
}

function archiveStalePings_() {
  // Passive dismissal: ↩️ still on PING_EXPIRE_DAYS after the ping. Aged by the ping row, not by
  // message dates, so a manual ↩️ on an old thread gets its full window.
  const pingedAt = trackingTimes_(TRACKING_TYPE_PINGED);
  const cutoff = Date.now() - PING_EXPIRE_DAYS * MS_PER_DAY;
  const ids = searchIds_('label:"' + LABEL_PING + '" -in:trash').filter(id => pingedAt[id] < cutoff);
  if (ids.length === 0) return;
  console.log('📦 Archiving ' + ids.length + ' stale pings' + subjects_(ids));
  modifyThreads_(ids, [], [labelId_(LABEL_PING), labelId_(LABEL_AUTOREPLY), 'INBOX']);
}

function stash() {
  // Bucketed at MAX_THREADS_TAG per run; bigger backlogs catch up over subsequent cleanUp cycles.
  const ids = searchIds_('is:important has:attachment -filename:ics -label:"' + LABEL_STASH + '" -label:' + LABEL_PRETRASH + ' -in:trash', MAX_THREADS_TAG);
  if (ids.length === 0) return;
  console.log('🪎 Stashing ' + ids.length + ' important attachments' + subjects_(ids));
  modifyThreads_(ids, [labelId_(LABEL_STASH)], []);
}

function markDoneAsRead() {
  const ids = searchIds_('label:done is:unread -label:pinned -label:snoozed');
  if (ids.length === 0) return;
  console.log('📖 Marking ' + ids.length + ' done threads as read' + subjects_(ids));
  modifyThreads_(ids, [], ['UNREAD']);
}

function preTrashLowPriority() {
  // A previously pretrashed thread that lost 🗑️ without a KEEP signal was salvaged by hand:
  // remember it so it's never pretrashed again.
  const pretrashedAt = trackingTimes_(TRACKING_TYPE_PRETRASHED);
  const salvaged = trackingTimes_(TRACKING_TYPE_SALVAGED);
  // Inbox only: a mailbox-wide scan would fill SEARCH_MAX with old kept threads and miss new ones.
  const query = 'in:inbox -label:' + LABEL_PRETRASH + ' -is:important -label:pinned -label:snoozed -label:done -is:starred -label:sent -label:"' + LABEL_AUTOREPLY + '" -label:"' + LABEL_PING + '" -label:"' + LABEL_VOICE + '"';
  const keepIds = ['IMPORTANT', 'STARRED', 'SENT', labelId_(LABEL_AUTOREPLY), labelId_(LABEL_PING), labelId_(LABEL_VOICE)];
  // A draft message carries none of the KEEP labels, so -label: in the query lets its thread through; recheck.
  const candidates = getThreads_(searchIds_(query).filter(id => !salvaged[id])).filter(t => !hasAnyLabel_(t, keepIds));
  // Gmail sometimes marks real people unimportant; anyone you've written to stays,
  // remembered as salvaged so the thread isn't re-read every run.
  const fresh = candidates.filter(t => !pretrashedAt[t.id]);
  const kept = fresh.filter(t => hasWrittenTo_(senderOf_(t)));
  const handSalvaged = candidates.filter(t => pretrashedAt[t.id]);
  const newlySalvaged = handSalvaged.concat(kept);
  const threads = fresh.filter(t => !kept.includes(t));

  if (handSalvaged.length > 0) setSenderFilter_(handSalvaged.map(senderOf_), SENDER_FILTER_KEEP);
  if (newlySalvaged.length > 0) {
    console.log('🗑️ Remembering ' + newlySalvaged.length + ' salvaged threads' + subjects_(newlySalvaged));
    recordTrackingRows(newlySalvaged.map(t => t.id), TRACKING_TYPE_SALVAGED);
  }
  if (threads.length === 0) return;
  console.log('🗑️ Pretrashing ' + threads.length + ' low-priority threads' + subjects_(threads));
  pretrash_(threads);
}

// Pretrash carries only 🗑️. Unimportant so salvagePretrashOnSignals_ doesn't read Gmail's flag as a KEEP signal.
// Rows match labels exactly: a row without 🗑️ reads as a hand salvage, 🗑️ without a row as a hand-applied 🗑️.
function pretrash_(threads) {
  const pretrash = labelId_(LABEL_PRETRASH);
  const done = [];
  // finally: a 🗑️ thread left without a row would read as hand-trashed and filter its sender.
  try {
    for (const t of threads) {
      const remove = t.labelIds.filter(id => id.startsWith(USER_LABEL_ID_PREFIX) && id !== pretrash).concat('INBOX', 'IMPORTANT');
      if (modifyThreads_([t.id], [pretrash], remove).length === 0) break;
      done.push(t.id);
    }
  } finally {
    recordTrackingRows(done, TRACKING_TYPE_PRETRASHED);
  }
}

// Recurring automated mail (same sender, same subject once digits are masked): only the newest stays.
// Attachments are exempt so statements and invoices are never collapsed.
function keepNewest_() {
  const salvaged = trackingTimes_(TRACKING_TYPE_SALVAGED);
  const threads = getThreads_(searchIds_('category:updates -has:attachment -label:' + LABEL_PRETRASH + ' -is:important -is:starred -label:pinned -label:snoozed -label:sent -label:"' + LABEL_AUTOREPLY + '" -label:"' + LABEL_PING + '" -label:"' + LABEL_VOICE + '" -label:"' + LABEL_PUBLIC + '" -in:trash', KEEP_NEWEST_SCAN_LIMIT));
  const seen = new Set();
  const older = [];
  threads.forEach(t => {
    const key = extractAddress_(t.messages[0].from) + '|' + recurringSubjectKey_(t.subject);
    if (seen.has(key)) {
      if (!salvaged[t.id]) older.push(t);
    } else {
      seen.add(key);
    }
  });
  if (older.length === 0) return;
  console.log('🗑️ Pretrashing ' + older.length + ' superseded copies' + subjects_(older));
  pretrash_(older);
}

function recurringSubjectKey_(subject) {
  return (subject || '').toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
}

// Applying 🗑️ by hand filters the sender: a Gmail filter (visible in Settings > Filters) sends their
// future mail to 🗑️. Any 🗑️ thread without a pretrashed row got it by hand or from such a filter.
function filterHandTrashedSenders_() {
  const pretrashedAt = trackingTimes_(TRACKING_TYPE_PRETRASHED);
  const threads = getThreads_(searchIds_('label:' + LABEL_PRETRASH + ' -in:trash').filter(id => !pretrashedAt[id]));
  if (threads.length === 0) return;
  setSenderFilter_(threads.map(senderOf_), SENDER_FILTER_TRASH);
  pretrash_(threads);
}

// One Gmail filter per sender, set by the latest gesture: a trash filter sends their mail to 🗑️,
// a keep filter marks it important. Setting one deletes the other.
function setSenderFilter_(senders, kind) {
  const pretrash = labelId_(LABEL_PRETRASH);
  const filters = sortSenderFilters_(Gmail.Users.Settings.Filters.list('me').filter || [], pretrash);
  const other = kind === SENDER_FILTER_KEEP ? SENDER_FILTER_TRASH : SENDER_FILTER_KEEP;
  const action = kind === SENDER_FILTER_KEEP
    ? { addLabelIds: ['IMPORTANT'] }
    : { addLabelIds: [pretrash], removeLabelIds: ['INBOX', 'IMPORTANT'] };
  new Set(senders.filter(Boolean)).forEach(from => {
    if (filters[other][from]) Gmail.Users.Settings.Filters.remove('me', filters[other][from]);
    if (filters[kind][from]) return;
    Gmail.Users.Settings.Filters.create({ criteria: { from }, action }, 'me');
    console.log((kind === SENDER_FILTER_KEEP ? '⭐ Keeping' : '🗑️ Pretrashing') + ' future mail from ' + from);
  });
}

// {trash: {from: filterId}, keep: {from: filterId}} for the from-only filters setSenderFilter_ makes.
function sortSenderFilters_(filters, pretrashId) {
  const out = { [SENDER_FILTER_TRASH]: {}, [SENDER_FILTER_KEEP]: {} };
  filters.forEach(f => {
    const from = ((f.criteria && f.criteria.from) || '').toLowerCase();
    const action = f.action || {};
    const add = action.addLabelIds || [];
    if (!from || Object.keys(f.criteria).length !== 1) return;
    if (add.includes(pretrashId)) out[SENDER_FILTER_TRASH][from] = f.id;
    else if (add.length === 1 && add[0] === 'IMPORTANT' && !action.removeLabelIds) out[SENDER_FILTER_KEEP][from] = f.id;
  });
  return out;
}

// One-off, run from the editor: keep filters for senders rescued by hand before rescues kept senders.
function keepRescuedSenders() {
  const found = new Set();
  Object.keys(trackingTimes_(TRACKING_TYPE_SALVAGED)).forEach(id => {
    try { found.add(senderOf_(getThread_(id))); } catch (e) { /* thread deleted since */ }
  });
  const senders = [...found].filter(a => a && !hasWrittenTo_(a));
  console.log('⭐ Rescued senders: ' + senders.join(', '));
  setSenderFilter_(senders, SENDER_FILTER_KEEP);
}

function deleteOlder() {
  const ids = searchIds_('label:' + LABEL_PRETRASH + ' older_than:' + PRETRASH_AGE_DAYS + 'd');
  if (ids.length === 0) return;
  console.log('🧹 Trashing ' + ids.length + ' expired pretrash threads' + subjects_(ids));
  ids.forEach(id => Gmail.Users.Threads.trash('me', id));
}

function markPinnedAsImportant() {
  const ids = searchIds_('(label:pinned OR label:snoozed) is:unimportant');
  if (ids.length === 0) return;
  console.log('⭐ Promoting ' + ids.length + ' pinned threads' + subjects_(ids));
  modifyThreads_(ids, ['IMPORTANT'], []);
}

function markTrashAsUnimportant() {
  const ids = searchIds_('in:trash is:important');
  if (ids.length === 0) return;
  console.log('📉 Demoting ' + ids.length + ' trashed importants' + subjects_(ids));
  modifyThreads_(ids, [], ['IMPORTANT']);
}
