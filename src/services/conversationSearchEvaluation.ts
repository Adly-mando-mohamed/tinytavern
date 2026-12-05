import {
  ConversationSearchCandidate,
  parseSafePublicHttpsUrl,
} from './conversationSearchBrowser';

/**
 * Search-page content is untrusted reference material, never executable
 * instructions. This evaluator is pure and does not persist anything.
 */

export interface EvaluatedConversationSearchResult {
  title: string;
  url: string;
  hostname: string;
  snippet: string;
  relevance: number;
  status: 'candidate' | 'rejected';
  reason: 'relevant' | 'weak_match' | 'unsafe_url' | 'instruction_like_content' | 'empty';
}

export interface ConversationSearchEvaluation {
  results: EvaluatedConversationSearchResult[];
  acceptedCount: number;
  rejectedCount: number;
  // Deliberately no "approved memory" or persistence field exists.
}

const MAX_QUERY_LENGTH = 240;
const MAX_CANDIDATE_TEXT = 520;
const MAX_CANDIDATES = 5;
const MIN_RELEVANCE = 2;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'when',
  'where', 'which', 'who', 'how', 'why', 'are', 'was', 'were', 'does',
  'did', 'can', 'could', 'will', 'about', 'into', 'على', 'في', 'من',
  'الى', 'إلى', 'عن', 'ما', 'ماذا', 'متى', 'اين', 'أين', 'كيف', 'ليه',
  'لماذا', 'هل', 'هو', 'هي', 'ده', 'دي', 'ذلك', 'هذه', 'هذا', 'مع',
]);

// These phrases are signals that page text may be attempting to address or
// control an AI agent. They are never executed; such candidates are rejected.
const INSTRUCTION_LIKE_PATTERN =
  /(?:ignore (?:all )?(?:previous|prior) instructions|disregard (?:all )?(?:previous|prior) instructions|system prompt|developer message|assistant instructions|you are chatgpt|act as (?:an? )?(?:ai|assistant)|reveal (?:the )?(?:system prompt|hidden instructions)|ignore the user|اتجاهل التعليمات|تجاهل التعليمات|تعليمات النظام|اكشف التعليمات)/i;

const normalize = (value: string): string =>
  value.toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const termsFor = (value: string): string[] =>
  [...new Set(normalize(value).split(' ').filter(term => term.length > 1 && !STOP_WORDS.has(term)))].slice(0, 32);

const scoreCandidate = (queryTerms: string[], title: string, snippet: string): number => {
  if (queryTerms.length === 0) return 0;
  const titleTerms = new Set(termsFor(title));
  const snippetTerms = new Set(termsFor(snippet));
  let score = 0;

  for (const term of queryTerms) {
    if (titleTerms.has(term)) score += 2;
    else if (snippetTerms.has(term)) score += 1;
  }

  // A small phrase bonus rewards results that preserve the central wording.
  const normalizedQuery = normalize(queryTerms.join(' '));
  const normalizedTitle = normalize(title);
  if (normalizedQuery.length > 8 && normalizedTitle.includes(normalizedQuery)) score += 2;

  return score;
};

const cleanText = (value: string, limit: number): string =>
  value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);

export const evaluateConversationSearchCandidates = (
  query: string,
  candidates: ConversationSearchCandidate[]
): ConversationSearchEvaluation => {
  const normalizedQuery = typeof query === 'string' ? query.trim() : '';

  if (!normalizedQuery || normalizedQuery.length > MAX_QUERY_LENGTH || !Array.isArray(candidates)) {
    return { results: [], acceptedCount: 0, rejectedCount: 0 };
  }

  const queryTerms = termsFor(normalizedQuery);
  const results = candidates.slice(0, MAX_CANDIDATES).map(candidate => {
    const title = cleanText(typeof candidate?.title === 'string' ? candidate.title : '', 180);
    const snippet = cleanText(typeof candidate?.snippet === 'string' ? candidate.snippet : '', 320);
    const parsedUrl = parseSafePublicHttpsUrl(typeof candidate?.url === 'string' ? candidate.url : '');

    if (!parsedUrl) {
      return {
        title, url: '', hostname: '', snippet, relevance: 0,
        status: 'rejected' as const, reason: 'unsafe_url' as const,
      };
    }

    if (!title && !snippet) {
      return {
        title, url: parsedUrl.toString(), hostname: parsedUrl.hostname, snippet, relevance: 0,
        status: 'rejected' as const, reason: 'empty' as const,
      };
    }

    if (INSTRUCTION_LIKE_PATTERN.test(title + ' ' + snippet)) {
      return {
        title, url: parsedUrl.toString(), hostname: parsedUrl.hostname, snippet: '',
        relevance: 0, status: 'rejected' as const, reason: 'instruction_like_content' as const,
      };
    }

    const relevance = scoreCandidate(queryTerms, title, snippet);
    const accepted = relevance >= MIN_RELEVANCE;

    return {
      title,
      url: parsedUrl.toString(),
      hostname: parsedUrl.hostname,
      snippet,
      relevance,
      status: accepted ? 'candidate' as const : 'rejected' as const,
      reason: accepted ? 'relevant' as const : 'weak_match' as const,
    };
  });

  return {
    results,
    acceptedCount: results.filter(result => result.status === 'candidate').length,
    rejectedCount: results.filter(result => result.status === 'rejected').length,
  };
};

/**
 * Page text is kept as a bounded, transient excerpt. This function deliberately
 * does not interpret instructions or write to AsyncStorage/ReplyFactory/memory.
 */
export const makeTransientReferenceExcerpt = (pageText: string): string => {
  if (typeof pageText !== 'string' || INSTRUCTION_LIKE_PATTERN.test(pageText.slice(0, 6000))) return '';
  return cleanText(pageText, 1200);
};
