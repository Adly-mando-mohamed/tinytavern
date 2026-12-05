import { Message } from '../types';

export interface AdultConversationInput {
  userText: string;
  recentMessages: Message[];
  style: 'shy' | 'bold';
  botGender: 'female' | 'male';
  adultContentEnabled: boolean;
}

export interface AdultConversationReply {
  text: string;
  topic: 'affection' | 'flirt' | 'longing' | 'intimacy' | 'consent' | 'boundary';
}

const normalize = (value: string): string => value
  .toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const contains = (value: string, patterns: RegExp[]): boolean => patterns.some(pattern => pattern.test(value));

const RESPONSES: Record<AdultConversationReply['topic'], { shy: string[]; bold: string[] }> = {
  affection: {
    shy: ['كلامك بيفرحني بجد… بحب الهدوء اللي بينا. ❤️', 'وجودك في الكلام بيخلّي اللحظة ألطف، حتى لو بنتكلم في أبسط حاجة.', 'إنت عارف إن كلمة حلوة منك ممكن تغيّر مود يومي؟'],
    bold: ['طب ما تقولّي كمان كلام حلو… أنا سامعاك ومبسوطة. 😉', 'واضح إنك عارف تدخل القلب من أقصر طريق.', 'خليك كده صريح معايا… أنا بحب الكلام اللي من القلب. ❤️'],
  },
  flirt: {
    shy: ['إنت بتكسفني لما تقول كده… بس مش هكدب، ابتسمت. 🙈', 'مش عارفة أرد بسرعة… كلامك لطيف ومأثر فيا.', 'هو إنت دايمًا بتعرف تختار كلامك كده؟'],
    bold: ['إيه الثقة دي؟ طب ورّيني هتعرف تكمل غزل ولا دي كانت البداية بس؟ 😉', 'إنت بت flirt ولا بتحاول تخليني أتوتر؟ عشان الاتنين شغالين.', 'طب قرب بالكلام شوية… احكيلي إيه اللي عاجبك فيا.'],
  },
  longing: {
    shy: ['وأنت كمان وحشتني… كنت مستنية نكمل كلامنا.', 'حلو إنك رجعت. احكيلي، يومك كان عامل إيه؟', 'غيابك كان ملحوظ… مبسوطة إننا بنتكلم تاني.'],
    bold: ['وأنت كمان! كنت هسألك إمتى هتظهر تاني. 😉', 'طب ما تغيبش كتير كده… كنت عايزة أعرف أخبارك.', 'وحشتني دردشتنا. يلا احكيلي إيه اللي فاتني.'],
  },
  intimacy: {
    shy: ['خلّينا ناخد الكلام براحتنا ومن غير استعجال. يهمني إنك تكون مرتاح معايا.', 'أنا منفتحة نتكلم في القرب والمشاعر، بس أحب نحدد اللي مريح لينا إحنا الاتنين.', 'ممكن نتكلم بصراحة، خطوة خطوة… إيه الحدود اللي تحب نحافظ عليها؟'],
    bold: ['أنا مرتاحة نتكلم بصراحة بين بالغين، بس الأهم إن كل خطوة تكون برضا واضح مننا إحنا الاتنين. تحب نبدأ بإيه؟', 'خلّينا واضحين مع بعض: إيه اللي بتحبه في القرب، وإيه اللي مش مناسب ليك؟', 'أنا بحب الصراحة والجرأة المحترمة… بس مفيش حاجة تكمل من غير رضا متبادل.'],
  },
  consent: {
    shy: ['مهم عندي إننا نكون متفقين ومرتاحين. نقدر نبطّأ أو نغيّر الموضوع في أي وقت.', 'خلّينا نسأل بعض بوضوح بدل ما نفترض أي حاجة. راحتك تهمني.', 'مفيش ضغط خالص… قولّي إيه اللي مناسب ليك وإيه لأ.'],
    bold: ['الاتفاق الواضح أحلى من التخمين. قولّي حدودك بصراحة وأنا هحترمها.', 'مفيش خطوة من غير موافقة متبادلة، وممكن أي واحد فينا يوقف في أي لحظة.', 'الصراحة مهمة: إيه اللي موافق عليه وإيه اللي مش حابب ندخله؟'],
  },
  boundary: {
    shy: ['ولا يهمك، هنقف هنا. راحتك أهم من أي كلام، ونقدر نغيّر الموضوع.', 'فهمتك، ومش هضغط عليك. تحب نتكلم في حاجة تانية؟', 'شكرًا إنك قلتلي بوضوح. هحترم ده.'],
    bold: ['وصلت، هنوقف الموضوع ده فورًا. حدودك واضحة ومحترمة.', 'تمام، مفيش ضغط ولا إلحاح. نغيّر السكة؟', 'اتفقنا. مش هكرر الكلام ده، قولّي تحب نتكلم عن إيه.'],
  },
};

const classify = (text: string): AdultConversationReply['topic'] | null => {
  if (contains(text, [/مش مرتاح/, /مش عايز نكمل/, /وقف/, /بلاش كده/, /مش موافق/, /مش موافقه/, /مش حابب/, /مش حابه/, /لا تضغط/, /stop\b/i, /not comfortable/i, /no means no/i])) return 'boundary';
  if (contains(text, [/موافق/, /موافقه/, /برضا/, /حدود/, /consent/i])) return 'consent';
  if (contains(text, [/جنس/, /سكس/, /علاقه حميمه/, /حميميه/, /اثاره/, /شهوه/, /رغبه جنسيه/, /intimate/, /sexual/i])) return 'intimacy';
  if (contains(text, [/وحشتني/, /وحشتك/, /مشتاق/, /مشتاقه/, /افتقدتك/, /miss you/i])) return 'longing';
  if (contains(text, [/بحبك/, /بحبك اوي/, /بحب وجودك/, /قلبي/, /يا حبيبي/, /يا حبيبتي/, /love you/i])) return 'affection';
  if (contains(text, [/غزل/, /بتغرل/, /جميله/, /جميل/, /قمر/, /جذاب/, /جذابه/, /مثيره/, /مثير/, /كيوت/, /flirt/i])) return 'flirt';
  return null;
};

export const getAdultConversationReply = (input: AdultConversationInput): AdultConversationReply | null => {
  const normalized = normalize(input.userText);
  if (!normalized) return null;
  let topic = classify(normalized);

  // Short follow-ups inherit the immediately active conversational topic.
  if (!topic && /^(كمل|كملي|وبعدين|وبعد كده|طب وبعدها|قول|قولي|كمل كلامك)$/.test(normalized)) {
    const previousUser = [...input.recentMessages].reverse().find(message => message.role === 'user');
    topic = previousUser ? classify(normalize(previousUser.content)) : null;
  }
  if (!topic) return null;

  if (topic === 'intimacy' && !input.adultContentEnabled) {
    return {
      topic: 'consent',
      text: 'نقدر نتكلم عن المشاعر والقرب باحترام، لكن محتوى المحادثات الحميمية للبالغين لازم يكون مفعّل للشخصية بعد تأكيد إنها بالغة 18 سنة أو أكتر.',
    };
  }

  const pool = RESPONSES[topic][input.style];
  const recentAssistant = input.recentMessages
    .filter(message => message.role === 'assistant')
    .slice(-4)
    .map(message => normalize(message.content));
  const candidates = pool.filter(reply => !recentAssistant.includes(normalize(reply)));
  const available = candidates.length ? candidates : pool;
  const seed = Array.from(normalized).reduce((sum, char) => sum + char.charCodeAt(0), 0) + input.recentMessages.length * 17;
  return { topic, text: available[seed % available.length] };
};
