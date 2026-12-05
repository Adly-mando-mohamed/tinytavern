/**
 * Builds a preview from text the user deliberately types for an external search.
 * It never receives or derives a query from chat history or character data.
 */
export type SearchQueryPreparation =
  | { ok: true; query: string }
  | { ok: false; reason: string };

export const prepareManualSearchQuery = (input: string): SearchQueryPreparation => {
  const query = input.replace(/\\s+/g, ' ').trim();

  if (query.length < 3) {
    return { ok: false, reason: 'اكتب موضوعًا عامًا أوضح (3 أحرف على الأقل).' };
  }
  if (query.length > 120) {
    return { ok: false, reason: 'اختصر الاستعلام إلى 120 حرفًا كحد أقصى.' };
  }
  if (/(https?:\\/\\/|www\\.)/i.test(query) || /\\b[^\\s@]+@[^\\s@]+\\.[^\\s@]+\\b/.test(query)) {
    return { ok: false, reason: 'لا تضف روابط أو عناوين بريد إلكتروني إلى الاستعلام.' };
  }
  if (/(?:^|\\D)\\+?\\d[\\d\\s().-]{5,}\\d(?:$|\\D)/.test(query)) {
    return { ok: false, reason: 'احذف أرقام الهاتف أو المعرفات من الاستعلام.' };
  }

  return { ok: true, query };
};
