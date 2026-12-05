import React, { useCallback, useRef } from 'react';
import { WebView, WebViewNavigation } from 'react-native-webview';
import {
  ConversationSearchPageMessage,
  isAllowedConversationSearchNavigation,
  parseConversationSearchPageMessage,
  parseSafePublicHttpsUrl,
} from '../services/conversationSearchBrowser';

// Runs only inside the already allow-listed page. Extracted strings remain untrusted.
const PAGE_EXTRACTION_SCRIPT = `
(function () {
  try {
    var host = (location.hostname || '').toLowerCase();
    var send = function (payload) {
      try { window.ReactNativeWebView.postMessage(JSON.stringify(payload)); } catch (_) {}
    };
    if (host === 'html.duckduckgo.com') {
      var nodes = Array.prototype.slice.call(document.querySelectorAll('.result'));
      var results = nodes.slice(0, 5).map(function (node) {
        var link = node.querySelector('a.result__a');
        var snippet = node.querySelector('.result__snippet');
        return {
          title: link ? (link.innerText || link.textContent || '').trim() : '',
          url: link ? (link.href || '') : '',
          snippet: snippet ? (snippet.innerText || snippet.textContent || '').trim() : ''
        };
      }).filter(function (item) { return item.title && item.url; });
      send({ type: 'search_results', results: results });
    } else {
      var text = document.body ? (document.body.innerText || '') : '';
      send({ type: 'article_content', text: text.slice(0, 6000) });
    }
  } catch (_) {}
  true;
})();
`;

interface Props {
  initialUrl: string;
  selectedResultUrl?: string | null;
  onPageMessage: (message: ConversationSearchPageMessage, pageUrl: string) => void;
  onBlockedNavigation?: (url: string) => void;
  onLoadEnd?: (url: string) => void;
  onError?: () => void;
}

/**
 * Isolated, privacy-minimized WebView for public conversation search.
 *
 * This component does not receive chat data, character data, credentials, or
 * memory. Its messages are bounded and remain untrusted page content.
 */
export const ConversationSearchBrowser: React.FC<Props> = ({
  initialUrl,
  selectedResultUrl,
  onPageMessage,
  onBlockedNavigation,
  onLoadEnd,
  onError,
}) => {
  const initial = parseSafePublicHttpsUrl(initialUrl);
  const selected = selectedResultUrl ? parseSafePublicHttpsUrl(selectedResultUrl) : null;
  const currentUrlRef = useRef(initial?.toString() || '');

  const handleShouldStartLoad = useCallback((request: WebViewNavigation): boolean => {
    // Do not allow popups/new windows to escape the controlled browser.
    if ((request as WebViewNavigation & { hasTargetFrame?: boolean }).hasTargetFrame === false) {
      onBlockedNavigation?.(request.url);
      return false;
    }

    const allowed = isAllowedConversationSearchNavigation(
      request.url,
      selected?.toString() || null
    );
    if (!allowed) {
      onBlockedNavigation?.(request.url);
      return false;
    }

    return true;
  }, [onBlockedNavigation, selected?.toString()]);

  const handleNavigationStateChange = useCallback((state: WebViewNavigation) => {
    const parsed = parseSafePublicHttpsUrl(state.url);
    if (!parsed || !isAllowedConversationSearchNavigation(state.url, selected?.toString() || null)) {
      // Never let a blocked navigation inherit the previous page's message context.
      currentUrlRef.current = '';
      onBlockedNavigation?.(state.url);
      return;
    }
    currentUrlRef.current = parsed.toString();
  }, [onBlockedNavigation, selected?.toString()]);

  const handleMessage = useCallback((event: { nativeEvent: { data: string } }) => {
    const pageUrl = currentUrlRef.current;
    const current = parseSafePublicHttpsUrl(pageUrl);
    if (!current) return;

    const message = parseConversationSearchPageMessage(event.nativeEvent.data);
    if (!message) return;

    if (message.type === 'search_results' && current.hostname.toLowerCase() !== 'html.duckduckgo.com') {
      return;
    }

    if (message.type === 'article_content') {
      if (!selected || current.hostname.toLowerCase() !== selected.hostname.toLowerCase()) return;
    }

    onPageMessage(message, current.toString());
  }, [onPageMessage, selected?.hostname]);

  if (!initial || !isAllowedConversationSearchNavigation(initial.toString(), selected?.toString() || null)) {
    return null;
  }

  return (
    <WebView
      source={{ uri: initial.toString() }}
      originWhitelist={['https://*']}
      onShouldStartLoadWithRequest={handleShouldStartLoad}
      onNavigationStateChange={handleNavigationStateChange}
      onMessage={handleMessage}
      injectedJavaScript={PAGE_EXTRACTION_SCRIPT}
      onLoadEnd={() => onLoadEnd?.(currentUrlRef.current)}
      onError={() => onError?.()}
      javaScriptEnabled
      javaScriptCanOpenWindowsAutomatically={false}
      setSupportMultipleWindows={false}
      domStorageEnabled={false}
      sharedCookiesEnabled={false}
      thirdPartyCookiesEnabled={false}
      incognito
      cacheEnabled={false}
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      mixedContentMode="never"
    />
  );
};
