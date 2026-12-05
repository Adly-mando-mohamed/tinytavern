import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';

export interface WebResearchRequest {
  id: string;
  query: string;
}

export interface WebResearchResult {
  title: string;
  url: string;
  snippet: string;
  text: string;
}

interface Props {
  request: WebResearchRequest | null;
  onResult: (requestId: string, result: WebResearchResult | null) => void;
}

interface SearchCandidate {
  title: string;
  url: string;
  snippet: string;
}

const SEARCH_HOSTS = ['html.duckduckgo.com', 'duckduckgo.com'];
const ALLOWED_SOURCE_HOSTS = [
  'wikipedia.org', 'en.wikipedia.org', 'ar.wikipedia.org',
  'britannica.com', 'www.britannica.com',
  'bbc.com', 'www.bbc.com', 'bbc.co.uk', 'www.bbc.co.uk',
  'reuters.com', 'www.reuters.com', 'apnews.com',
  'nasa.gov', 'www.nasa.gov', 'noaa.gov', 'www.noaa.gov',
  'who.int', 'www.who.int', 'cdc.gov', 'www.cdc.gov',
  'nhs.uk', 'www.nhs.uk', 'medlineplus.gov',
  'un.org', 'www.un.org', 'gov.uk', 'www.gov.uk',
  'fifa.com', 'www.fifa.com', 'uefa.com', 'www.uefa.com',
  'espn.com', 'www.espn.com',
  'gutenberg.org', 'www.gutenberg.org',
  'americanliterature.com', 'www.americanliterature.com',
  'shortstoryproject.com', 'www.shortstoryproject.com',
];

const safePublicHttpsUrl = (value: string): URL | null => {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password ||
        (parsed.port && parsed.port !== '443')) return null;
    if (SEARCH_HOSTS.includes(host) || ALLOWED_SOURCE_HOSTS.includes(host)) return parsed;
    return null;
  } catch {
    return null;
  }
};

const resolveSearchResultUrl = (value: string): string => {
  try {
    const parsed = new URL(value);
    if (SEARCH_HOSTS.includes(parsed.hostname.toLowerCase())) {
      return parsed.searchParams.get('uddg') || '';
    }
  } catch {
    return '';
  }
  return value;
};

export const sanitizeWebResearchQuery = (value: string): string => value
  .replace(/https?:\/\/\S+/gi, ' ')
  .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, ' ')
  .replace(/\+?\d[\d\s().-]{7,}\d/g, ' ')
  .replace(/@[\w.-]+/g, ' ')
  .replace(/[\u0000-\u001F<>]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 180);

const searchExtractionScript = `
(function () {
  try {
    var nodes = Array.prototype.slice.call(document.querySelectorAll('a.result__a')).slice(0, 8);
    var results = nodes.map(function (anchor) {
      var container = anchor.closest('.result') || anchor.parentElement;
      var snippetNode = container ? container.querySelector('.result__snippet') : null;
      return {
        title: (anchor.innerText || anchor.textContent || '').trim().slice(0, 180),
        url: anchor.href,
        snippet: snippetNode ? (snippetNode.innerText || snippetNode.textContent || '').trim().slice(0, 360) : ''
      };
    }).filter(function (item) { return item.title && item.url; });
    if (!results.length) {
      results = Array.prototype.slice.call(document.querySelectorAll('a[href^="https://"]'))
        .filter(function (anchor) {
          var title = (anchor.innerText || anchor.textContent || '').trim();
          return title.length > 18 && !/duckduckgo\\.com/i.test(anchor.href);
        }).slice(0, 8).map(function (anchor) {
          return { title: (anchor.innerText || anchor.textContent || '').trim().slice(0, 180), url: anchor.href, snippet: '' };
        });
    }
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'search_results', results: results }));
  } catch (_) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'search_results', results: [] }));
  }
})();
true;
`;

const articleExtractionScript = `
(function () {
  try {
    var root = document.querySelector('article') || document.querySelector('main') || document.body;
    var text = root ? (root.innerText || root.textContent || '') : '';
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'article_content',
      text: text.replace(/\\s+/g, ' ').trim().slice(0, 5000)
    }));
  } catch (_) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'article_content', text: '' }));
  }
})();
true;
`;

