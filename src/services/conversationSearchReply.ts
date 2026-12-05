import type { ConversationSupportCategory } from './conversationSupportIntent';

export interface ConversationSearchReplyInput {
  userMessage: string;
  recentMessages: Array<{ role: 'user' | 'assistant'; content: string }>;
  style: 'shy' | 'bold';
  botGender: 'female' | 'male';
  title: string;
  hostname: string;
  excerpt: string;
  supportCategory?: ConversationSupportCategory | null;
}

const clean = (value: string, limit: number): string =>
  value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'when', 'where',
  'which', 'who', 'how', 'why', 'are', 'was', 'were', 'does', 'did', 'can',
  'could', 'will', 'about', 'into', 'على', 'في', 'من', 'الى', 'إلى', 'عن',
  'ما', 'ماذا', 'متى', 'اين', 'أين', 'كيف', 'ليه', 'لماذا', 'هل', 'هو', 'هي',
  'ده', 'دي', 'ذلك', 'هذه', 'هذا', 'مع', 'انا', 'أنا', 'انت', 'أنت',
]);

const terms = (value: string): string[] => value
  .toLowerCase()
  .replace(/[\\u064B-\\u065F\\u0670\\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/[^\\p{L}\\p{N}\\s]/gu, ' ')
  .split(/\\s+/)
  .filter(term => term.length > 2 && !STOP_WORDS.has(term));

const selectRelevantSummary = (question: string, excerpt: string): string => {
  const sentences = excerpt
    .split(/[.!؟?]+/)
    .map(sentence => clean(sentence, 360))
    .filter(sentence => sentence.length >= 35);
  if (sentences.length <= 2) return sentences.join('، ') || clean(excerpt, 480);

  const queryTerms = new Set(terms(question));
  const ranked = sentences.map((sentence, index) => {
    const sentenceTerms = new Set(terms(sentence));
    let score = 0;
    queryTerms.forEach(term => {
      if (sentenceTerms.has(term)) score += 1;
    });
    return { sentence, index, score };
  });
  const matched = ranked.filter(item => item.score > 0);
  const selected = (matched.length ? matched : ranked)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 3)
    .sort((a, b) => a.index - b.index)
    .map(item => item.sentence);
  return clean(selected.join('. '), 700);
};

const SUPPORT_OPENINGS: Record<ConversationSupportCategory, { female: string; male: string }> = {
  stress: {
    female: 'حاسّة إن الضغط اللي بتتكلم عنه محتاج ناخده بهدوء، مش نزوّد الحمل عليك.',
    male: 'حاسس إن الضغط اللي بتتكلم عنه محتاج ناخده بهدوء، مش نزود الحمل عليك.',
  },
  sadness: {
    female: 'أنا سامعاكي، ومش هقلّل من اللي حاسّة بيه.',
    male: 'أنا سامعك، ومش هقلّل من اللي حاسس بيه.',
  },
  anger: {
    female: 'خلّينا نفهم الموقف من غير ما نزود التوتر.',
    male: 'خلّينا نفهم الموقف من غير ما نزود التوتر.',
  },
  confusion: {
    female: 'تعالى نفكّ الموضوع خطوة خطوة بدل ما يفضل متداخل.',
    male: 'تعالى نفكّ الموضوع خطوة خطوة بدل ما يفضل متداخل.',
  },
  loneliness: {
    female: 'عارفة إن الإحساس بالوحدة ممكن يبقى تقيل، ومش هتعامل معاه كأنه حاجة بسيطة.',
    male: 'عارف إن الإحساس بالوحدة ممكن يبقى تقيل، ومش هتعامل معاه كأنه حاجة بسيطة.',
  },
  encouragement: {
    female: 'مش هحكم عليك من تعثّر واحد؛ خلّينا نبص للخطوة اللي تقدر تعملها دلوقتي.',
    male: 'مش هحكم عليك من تعثّر واحد؛ خلّينا نبص للخطوة اللي تقدر تعملها دلوقتي.',
  },
};

const SUPPORT_FOLLOW_UP: Record<ConversationSupportCategory, string> = {
  stress: 'إيه أكتر حاجة ضاغطة عليك في اللحظة دي؟',
  sadness: 'تحب تحكيلي إيه اللي وجعك، ولا نبدأ بحاجة صغيرة تخفف عنك؟',
  anger: 'إيه الجزء اللي ضايقك أكتر، وإيه النتيجة اللي نفسك توصل لها؟',
  confusion: 'أنهي نقطة تحديدًا محتاجة نفكّها الأول؟',
  loneliness: 'تحب تحكيلي إمتى الإحساس ده بيكون أقوى؟',
  encouragement: 'إيه أصغر خطوة تقدر تبدأ بيها من غير ما تضغط على نفسك؟',
};

export const composeConversationSearchReply = (input: ConversationSearchReplyInput): string => {
  const title = clean(input.title, 180);
  const hostname = clean(input.hostname, 120);
  const excerpt = selectRelevantSummary(input.userMessage, clean(input.excerpt, 1200));
  const question = clean(input.userMessage, 240);
  const source = hostname ? `\n\nالمصدر: ${hostname}` : '';
  const reference = excerpt
    ? `راجعت صفحة "${title || 'المرجع'}"، ودي الخلاصة اللي قدرت أستخرجها: ${excerpt}`
    : title
      ? `وصلت لصفحة "${title}"، لكن النص المتاح منها مش كفاية أقدّم منه معلومة مؤكدة.`
      : 'ملقتش في الصفحة نص واضح أقدر أعتمد عليه.';

  if (input.supportCategory) {
    const opening = SUPPORT_OPENINGS[input.supportCategory][input.botGender];
    const followUp = SUPPORT_FOLLOW_UP[input.supportCategory];
    const bridge = input.style === 'bold'
      ? 'خلّينا نستخدم المعلومة دي بشكل عملي، من غير ما أفترض تفاصيل ما قلتهاش.'
      : 'ممكن ناخد منها فكرة تساعدنا، من غير ما أفترض تفاصيل ما قلتهاش.';
    return `${opening} ${reference} ${bridge} ${followUp}${source}`;
  }

  const opening = input.style === 'bold'
    ? `بص، دورت على سؤالك وراجعت النتيجة الأقرب.`
    : `تمام، دورت على سؤالك وراجعت النتيجة الأقرب.`;
  const userHistory = input.recentMessages
    .filter(message => message.role === 'user')
    .map(message => clean(message.content, 180))
    .filter(Boolean);
  const previousUserMessage = userHistory.length > 1
    ? userHistory[userHistory.length - 2]
    : '';
  const isFollowUp = /^(?:طب|طيب|وده|ودي|ده|دي|يعني|وبالنسبه|كمان|هل ده|هل دي)/i.test(question);
  const continuity = isFollowUp && previousUserMessage
    ? `وبما إننا كنا بنتكلم عن "${previousUserMessage}"، فدي المعلومة المرتبطة بسؤالك الجديد.`
    : 'دي المعلومة المتاحة من المصدر، ونقدر نفصّلها سوا.';
  const addressedQuestion = question ? `بالنسبة لسؤالك: "${question}"، ` : '';
  return `${opening} ${addressedQuestion}${reference} ${continuity}${source}`;
};
