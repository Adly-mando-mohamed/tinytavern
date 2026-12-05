/**
 * Security policy for Frog's conversation-search WebView.
 *
 * This module is deliberately independent from screens and WebView instances.
 * Callers must validate the initial source before mounting WebView because
 * react-native-webview does not invoke onShouldStartLoadWithRequest for the
 * first Android load.
 *
 * Page messages and extracted page text are always untrusted input.
 */

export const CONVERSATION_SEARCH_HOST = 'html.duckduckgo.com';
export const CONVERSATION_SEARCH_MAX_QUERY_LENGTH = 240;
export const CONVERSATION_SEARCH_MAX_URL_LENGTH = 2048;
export const CONVERSATION_SEARCH_MAX_MESSAGE_LENGTH = 16_384;
export const CONVERSATION_SEARCH_MAX_RESULTS = 5;
export const CONVERSATION_SEARCH_MAX_ARTICLE_TEXT = 6000;

export interface ConversationSearchCandidate {
  title: string;
  url: string;
  snippet: string;
}

export type ConversationSearchPageMessage =
  | { type: 'search_results'; results: ConversationSearchCandidate[] }
  | { type: 'article_content'; text: string };

const isBlockedHostname = (hostname: string): boolean => {
  const host = hostname.toLowerCase().replace(/\.$/, '');

  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host.endsWith('.home') ||
    host.endsWith('.test') ||
    host.endsWith('.invalid')
  ) {
    return true;
  }

  // Reject IP literals entirely. This intentionally trades compatibility for
  // a smaller attack surface; DNS names are still subject to DNS rebinding and
  // private-address resolution limitations documented by the caller.
  if (host.startsWith('[') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true;
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(host)) return true;

  return false;
};

/**
 * Accept only ordinary public-looking HTTPS URLs. This is URL-level filtering,
 * not a substitute for network-layer egress controls.
 */
export const parseSafePublicHttpsUrl = (value: string): URL | null => {
  if (typeof value !== 'string' || !value || value.length > CONVERSATION_SEARCH_MAX_URL_LENGTH) return null;

  try {
    const parsed = new URL(value);
    const hostname = parsed.hostname.toLowerCase();

    if (
      parsed.protocol !== 'https:' ||
      !hostname ||
      parsed.username ||
      parsed.password ||
      (parsed.port && parsed.port !== '443') ||
      isBlockedHostname(hostname)
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
};

export const buildConversationSearchUrl = (query: string): string | null => {
  const normalized = typeof query === 'string' ? query.trim().replace(/\s+/g, ' ') : '';
  if (!normalized || normalized.length > CONVERSATION_SEARCH_MAX_QUERY_LENGTH) return null;

  return `https://${CONVERSATION_SEARCH_HOST}/html/?q=${encodeURIComponent(normalized)}`;
};

/**
 * Resolves DuckDuckGo's uddg redirect parameter without following it.
 * The returned destination must still pass parseSafePublicHttpsUrl.
 */
export const resolveConversationSearchResultUrl = (value: string): string => {
  const parsed = parseSafePublicHttpsUrl(value);
  const redirectHost = parsed?.hostname.toLowerCase();
  if (!parsed || !['html.duckduckgo.com', 'duckduckgo.com', 'www.duckduckgo.com'].includes(redirectHost || '')) return value;

  const destination = parsed.searchParams.get('uddg');
  if (!destination) return value;

  // URLSearchParams.get already percent-decodes the parameter exactly once.
  return destination;
};

/**
 * Only the search origin and the explicitly selected result origin may be
 * top-level navigation targets. Redirects to a different host are rejected.
 */
export const isAllowedConversationSearchNavigation = (
  value: string,
  selectedResultUrl?: string | null
): boolean => {
  const target = parseSafePublicHttpsUrl(value);
  if (!target) return false;

  if (target.hostname.toLowerCase() === CONVERSATION_SEARCH_HOST) return true;

  const selected = selectedResultUrl ? parseSafePublicHttpsUrl(selectedResultUrl) : null;
  return !!selected && target.hostname.toLowerCase() === selected.hostname.toLowerCase();
};

const safeText = (value: unknown, maxLength: number): string =>
  typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength)
    : '';

/**
 * Parse a bounded page message. The page is untrusted: this validates shape
 * and size only, not truthfulness or message origin.
 */
export const parseConversationSearchPageMessage = (
  rawMessage: string
): ConversationSearchPageMessage | null => {
  if (typeof rawMessage !== 'string' || !rawMessage || rawMessage.length > CONVERSATION_SEARCH_MAX_MESSAGE_LENGTH) {
    return null;
  }

  try {
    const value: unknown = JSON.parse(rawMessage);
    if (!value || typeof value !== 'object') return null;

    const record = value as Record<string, unknown>;

    if (record.type === 'search_results' && Array.isArray(record.results)) {
      const results = record.results
        .slice(0, CONVERSATION_SEARCH_MAX_RESULTS)
        .map((item): ConversationSearchCandidate | null => {
          if (!item || typeof item !== 'object') return null;
          const candidate = item as Record<string, unknown>;
          const title = safeText(candidate.title, 180);
          const rawUrl = safeText(candidate.url, CONVERSATION_SEARCH_MAX_URL_LENGTH);
          const url = resolveConversationSearchResultUrl(rawUrl);
          const snippet = safeText(candidate.snippet, 320);

          if (!title || !parseSafePublicHttpsUrl(url)) return null;
          return { title, url, snippet };
        })
        .filter((item): item is ConversationSearchCandidate => item !== null);

      return { type: 'search_results', results };
    }

    if (record.type === 'article_content') {
      return {
        type: 'article_content',
        text: safeText(record.text, CONVERSATION_SEARCH_MAX_ARTICLE_TEXT).replace(/\s+/g, ' '),
      };
    }

    return null;
  } catch {
    return null;
  }
};
