/**
 * Rule-based classifier for public-information lookups.
 * Personal wording alone does not make a question ineligible: private context
 * can still be handled by the local conversation engine. Only direct identifiers
 * and non-searchable messages are excluded from external lookup.
 */
export type ConversationSearchIntent =
  | { eligible: true; kind: 'public_information'; query: string; reason: 'public_question' | 'time_sensitive' }
  | { eligible: false; kind: 'local_only'; reason: 'empty' | 'personal_or_sensitive' | 'not_a_public_question' | 'too_long' };

const PERSONAL_CONTEXT_PATTERN =
  /(?:\b(?:i|me|my|mine|you|your|yours|we|our|us)\b|\b(?:about me|about you|remember me|know me|love me|like me)\b)/i;

const ARABIC_PERSONAL_CONTEXT_PATTERN =
  /(?:^|[\s،,.!?؟])(?:أنا|انا|أنت|انت|أنتِ|انتي|إنت|إنتي|عندي|معايا|ليا|لي|بتاعي|بتاعتي|فاكرني|فاكر|عارفني|بتحبني|بيحبني|بحبني|حياتي|اسمي|شخصيتي|علاقتي|مشاعري|مشاعرها|مشاعره|بيننا|بيني)(?=$|[\s،,.!?؟])/i;

const PRIVATE_DATA_PATTERN =
  /(?:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|https?:\/\/\S+|(?:\+?\d[\d\s().-]{7,}\d)|\b\d{9,}\b)/i;

const PUBLIC_QUESTION_PATTERN =
  /(?:\?|؟|\b(?:what|who|when|where|why|how|which|whose|is|are|was|were|does|do|did|can|could|will|latest|current|today|now|news|price|weather|release|version|schedule|definition|meaning)\b|(?:ما\s*هو|ما\s*هي|ما\s*هما|من\s*هو|من\s*هي|مين\s*هو|مين\s*هي|متى|أين|اين|فين|كيف|ليه|لماذا|كم|هل|ايه\s*هو|إيه\s*هو|ما\s*معنى|يعني\s*ايه|ما\s*آخر|اخر\s*اخبار|آخر\s*أخبار|أحدث|احدث|حاليا|حاليًا|اليوم|النهارده|سعر|طقس|مواعيد|نتائج|إصدار|اصدار))/i;

const TIME_SENSITIVE_PATTERN =
  /(?:\b(?:latest|current|today|now|recent|news|price|weather|schedule|score|version|release)\b|(?:آخر|اخر|أحدث|احدث|حاليا|حاليًا|اليوم|النهارده|سعر|طقس|مواعيد|نتائج|أخبار|اخبار))/i;

export const classifyConversationSearchIntent = (message: string): ConversationSearchIntent => {
  const raw = typeof message === 'string' ? message.trim() : '';
  if (!raw) return { eligible: false, kind: 'local_only', reason: 'empty' };

  // Personal pronouns and relationship language are not a reason to block
  // the app from recognizing a genuine public-information question. Keep only
  // direct identifiers out of external search queries.
  if (PRIVATE_DATA_PATTERN.test(raw)) {
    return { eligible: false, kind: 'local_only', reason: 'personal_or_sensitive' };
  }

  if (raw.length > 240) {
    return { eligible: false, kind: 'local_only', reason: 'too_long' };
  }

  if (!PUBLIC_QUESTION_PATTERN.test(raw)) {
    return { eligible: false, kind: 'local_only', reason: 'not_a_public_question' };
  }

  // The query is deliberately limited to the current message; no history or
  // character context is available to this function.
  const query = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!query) return { eligible: false, kind: 'local_only', reason: 'empty' };

  return {
    eligible: true,
    kind: 'public_information',
    query,
    reason: TIME_SENSITIVE_PATTERN.test(query) ? 'time_sensitive' : 'public_question',
  };
};
