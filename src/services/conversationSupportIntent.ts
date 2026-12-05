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
 * Negated or mixed-category messages return null and must stay local-only.
 */
export const classifyConversationSupportIntent = (
  message: string
): ConversationSupportIntent | null => {
  if (typeof message !== 'string' || !message.trim() || message.length > 1200) return null;

  const normalized = normalizeArabic(message);
  const negationPattern = /(?:^|\s)(?:مش|موش|مبقتش|مبقيتش|ماعدتش|لم|لن|بدون|not|never|no longer)(?:\s+\S+){0,3}\s*$/i;
  const matches = CATEGORY_PATTERNS.filter(item => {
    const found = item.pattern.exec(normalized);
    if (!found) return false;

    // "مش عارف/مش فاهم" are positive confusion cues, not negated feelings.
    if (item.category === 'confusion') return true;

    const prefix = normalized.slice(Math.max(0, found.index - 24), found.index);
    return !negationPattern.test(prefix);
  });

  // A message containing multiple distinct emotional categories is ambiguous.
  // Do not let array order silently decide what the user feels.
  if (matches.length !== 1) return null;
  const category = matches[0].category;

  return {
    category,
    query: TOPIC_QUERIES[category],
  };
};

/**
 * A deliberately shallow local check that the fetched public page contains
 * general support guidance for the locally classified category. This is not
 * semantic understanding, fact verification, or an endorsement of the page.
 */
const SUPPORT_GUIDANCE_SIGNALS: Record<ConversationSupportCategory, RegExp> = {
  stress: /(?:active listening|listen(?:ing)?|empathy|support(?:ive)? communication|stress management|استماع|اسمع|تعاطف|دعم|تفهم|التفهم)/i,
  sadness: /(?:empathy|validate emotions|emotional support|listen(?:ing)?|supportive communication|تعاطف|احتواء|استماع|دعم نفسي|تفهم المشاعر)/i,
  anger: /(?:de.?escalat|calm communication|respectful communication|conflict resolution|listen(?:ing)?|تهدئة|خفض التصعيد|حوار هادئ|احترام|حل الخلاف)/i,
  confusion: /(?:clarifying questions|open.?ended questions|break(?:ing)? down|step by step|ask for clarification|توضيح|اسئلة مفتوحة|أسئلة مفتوحة|خطوة بخطوة|تبسيط)/i,
  loneliness: /(?:social connection|reach out|emotional support|listen(?:ing)?|support network|التواصل الاجتماعي|التواصل مع|الدعم|الاستماع|شخص تثق به)/i,
  encouragement: /(?:positive reinforcement|small steps|achievable goals|encouragement|self.?efficacy|خطوات صغيرة|اهداف واقعية|أهداف واقعية|تشجيع|تعزيز ايجابي|تعزيز إيجابي)/i,
};

export const containsRelevantConversationSupportGuidance = (
  category: ConversationSupportCategory,
  pageText: string
): boolean => {
  if (typeof pageText !== 'string' || !pageText.trim() || pageText.length > 6000) return false;
  return SUPPORT_GUIDANCE_SIGNALS[category].test(pageText);
};
