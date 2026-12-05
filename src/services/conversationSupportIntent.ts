/**
 * Maps explicit emotional-language cues to a fixed, generic public topic.
 *
 * IMPORTANT: The caller must pass only the returned query to the browser.
 * The user's message is inspected locally and is never returned, copied,
 * paraphrased, or interpolated into the search query.
 */
export type ConversationSupportCategory =
  | 'stress'
  | 'sadness'
  | 'anger'
  | 'confusion'
  | 'loneliness'
  | 'encouragement';

export interface ConversationSupportIntent {
  category: ConversationSupportCategory;
  query: string;
}

const TOPIC_QUERIES: Record<ConversationSupportCategory, string> = {
  stress: 'supportive communication when someone feels stressed',
  sadness: 'kind supportive communication when someone feels sad',
  anger: 'calm respectful communication during disagreement',
  confusion: 'supportive communication when someone feels confused',
  loneliness: 'kind ways to support someone who feels lonely',
  encouragement: 'encouraging communication and positive reinforcement',
};

const CATEGORY_PATTERNS: Array<{
  category: ConversationSupportCategory;
  pattern: RegExp;
}> = [
  {
    category: 'stress',
    pattern: /(?:متوتر|متوتره|قلقان|قلقانه|مضغوط|مضغوطه|مخنوق|مخنوقه|مرهق|مرهقه|ضغط نفسي|anxious|anxiety|stressed|stress|overwhelmed)/i,
  },
  {
    category: 'sadness',
    pattern: /(?:زعلان|زعلانه|حزين|حزينه|مكتئب|مكتئبه|مدايق|متضايق|متضايقه|مكسور|مكسوره|sad|unhappy|down|heartbroken)/i,
  },
  {
    category: 'anger',
    pattern: /(?:غضبان|غضبانه|متعصب|متعصبه|متنرفز|متنرفزه|مستفز|مستفزه|اتخانق|خناقه|خلاف|angry|anger|furious|argument|disagreement)/i,
  },
  {
    category: 'confusion',
    pattern: /(?:محتار|محتاره|مش فاهم|مش فاهمه|تايه|تايهه|متلخبط|متلخبطه|مش عارف|مش عارفه|confused|confusion|uncertain|not sure)/i,
  },
  {
    category: 'loneliness',
    pattern: /(?:وحيد|وحيده|لوحدي|حاسس بالوحده|حاسه بالوحده|محدش معايا|مفيش حد|lonely|loneliness|alone|isolated)/i,
  },
  {
    category: 'encouragement',
    pattern: /(?:فشلت|فاشل|فاشله|محبط|محبطه|فقدت الشغف|مش قادر اكمل|مش قادره اكمل|عايز استسلم|عايزه استسلم|failed|failure|discouraged|give up)/i,
  },
];

const normalizeArabic = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[ة]/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Returns a fixed allow-listed query, never a query derived from user text.
 * Ambiguous or unrecognized messages return null and must stay local-only.
 */
export const classifyConversationSupportIntent = (
  message: string
): ConversationSupportIntent | null => {
  if (typeof message !== 'string' || !message.trim() || message.length > 1200) return null;

  const normalized = normalizeArabic(message);
  const match = CATEGORY_PATTERNS.find(item => item.pattern.test(normalized));
  if (!match) return null;

  return {
    category: match.category,
    query: TOPIC_QUERIES[match.category],
  };
};
