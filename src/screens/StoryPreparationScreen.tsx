import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, IconButton, Paragraph, Title } from 'react-native-paper';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';
import { StoredBook } from '../types';
import { BookStorageService } from '../services/bookStorage';
import { StoryPreparationService } from '../services/storyPreparation';
import { StoryResearchService } from '../services/storyResearch';
import { StoryResearchHints } from '../services/storyEngine';
import { BookColors } from '../styles/theme';

interface Props {
  navigation: any;
  route: { params: { bookId: string } };
}

interface SearchCandidate {
  title: string;
  url: string;
  snippet: string;
}

const SEARCH_HOSTS = ['html.duckduckgo.com', 'duckduckgo.com'];
const ALLOWED_SOURCE_HOSTS = [
  'gutenberg.org',
  'www.gutenberg.org',
  'americanliterature.com',
  'www.americanliterature.com',
  'shortstoryproject.com',
  'www.shortstoryproject.com',
  'en.wikipedia.org',
  'ar.wikipedia.org',
  'britannica.com',
  'www.britannica.com',
];

const safePublicHttpsUrl = (value: string): URL | null => {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || (parsed.port && parsed.port !== '443')) return null;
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
      const destination = parsed.searchParams.get('uddg');
      if (destination) return destination;
    }
  } catch {
    return '';
  }
  return value;
};

const searchExtractionScript = `
(function () {
  try {
    var nodes = Array.prototype.slice.call(document.querySelectorAll('a.result__a')).slice(0, 5);
    var results = nodes.map(function (anchor) {
      var container = anchor.closest('.result') || anchor.parentElement;
      var snippetNode = container ? container.querySelector('.result__snippet') : null;
      return {
        title: (anchor.innerText || anchor.textContent || '').trim().slice(0, 180),
        url: anchor.href,
        snippet: snippetNode ? (snippetNode.innerText || snippetNode.textContent || '').trim().slice(0, 320) : ''
      };
    }).filter(function (item) { return item.title && item.url; });
    if (!results.length) {
      results = Array.prototype.slice.call(document.querySelectorAll('a[href^="https://"]'))
        .filter(function (anchor) {
          var text = (anchor.innerText || anchor.textContent || '').trim();
          return text.length > 18 && !/duckduckgo\\.com/i.test(anchor.href);
        }).slice(0, 5).map(function (anchor) {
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
      text: text.replace(/\\s+/g, ' ').trim().slice(0, 6000)
    }));
  } catch (_) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'article_content', text: '' }));
  }
})();
true;
`;

