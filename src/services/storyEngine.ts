import { Message, StoredBook, StoryContinuityState } from '../types';

export interface StoryResearchHints {
  focus?: string;
  setting?: string;
  motifs?: string[];
  narrativePattern?: string;
}

export interface StoryTurnResult {
  message: Message;
  state: StoryContinuityState;
}

type StoryTone = StoryContinuityState['tone'];
type ChoiceKind = 'approach' | 'ask' | 'refuse' | 'wait' | 'help' | 'leave' | 'observe' | 'express' | 'apologize' | 'confront' | 'explain';

const toneKeywords: Record<Exclude<StoryTone, 'general'>, string[]> = {
  romance: ['حب', 'رومان', 'شوق', 'قرب', 'حنين', 'مشاعر', 'موعد', 'عاطف', 'romance', 'love'],
  mystery: ['غموض', 'لغز', 'سر', 'اختفاء', 'جريمة', 'رسالة', 'مجهول', 'mystery', 'secret'],
  adventure: ['مغامر', 'رحلة', 'خطر', 'كنز', 'استكشاف', 'مطاردة', 'adventure', 'journey'],
  fantasy: ['سحر', 'خيال', 'تنين', 'مملكة', 'تعويذة', 'أسطورة', 'fantasy', 'magic'],
};

const openingScenes: Record<StoryTone, string[]> = {
  romance: [
    'كان المساء هادئًا، والضوء الدافئ المنعكس على المكان بيخلّي كل تفصيلة أهدى من المعتاد. لحظة صغيرة من الصمت فصلت بين الكلام اللي اتقال والكلام اللي لسه مستني يتقال.',
    'المكان كان شبه فاضي، وصوت المطر الخفيف عامل خلفية بعيدة للمشهد. في اللحظة دي، بقت النظرات أصدق من أي محاولة لشرح اللي جواهم.',
    'الوقت عدى ببطء غير معتاد. تفاصيل بسيطة — ابتسامة مترددة، حركة إيد، ونظرة طويلة — خلت اللقاء ده مختلف عن أي مرة فاتت.',
  ],
  mystery: [
    'الهدوء في المكان كان غريب، كأن كل حاجة مستنية إشارة. على الطاولة ظهر ظرف قديم من غير اسم، وجواه علامة صغيرة محدش قدر يفسرها.',
    'الممر كان فاضي، لكن الباب اللي كان مقفول طول الوقت بقى موارب. من الناحية التانية جه صوت خافت، وبعده رجع الصمت فجأة.',
    'تفصيلة واحدة ما كانتش راكبة مع باقي الحكاية. كل الأدلة بتقول إن اللي حصل انتهى، لكن أثرًا جديدًا ظهر في مكان مستحيل يكون وصل له لوحده.',
  ],
  adventure: [
    'الطريق قدامكم كان أطول مما توقعتوا، ومع كل خطوة كانت ملامح المكان بتتغير. بعيد، ظهر ضوء صغير ممكن يكون علامة نجاة أو بداية مشكلة جديدة.',
    'الهواء اتغير فجأة، والتراب اتحرك على الأرض كأنه بيكشف أثرًا كان مستخبي من زمان. الرحلة أخيرًا وصلت للنقطة اللي مفيش بعدها رجوع سهل.',
    'قدامكم اختيار واضح: طريق آمن لكنه أطول، وممر ضيق بيختفي وسط المكان. صوت بعيد خلّى قرار التأجيل أصعب.',
  ],
  fantasy: [
    'الهواء لمع للحظة، وظهرت على الجدار رموز قديمة ما كانتش موجودة قبل كده. المكان كله استجاب لوجودكم كأنه كان مستني حد يوصل.',
    'السماء اتلونت بدرجة غير مألوفة، ونسمة باردة عدّت وسط الأشجار. في قلب المشهد ظهر أثر لقوة قديمة، لسه محدش فاهم حدودها.',
    'العلامة المنقوشة على الحجر بدأت تنور بهدوء. مفيش صوت ولا حركة واضحة، لكن الإحساس إن حاجة كبيرة على وشك تبدأ كان صعب تجاهله.',
  ],
  general: [
    'المشهد بدأ بهدوء، لكن تفصيلة صغيرة غيرت إحساس اللحظة كلها. بقى واضح إن اللي جاي محتاج قرار، مش مجرد انتظار.',
    'كان فيه شيء غير معتاد في ترتيب الأحداث. كل حاجة بدت طبيعية من بعيد، لكن قربكم من التفاصيل كشف بداية حكاية جديدة.',
    'اللحظة دي فتحت مساحة لاحتمالات كتير. مفيش إجابة جاهزة، وكل خطوة جاية ممكن تغيّر اتجاه الحكاية.',
  ],
};

