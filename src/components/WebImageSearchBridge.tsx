import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';
import { CharacterMediaRequest, RemoteCharacterMedia } from '../utils/characterMediaContext';

interface Props {
  request: CharacterMediaRequest;
  onResult: (requestId: string, result: RemoteCharacterMedia | null) => void;
}

interface SearchCandidate {
  uri: string;
  title: string;
}

const SEARCH_HOST = 'www.bing.com';

const extractionScript = `
(function () {
  try {
    var attempt = 0;
    var maxAttempts = 10;
    var timer = window.setInterval(function () {
      attempt += 1;
      var nodes = Array.prototype.slice.call(document.querySelectorAll('a.iusc')).slice(0, 24);
      var results = nodes.map(function (node) {
        var raw = node.getAttribute('m');
        if (!raw) return null;
        try {
          var data = JSON.parse(raw);
          return {
            uri: data.murl || '',
            title: data.t || data.desc || ''
          };
        } catch (_) {
          return null;
        }
      }).filter(function (item) {
        return item && /^https?:\\/\\//i.test(item.uri);
      });

      if (results.length || attempt >= maxAttempts) {
        window.clearInterval(timer);
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'image_results',
          results: results
        }));
      }
    }, 450);
  } catch (_) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'image_results', results: [] }));
  }
})();
true;
`;;

const isHttpImageUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' &&
      !parsed.username && !parsed.password;
  } catch {
    return false;
  }
};

const isGifUrl = (value: string): boolean => /\.gif(?:$|[?#])/i.test(value);

export const WebImageSearchBridge: React.FC<Props> = ({ request, onResult }) => {
  const webViewRef = useRef<WebView>(null);
  const requestRef = useRef(request);
  const finishedRef = useRef(false);
  const [searchUrl, setSearchUrl] = useState<string | null>(null);

  requestRef.current = request;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const finish = (result: RemoteCharacterMedia | null) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onResultRef.current(requestRef.current.id, result);
    setSearchUrl(null);
  };

  useEffect(() => {
    finishedRef.current = false;
    const query = request.query.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    if (query.length < 4) {
      finish(null);
      return;
    }
    setSearchUrl(`https://www.bing.com/images/search?q=${encodeURIComponent(query)}&adlt=off`);
    const timeout = setTimeout(() => finish(null), 18000);
    return () => clearTimeout(timeout);
  }, [request.id, request.query]);


  const handleMessage = (event: WebViewMessageEvent) => {
    if (finishedRef.current) return;
    try {
      const source = new URL(event.nativeEvent.url || '');
      if (source.hostname.toLowerCase() !== SEARCH_HOST) return;
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type !== 'image_results' || !Array.isArray(data.results)) return;

      const candidates: SearchCandidate[] = data.results
        .map((item: any) => ({
          uri: String(item.uri || '').trim(),
          title: String(item.title || '').trim().slice(0, 160),
        }))
        .filter((item: SearchCandidate) => isHttpImageUrl(item.uri))
        .slice(0, 24);

      const candidate = candidates.find(item => isGifUrl(item.uri)) || candidates[0];
      if (!candidate) {
        finish(null);
        return;
      }
      finish({
        uri: candidate.uri,
        mediaType: isGifUrl(candidate.uri) ? 'gif' : 'image',
        title: candidate.title,
      });
    } catch {
      finish(null);
    }
  };

  const onLoadEnd = () => {
    if (!finishedRef.current) webViewRef.current?.injectJavaScript(extractionScript);
  };

  const onShouldStartLoad = (navigation: WebViewNavigation): boolean => {
    try {
      const parsed = new URL(navigation.url);
      return parsed.protocol === 'https:' && parsed.hostname.toLowerCase() === SEARCH_HOST;
    } catch {
      return false;
    }
  };

  if (!searchUrl) return null;

  return (
    <View pointerEvents="none" style={styles.hiddenBrowser}>
      <WebView
        ref={webViewRef}
        source={{ uri: searchUrl }}
        originWhitelist={['https://www.bing.com']}
        onShouldStartLoadWithRequest={onShouldStartLoad}
        onLoadEnd={onLoadEnd}
        onMessage={handleMessage}
        onError={() => finish(null)}
        onHttpError={() => finish(null)}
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
  hiddenBrowser: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    left: -2,
    top: -2,
  },
  webView: {
    width: 1,
    height: 1,
  },
});