export const StoryPreparationScreen: React.FC<Props> = ({ navigation, route }) => {
  const { bookId } = route.params;
  const webViewRef = useRef<WebView>(null);
  const selectedSourceRef = useRef<string | null>(null);
  const attemptIdRef = useRef<string | null>(null);
  const completedRef = useRef(false);
  const finishedRef = useRef(false);
  const screenActiveRef = useRef(true);
  const [book, setBook] = useState<StoredBook | null>(null);
  const [searchUrl, setSearchUrl] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<SearchCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [statusText, setStatusText] = useState('بنجهز بحث مناسب لبداية القصة…');
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    let active = true;
    screenActiveRef.current = true;
    const start = async () => {
      try {
        const loaded = await BookStorageService.getBookById(bookId);
        if (!loaded?.story) throw new Error('بيانات القصة الجديدة مش موجودة.');
        const attemptId = `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        attemptIdRef.current = attemptId;
        const updated = await BookStorageService.beginStoryPreparationAttempt(
          bookId,
          loaded.story.attemptId,
          {
            ...loaded.story,
            status: 'researching',
            attemptId,
            startedAt: new Date().toISOString(),
            lastErrorCode: undefined,
          }
        );
        if (!updated) throw new Error('محاولة تجهيز أحدث بدأت بالفعل؛ افتح حالة القصة الحالية.');
        // The screen may have been left while the atomic claim was queued.
        // Retire the attempt after it commits so it cannot remain researching.
        if (!active) {
          await BookStorageService.updateStoryPreparationForAttempt(
            bookId,
            attemptId,
            {
              ...updated.story!,
              status: 'needs_help',
              attemptId: `abandoned_${Date.now()}`,
              lastErrorCode: 'NAVIGATION_CANCELED',
            }
          );
          return;
        }
        setBook(updated);
        const query = StoryResearchService.buildQuery(updated.story!.intention);
        setSearchUrl(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
      } catch (error) {
        if (active) setErrorText(error instanceof Error ? error.message : 'تعذر بدء البحث.');
      } finally {
        if (active) setLoading(false);
      }
    };
    start();
    return () => {
      active = false;
      screenActiveRef.current = false;
      const attemptId = attemptIdRef.current;
      if (attemptId && !finishedRef.current) {
        void (async () => {
          const latest = await BookStorageService.getBookById(bookId);
          if (!latest?.story || latest.story.attemptId !== attemptId) return;
          await BookStorageService.updateStoryPreparationForAttempt(
            bookId,
            attemptId,
            {
              ...latest.story,
              status: 'needs_help',
              attemptId: `abandoned_${Date.now()}`,
              lastErrorCode: 'NAVIGATION_CANCELED',
            }
          );
        })().catch(error => console.warn('Story preparation cleanup was skipped:', error));
      }
    };
  }, [bookId]);

  const finishPreparation = async (hints: StoryResearchHints, source: 'local' | 'browser') => {
    if (!book || finishing || completedRef.current) return;
    setFinishing(true);
    completedRef.current = true;
    setStatusText(source === 'browser' ? 'لقينا إشارات مناسبة وبنركّب المشهد الأول…' : 'مفيش مصدر مناسب؛ بنجهز بداية محلية معتمدة…');
    try {
      const latest = await BookStorageService.getBookById(book.id);
      if (!latest?.story || latest.story.attemptId !== attemptIdRef.current) {
        throw new Error('محاولة التجهيز دي اتلغت أو اتبدلت.');
      }
      await StoryPreparationService.prepare(book.id, hints, source, attemptIdRef.current || undefined);
      finishedRef.current = true;
      if (screenActiveRef.current) navigation.replace('BookChat', { bookId: book.id });
    } catch (error) {
      completedRef.current = false;
      if (screenActiveRef.current) {
        setErrorText(error instanceof Error ? error.message : 'تعذر تجهيز بداية القصة.');
        setFinishing(false);
      }
    }
  };

  const handleWebMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      const messageUrl = safePublicHttpsUrl(event.nativeEvent.url || '');
      if (!messageUrl) return;

      if (data.type === 'search_results') {
        if (!SEARCH_HOSTS.includes(messageUrl.hostname.toLowerCase())) return;
        const safeResults = (Array.isArray(data.results) ? data.results : [])
          .map((item: any) => ({
            title: String(item.title || '').trim().slice(0, 180),
            url: resolveSearchResultUrl(String(item.url || '')),
            snippet: String(item.snippet || '').trim().slice(0, 320),
          }))
          .filter((item: SearchCandidate) =>
            item.title &&
            safePublicHttpsUrl(item.url) &&
            StoryResearchService.isRelevantSource(
              book?.story?.intention || '',
              `${item.title} ${item.snippet}`
            )
          )
          .slice(0, 5);
        if (safeResults.length > 0) {
          setCandidates(safeResults);
          setStatusText('لقينا مصدرًا عامًا مناسبًا مبدئيًا؛ بنراجعه ونستخلص منه أفكارًا عامة للمشهد.');
          openCandidate(safeResults[0]);
        } else {
          setErrorText('ملقيناش مصدرًا مناسبًا؛ بنكمّل بالمحتوى المحلي المرتبط بفكرتك.');
          setStatusText('بنجهز بداية محلية من فكرتك وقواعد القصة.');
          finishPreparation(StoryResearchService.extractHints(book?.story?.intention || ''), 'local');
        }
      } else if (data.type === 'article_content') {
        const selectedSource = safePublicHttpsUrl(selectedSourceRef.current || '');
        if (!selectedSource || messageUrl.hostname.toLowerCase() !== selectedSource.hostname.toLowerCase()) return;
        const text = String(data.text || '').slice(0, 6000);
        const sourceHints = StoryResearchService.extractHints(text);
        const intentionHints = StoryResearchService.extractHints(book?.story?.intention || '');
        const hints: StoryResearchHints = {
          focus: intentionHints.focus || sourceHints.focus,
          setting: sourceHints.setting || intentionHints.setting,
          motifs: [...(intentionHints.motifs || []), ...(sourceHints.motifs || [])].filter((value, index, all) => all.indexOf(value) === index).slice(0, 3),
          narrativePattern: sourceHints.narrativePattern || intentionHints.narrativePattern,
        };
        const hasHints = !!sourceHints.setting || !!sourceHints.motifs?.length || !!sourceHints.narrativePattern;
        finishPreparation(hints, hasHints ? 'browser' : 'local');
      }
    } catch {
      setErrorText('تعذر قراءة نتيجة المتصفح. تقدر تكمل بالمحتوى المحلي.');
    }
  };

  const onLoadEnd = () => {
    if (selectedSourceRef.current) {
      webViewRef.current?.injectJavaScript(articleExtractionScript);
    } else {
      webViewRef.current?.injectJavaScript(searchExtractionScript);
    }
  };

  const onShouldStartLoad = (request: WebViewNavigation): boolean => {
    const parsed = safePublicHttpsUrl(request.url);
    if (!parsed) return false;
    if (SEARCH_HOSTS.includes(parsed.hostname.toLowerCase())) return true;
    const selectedUrl = selectedSourceRef.current;
    if (!selectedUrl) return false;
    const selected = safePublicHttpsUrl(selectedUrl);
    return !!selected && parsed.hostname.toLowerCase() === selected.hostname.toLowerCase();
  };

  const openCandidate = (candidate: SearchCandidate) => {
    const parsed = safePublicHttpsUrl(candidate.url);
    if (!parsed || !book || finishing) return;
    selectedSourceRef.current = parsed.toString();
    setErrorText('');
    setStatusText('بنراجع صفحة عامة ظاهرة قدامك، ومش هنحفظ نص الصفحة.');
    webViewRef.current?.injectJavaScript(`window.location.href = ${JSON.stringify(parsed.toString())}; true;`);
  };

  const continueLocally = () => finishPreparation(StoryResearchService.extractHints(book?.story?.intention || ''), 'local');

  useEffect(() => {
    if (!book?.story || !searchUrl) return;
    const intention = book.story.intention;
    const timeout = setTimeout(() => {
      if (completedRef.current) return;
      setErrorText('البحث أخد وقت أطول من اللازم؛ بنكمّل بالمحتوى المحلي بدل ما نوقف القصة.');
      finishPreparation(StoryResearchService.extractHints(intention), 'local');
    }, 20000);
    return () => clearTimeout(timeout);
  }, [book, searchUrl]);


  const cancelPreparation = async () => {
    if (!book?.story || finishing) return;
    const attemptId = attemptIdRef.current;
    if (!attemptId) return;
    setFinishing(true);
    try {
      const canceled = await BookStorageService.updateStoryPreparationForAttempt(
        book.id,
        attemptId,
        {
          ...book.story,
          status: 'needs_help',
          attemptId: `canceled_${Date.now()}`,
          lastErrorCode: 'CANCELED',
        }
      );
      if (!canceled) throw new Error('محاولة التجهيز اتغيرت بالفعل.');
      navigation.replace('BookDetail', { bookId: book.id });
    } catch (error) {
      if (screenActiveRef.current) {
        setErrorText(error instanceof Error ? error.message : 'تعذر إلغاء التجهيز.');
        setFinishing(false);
      }
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <IconButton icon="arrow-left" accessibilityLabel="رجوع" onPress={() => navigation.goBack()} disabled={finishing} />
          <Title style={styles.headerTitle}>تجهيز القصة</Title>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.center}>
          <ActivityIndicator size="large" />
          <Paragraph style={styles.status}>{statusText}</Paragraph>
        </View>
      </SafeAreaView>
    );
  }

  if (!book || !searchUrl) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <IconButton icon="arrow-left" accessibilityLabel="رجوع" onPress={() => navigation.goBack()} />
          <Title style={styles.headerTitle}>تجهيز القصة</Title>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.center}>
          <Paragraph style={styles.error}>{errorText || 'تعذر فتح تجهيز القصة.'}</Paragraph>
          <Button mode="contained" onPress={() => navigation.goBack()}>رجوع</Button>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" accessibilityLabel="إلغاء تجهيز القصة والرجوع" onPress={cancelPreparation} disabled={finishing} />
        <Title style={styles.headerTitle}>تجهيز بداية القصة</Title>
        <View style={styles.headerSpacer} />
      </View>
      <View style={styles.statusRow}>
        {finishing ? <ActivityIndicator size="small" /> : null}
        <Paragraph style={styles.status}>{statusText}</Paragraph>
      </View>
      {!!errorText && <Paragraph style={styles.error}>{errorText}</Paragraph>}
      <View style={styles.browserFrame}>
        <WebView
          ref={webViewRef}
          source={{ uri: searchUrl }}
          originWhitelist={['https://*']}
          onShouldStartLoadWithRequest={onShouldStartLoad}
          onLoadEnd={onLoadEnd}
          onMessage={handleWebMessage}
          onError={() => {
            setErrorText('الموقع مش متاح دلوقتي؛ بنكمّل بالمحتوى المحلي.');
            finishPreparation(StoryResearchService.extractHints(book?.story?.intention || ''), 'local');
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
      {candidates.length > 0 && (
        <View style={styles.resultsPanel}>
          <Title style={styles.resultsTitle}>نتائج عامة</Title>
          {candidates.map((candidate, index) => (
            <Card key={candidate.url + index} style={styles.resultCard}>
              <Card.Content>
                <Paragraph style={styles.resultTitle}>{candidate.title}</Paragraph>
                {!!candidate.snippet && <Paragraph style={styles.resultSnippet}>{candidate.snippet}</Paragraph>}
                <Button compact mode="text" onPress={() => openCandidate(candidate)}>استخدم النتيجة دي</Button>
              </Card.Content>
            </Card>
          ))}
        </View>
      )}
      <View style={styles.actions}>
        <Button mode="outlined" onPress={continueLocally} disabled={finishing}>المتابعة بالمحتوى المحلي</Button>
        <Button mode="text" onPress={cancelPreparation} disabled={finishing}>إلغاء</Button>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BookColors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, backgroundColor: BookColors.surface, borderBottomWidth: 1, borderBottomColor: BookColors.primaryLight },
  headerTitle: { flex: 1, textAlign: 'center', color: BookColors.onSurface, fontSize: 18 },
  headerSpacer: { width: 48 },
  statusRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, gap: 8 },
  status: { flex: 1, color: BookColors.onSurfaceVariant, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
  error: { color: BookColors.error, paddingHorizontal: 14, paddingBottom: 6, textAlign: 'right', writingDirection: 'rtl' },
  browserFrame: { flex: 1, marginHorizontal: 10, marginBottom: 8, overflow: 'hidden', borderRadius: 10, borderWidth: 1, borderColor: BookColors.primaryLight, backgroundColor: BookColors.surface },
  webView: { flex: 1, backgroundColor: BookColors.surface },
  resultsPanel: { maxHeight: 220, paddingHorizontal: 10 },
  resultsTitle: { fontSize: 16, color: BookColors.onSurface, marginBottom: 6, textAlign: 'right', writingDirection: 'rtl' },
  resultCard: { marginBottom: 6, backgroundColor: BookColors.surface, borderColor: BookColors.primaryLight, borderWidth: 1 },
  resultTitle: { color: BookColors.onSurface, fontWeight: '600', textAlign: 'right', writingDirection: 'rtl' },
  resultSnippet: { color: BookColors.onSurfaceVariant, fontSize: 12, marginTop: 4, textAlign: 'right', writingDirection: 'rtl' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: 12, backgroundColor: BookColors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