const characterBeats: Record<StoryTone, string[]> = {
  romance: [
    'الشخصية المقابلة بصّت لك للحظة، وبعدها ابتسمت ابتسامة هادية فيها تردد واهتمام.',
    'قربت خطوة، لكنها سابت لك المساحة تختار إذا كنت عايز تقرّب أو تفضل مكانك.',
    'نبرة الصوت هديت، والتعبير بقى أكثر صراحة من الكلام نفسه.',
  ],
  mystery: [
    'الشخصية المقابلة ركزت نظرها على العلامة، وبعدها بصّت لك كأنها وصلت لاستنتاج ولسه مش متأكدة منه.',
    'إيدها وقفت فوق الورقة من غير ما تلمسها، وملامحها اتشدت مع ظهور تفصيلة جديدة.',
    'اتكلمت بصوت منخفض، وهي بتراجع الاحتمالات واحدة واحدة.',
  ],
  adventure: [
    'الشخصية المقابلة ثبتت مكانها، وراقبت الطريق قبل ما تشير للعلامة اللي ظهرت بعيد.',
    'شدّت الحقيبة على كتفها وبصّت لك مستنية تعرف هتختاروا أنهي اتجاه.',
    'خطوتها كانت ثابتة، لكن عينيها فضلت تتابع أي حركة حوالين المكان.',
  ],
  fantasy: [
    'الشخصية المقابلة رفعت إيدها بحذر، والضوء انعكس على ملامحها وهي بتحاول تفهم الرمز.',
    'نظرتها انتقلت بين العلامة وبينك، كأنها بتربط وجودك بحاجة أقدم من الحكاية نفسها.',
    'همست بكلمات قصيرة، وبعدها سكتت لما استجابت الرموز للصوت.',
  ],
  general: [
    'الشخصية المقابلة لاحظت التغيير، وبصّت لك مستنية تشوف هتتصرف إزاي.',
    'وقفت لحظة تراجع اللي حصل، وبعدها بدأت تتكلم بنبرة أكثر جدية.',
    'ملامحها اتغيرت مع ظهور التفصيلة الجديدة، لكنها فضلت هادية.',
  ],
};

