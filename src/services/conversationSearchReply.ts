import { ConversationSupportCategory } from './conversationSupportIntent';

export interface ConversationSearchReplyInput {
  userMessage: string;
  recentMessages: Array<{ role: 'user' | 'assistant'; content: string }>;
  characterName: string;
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
  const excerpt = clean(input.excerpt, 900);
  const question = clean(input.userMessage, 240);
  const character = clean(input.characterName, 60) || (input.botGender === 'female' ? 'أنا' : 'أنا');
  const source = hostname ? `\\n\\nالمصدر: ${hostname}` : '';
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
  const continuity = input.recentMessages.some(message =>
    message.role === 'assistant' && message.content.trim().length > 0
  )
    ? 'وربطت اللي لقيته بسؤالك الحالي بدل ما أديك مقتطف منفصل.'
    : 'دي المعلومة المتاحة من المصدر، ونقدر نفصّلها سوا.';
  const addressedQuestion = question ? `بالنسبة لسؤالك: "${question}"، ` : '';
  return `${character ? opening : opening} ${addressedQuestion}${reference} ${continuity}${source}`;
};