export const WebResearchBridge: React.FC<Props> = ({ request, onResult }) => {
  const webViewRef = useRef<WebView>(null);
  const selectedSourceRef = useRef<string | null>(null);
  const selectedCandidateRef = useRef<SearchCandidate | null>(null);
  const requestRef = useRef<WebResearchRequest | null>(request);
  const finishedRef = useRef(false);
  const [searchUrl, setSearchUrl] = useState<string | null>(null);

  requestRef.current = request;

  const finish = (result: WebResearchResult | null) => {
    const active = requestRef.current;
    if (!active || finishedRef.current) return;
    finishedRef.current = true;
    selectedSourceRef.current = null;
    selectedCandidateRef.current = null;
    setSearchUrl(null);
    onResult(active.id, result);
  };

  useEffect(() => {
    if (!request) {
      setSearchUrl(null);
      return;
    }
    const query = sanitizeWebResearchQuery(request.query);
    if (query.length < 4) {
      finish(null);
      return;
    }
    finishedRef.current = false;
    selectedSourceRef.current = null;
    selectedCandidateRef.current = null;
    setSearchUrl(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
    const timeout = setTimeout(() => finish(null), 14000);
    return () => clearTimeout(timeout);
  }, [request?.id, request?.query]);

  const handleWebMessage = (event: WebViewMessageEvent) => {
    const active = requestRef.current;
    if (!active || finishedRef.current) return;
    try {
      const data = JSON.parse(event.nativeEvent.data);
      const messageUrl = safePublicHttpsUrl(event.nativeEvent.url || '');
      if (!messageUrl) return;

      if (data.type === 'search_results') {
        if (!SEARCH_HOSTS.includes(messageUrl.hostname.toLowerCase())) return;
        const candidates = (Array.isArray(data.results) ? data.results : [])
          .map((item: any) => ({
            title: String(item.title || '').trim().slice(0, 180),
            url: resolveSearchResultUrl(String(item.url || '')),
            snippet: String(item.snippet || '').trim().slice(0, 360),
          }))
          .filter((item: SearchCandidate) => item.title && !!safePublicHttpsUrl(item.url))
          .slice(0, 8);
        if (!candidates.length) {
          finish(null);
          return;
        }
        const candidate = candidates.find(item => item.snippet.trim().length > 35) || candidates[0];
        const parsed = safePublicHttpsUrl(candidate.url);
        if (!parsed) {
          finish(null);
          return;
        }
        selectedSourceRef.current = parsed.toString();
        webViewRef.current?.injectJavaScript(`window.location.href = ${JSON.stringify(parsed.toString())}; true;`);
        selectedCandidateRef.current = candidate;
      } else if (data.type === 'article_content') {
        const selectedSource = safePublicHttpsUrl(selectedSourceRef.current || '');
        if (!selectedSource || messageUrl.hostname.toLowerCase() !== selectedSource.hostname.toLowerCase()) return;
        const candidate = selectedCandidateRef.current;
        const text = String(data.text || '').replace(/\\s+/g, ' ').trim().slice(0, 5000);
        if (!candidate || (text.length < 80 && candidate.snippet.length < 35)) {
          finish(null);
          return;
        }
        finish({ ...candidate, text: text.length >= 80 ? text : candidate.snippet });
      }
    } catch {
      finish(null);
    }
  };

  const onLoadEnd = () => {
    if (!requestRef.current || finishedRef.current) return;
    if (selectedSourceRef.current) {
      webViewRef.current?.injectJavaScript(articleExtractionScript);
    } else {
      webViewRef.current?.injectJavaScript(searchExtractionScript);
    }
  };

  const onShouldStartLoad = (navigation: WebViewNavigation): boolean => {
    const parsed = safePublicHttpsUrl(navigation.url);
    if (!parsed) return false;
    if (SEARCH_HOSTS.includes(parsed.hostname.toLowerCase())) return true;
    const selected = safePublicHttpsUrl(selectedSourceRef.current || '');
    return !!selected && parsed.hostname.toLowerCase() === selected.hostname.toLowerCase();
  };

  if (!searchUrl) return null;

  return (
    <View pointerEvents="none" style={styles.hiddenBrowser}>
      <WebView
        ref={webViewRef}
        source={{ uri: searchUrl }}
        originWhitelist={['https://*']}
        onShouldStartLoadWithRequest={onShouldStartLoad}
        onLoadEnd={onLoadEnd}
        onMessage={handleWebMessage}
        onError={() => {
          const candidate = selectedCandidateRef.current;
          finish(candidate && candidate.snippet.length > 35 ? { ...candidate, text: candidate.snippet } : null);
        }}
        onHttpError={() => {
          const candidate = selectedCandidateRef.current;
          finish(candidate && candidate.snippet.length > 35 ? { ...candidate, text: candidate.snippet } : null);
        }}
        javaScriptEnabled
        javaScriptCanOpenWindowsAutomatically={false}
        setSupportMultipleWindows={false}
        domStorageEnabled={false}
        sharedCookiesEnabled={false}
        thirdPartyCookiesEnabled={false}
        incognito
        cacheEnabled={false}
        allowFileAccess={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        style={styles.webView}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  hiddenBrowser: { position: 'absolute', left: -2, top: -2, width: 1, height: 1, opacity: 0 },
  webView: { width: 1, height: 1, opacity: 0 },
});