const choiceResponses: Record<ChoiceKind, string[]> = {
  approach: ['لما قربت، اتغيرت نبرة الحوار وبقى فيه مجال لتفاصيل ما كانتش واضحة من بعيد.', 'خطوتك قرّبتكم من الإجابة، لكنها كشفت كمان سؤال جديد.'],
  ask: ['سؤالك خلّى الكلام يقف لحظة. الإجابة ما كانتش كاملة، لكن أول خيط بقى واضح.', 'ردّت بعد تفكير قصير، واختارت تقول جزء من الحقيقة وتسيب الباقي لوقته.'],
  refuse: ['رفضك غيّر اتجاه الموقف. الطرف التاني احترم المسافة، وبدأ يدور على طريقة مختلفة للتعامل مع اللي حصل.', 'الموقف وقف عند حدودك، وظهرت فرصة لاختيار طريق تاني من غير ضغط.'],
  wait: ['الانتظار كشف تفصيلة ما كانتش هتظهر لو استعجلتوا. الصوت البعيد قرب، وبعده حصل شيء غير متوقع.', 'عدّت لحظات من غير كلام، لكن الهدوء نفسه بقى دليل مهم.'],
  help: ['مساعدتك خففت التوتر وخلّت التعاون ممكن. ظهرت خطوة عملية تقدروا تبدأوا منها.', 'لما مدّيت إيدك بالمساعدة، الموقف اتحول من مواجهة إلى محاولة مشتركة للحل.'],
  leave: ['ابتعادك أنهى المواجهة مؤقتًا، لكنه فتح طريقًا جانبيًا فيه معلومة جديدة.', 'اختيارك تم احترامه، ومع أول خطوة بعيد ظهر أثر يغيّر فهمكم للموقف.'],
  observe: ['فضلت تراقب من غير تدخل. بعد لحظات، ظهر نمط متكرر كان مستخبي وسط التفاصيل.', 'المراقبة الهادية وضحت حركة صغيرة كان ممكن تضيع وسط الكلام.'],
  express: ['كلامك قرّب المسافة بينكم، لكن الشخصية المقابلة خدت لحظة تستوعب صدق اللي سمعته قبل ما ترد.', 'نبرة اللحظة اتغيرت بعد كلامك، وبقى واضح إن المشاعر دي محتاجة مساحة آمنة وصراحة من الطرفين.'],
  apologize: ['اعتذارك فتح باب للكلام من غير ما يمسح اللي حصل؛ الشخصية المقابلة بدأت تشرح إيه اللي وجعها فعلًا.', 'سمعت اعتذارك، وسابت لنفسها وقت تفكر. الرد ما كانش رفضًا ولا قبولًا نهائيًا، لكنه بداية حوار أهدى.'],
  confront: ['مواجهتك خلت التهرب أصعب. الشخصية المقابلة سكتت لحظة، وبعدها بدأت تراجع كلامها وتوضح الجزء اللي كانت مخبياه.', 'السؤال المباشر غيّر شكل الموقف؛ بقى لازم كل طرف يوضح موقفه بدل ما يسيب التخمين يكبر.'],
  explain: ['الشخصية المقابلة سابتك تكمل من غير مقاطعة، وبعدها سألت عن التفصيلة اللي ممكن تغيّر فهمها للموقف.', 'لما وضحت وجهة نظرك، ظهر إن فيه جزء من الحكاية ما كانش مفهوم للطرفين بنفس الطريقة.'],
};

const nextBeats: Record<StoryTone, string[]> = {
  romance: ['سابت مساحة للكلام، من غير ما تفترض إجابتك، وقالت بهدوء: «خلينا ناخد وقتنا ونفهم إحنا عايزين إيه فعلًا».', 'ابتسمت ابتسامة بسيطة وقالت: «مش لازم نحسم كل حاجة دلوقتي… المهم نكون واضحين مع بعض».'],
  mystery: ['ظهر خيط جديد على طرف الورقة، لكن جزءًا منه كان ممسوحًا. قالت: «لازم نعرف مين كان هنا قبل ما الأثر يختفي».', 'وصلت رسالة قصيرة من رقم غير معروف، فيها معلومة واحدة بتناقض كل اللي عرفته لحد دلوقتي.'],
  adventure: ['من بعيد ظهر ممر جانبي، وعليه نفس العلامة اللي قابلتكم قبل كده. الطريق لسه مفتوح، لكن الوقت مش في صالحكم.', 'اتسمع صوت حركة من الناحية التانية، وبعدها ظهر ضوء بيقرب ببطء.'],
  fantasy: ['الرموز رتبت نفسها في شكل جديد، وظهر مسار مضيء بيقود لبوابة قديمة. لسه مش معروف إيه اللي وراها.', 'الطاقة هدأت، لكن حجر صغير فضل محتفظ بوهج خافت، كأنه مفتاح لمرحلة تانية.'],
  general: ['تفصيلة جديدة ظهرت وغيّرت معنى الموقف. قدامكم فرصة تتحركوا، أو تتأكدوا من اللي حصل الأول.', 'المشهد هدي، لكن سؤالًا مهمًا فضل من غير إجابة، وده خلّى الخطوة الجاية مؤثرة.'],
};

const normalize = (value: string): string =>
  value.toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي');

const stableIndex = (seed: string, length: number): number => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return ((hash % length) + length) % length;
};

const safeHint = (value: string | undefined, maxLength: number): string | undefined => {
  if (!value) return undefined;
  const cleaned = value.replace(/[\u0000-\u001F<>]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLength) : undefined;
};

export class StoryEngineService {
  static rebuildContinuity(book: StoredBook, messages: Message[]): StoryContinuityState {
    const opening = book.story?.openingScene || '';
    let state: StoryContinuityState = {
      version: 1,
      sceneNumber: 1,
      tone: this.classifyTone(book.story?.intention || book.card.data.description || ''),
      unresolvedHook: opening.slice(-240) || undefined,
      updatedAt: new Date().toISOString(),
    };

    for (let index = 0; index < messages.length - 1; index += 1) {
      const choice = messages[index];
      const scene = messages[index + 1];
      if (choice.role !== 'user' || scene.role !== 'assistant' || !scene.id.startsWith('story_scene_')) continue;
      state = this.continueStory(book, state, choice.content).state;
      index += 1;
    }
    return state;
  }

  static classifyTone(intention: string): StoryTone {
    const value = normalize(intention);
    let bestTone: StoryTone = 'general';
    let bestScore = 0;
    (Object.keys(toneKeywords) as Array<Exclude<StoryTone, 'general'>>).forEach(tone => {
      const score = toneKeywords[tone].reduce((total, keyword) => total + (value.includes(normalize(keyword)) ? 1 : 0), 0);
      if (score > bestScore) {
        bestScore = score;
        bestTone = tone;
      }
    });
    return bestTone;
  }

  static composeOpening(book: StoredBook, hints: StoryResearchHints = {}): Message {
    if (!book.story?.intention?.trim()) throw new Error('Story intention is required.');
    const tone = this.classifyTone(book.story.intention);
    const seed = book.id + ':' + book.story.intention;
    const focus = safeHint(hints.focus, 140);
    const setting = safeHint(hints.setting, 100);
    const motifs = (hints.motifs || []).slice(0, 3).map(item => safeHint(item, 48)).filter(Boolean) as string[];
    const opening = openingScenes[tone][stableIndex(seed + ':opening', openingScenes[tone].length)];
    const beat = characterBeats[tone][stableIndex(seed + ':beat', characterBeats[tone].length)];
    const hook = nextBeats[tone][stableIndex(seed + ':hook', nextBeats[tone].length)];
    const researchLine = setting
      ? `ملامح المكان كانت بتشير إلى ${setting}.`
      : motifs.length > 0
        ? `في تفاصيل المشهد ظهرت إشارات مرتبطة بـ ${motifs.join('، ')}.`
        : '';
    const patternLine = safeHint(hints.narrativePattern, 100)
      ? `إيقاع الحكاية بيميل إلى ${safeHint(hints.narrativePattern, 100)}.`
      : '';
    const focusLine = focus ? `محور الحكاية هنا ${focus}، لكن تفاصيله هتتكشف من خلال اختياراتك.` : '';
    const seedImage = book.story.seedImageUri
      ? `![صورة البداية المرجعية](${book.story.seedImageUri})`
      : '';
    const content = [
      seedImage,
      opening,
      focusLine,
      researchLine,
      patternLine,
      beat,
      hook,
      'المشهد لسه مفتوح، وردّك هو اللي هيحدد الخطوة اللي جاية.',
    ].filter(Boolean).join('\n\n');

    return {
      id: book.story.openingMessageId || `story_opening_${book.id}`,
      role: 'assistant',
      content,
      timestamp: new Date(),
    };
  }

  static continueStory(
    book: StoredBook,
    previousState: StoryContinuityState | undefined,
    userChoice: string
  ): StoryTurnResult {
    const intention = book.story?.intention || book.card.data.description || '';
    const tone = previousState?.tone || this.classifyTone(intention);
    const choice = this.classifyChoice(userChoice);
    const seed = `${book.id}:${(previousState?.sceneNumber || 1) + 1}:${userChoice}`;
    const action = choiceResponses[choice][stableIndex(seed + ':choice', choiceResponses[choice].length)];
    const character = characterBeats[tone][stableIndex(seed + ':character', characterBeats[tone].length)];
    const next = nextBeats[tone][stableIndex(seed + ':next', nextBeats[tone].length)];
    const previousChoice = safeHint(previousState?.lastChoice, 80);
    const previousHook = safeHint(previousState?.unresolvedHook, 180);
    const continuity = previousHook
      ? previousChoice
        ? `اختيارك السابق («${previousChoice}») لسه مأثر على الموقف. والتفصيلة اللي كانت مفتوحة هي: «${previousHook}».`
        : `أثر اللحظة اللي فاتت لسه موجود. التفصيلة اللي كانت مفتوحة هي: «${previousHook}».`
      : previousChoice
        ? `اختيارك السابق («${previousChoice}») لسه حاضر في تطور الحكاية.`
        : '';
    const message: Message = {
      id: `story_scene_${book.id}_${(previousState?.sceneNumber || 1) + 1}_${Date.now()}`,
      role: 'assistant',
      content: [action, continuity, character, next, 'إيه الخطوة اللي تحب تاخدها دلوقتي؟'].filter(Boolean).join('\n\n'),
      timestamp: new Date(),
    };
    const state: StoryContinuityState = {
      version: 1,
      sceneNumber: (previousState?.sceneNumber || 1) + 1,
      tone,
      lastChoice: userChoice.trim().slice(0, 240),
      unresolvedHook: next,
      updatedAt: new Date().toISOString(),
    };
    return { message, state };
  }

  private static classifyChoice(value: string): ChoiceKind {
    const text = normalize(value);
    if (/(مش\s*(?:بحبك|بحب|مشتاق|معجب)|مبحبش|مش\s*عايز\s*(?:اقرب|اكمل)|مش\s*(?:مرتاح|موافق|عايز|حابب|حابه|راغب)|كفايه|وقف|خلينا\s*نوقف|عايز\s*نوقف|سيبني|ابعد|متقربش|متلمسنيش|رفضت|قالت\s*لا|مش\s*(?:عايزه|موافقه|مرتاحه)|بعدت|زقتني|منعتني|طلبت\s*مني\s*ابعد)/.test(text)) return 'refuse';
    if (/(بحبك|بحب|وحشتني|وحشتك|معجب|مشتاق|بحس ناحيتك|احبك|احب)/.test(text)) return 'express';
    if (/(اسف|آسف|معلش|سامحني|اعتذر|حقك علي)/.test(text)) return 'apologize';
    if (/(واجه|الحقيقه|كدب|كذب|اعترف|انت السبب|ليه عملت|مش مصدق)/.test(text)) return 'confront';
    if (/(اقول|احكيل|اشرح|اوضح|اتكلم|افهمك)/.test(text)) return 'explain';
    if (/(اقرب|اقترب|قرب|ادخل|اتقدم)/.test(text)) return 'approach';
    if (/(^|\s)لا(\s|$)|ارفض|رفض|مش (?:عايز|موافق|هقبل|هدخل|هكمل)/.test(text)) return 'refuse';
    if (/(استني|استنى|انتظر|اصبر)/.test(text)) return 'wait';
    if (/(ساعد|اساعد|مساعده|عاون)/.test(text)) return 'help';
    if (/(امشي|اهرب|ابتعد|انسحب)/.test(text)) return 'leave';
    if (/(اسال|سؤال|ليه|ازاي|مين|فين|امتي)/.test(text)) return 'ask';
    return 'observe';
  }
}
