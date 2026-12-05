import { StoryContinuityState } from '../types';
import { StoryResearchHints } from './storyEngine';
import { StoryEngineService } from './storyEngine';

const queryTerms = [
  { terms: ['مطر', 'شتاء', 'rain'], query: 'rainy evening' },
  { terms: ['رسالة', 'جواب', 'letter'], query: 'mysterious letter' },
  { terms: ['بحر', 'شاطئ', 'sea', 'beach'], query: 'seaside setting' },
  { terms: ['محطة', 'قطار', 'train'], query: 'old train station' },
  { terms: ['غابة', 'شجر', 'forest'], query: 'forest journey' },
  { terms: ['قصر', 'قلعة', 'castle'], query: 'old castle' },
  { terms: ['مدينة', 'شارع', 'city'], query: 'quiet city street' },
  { terms: ['لقاء', 'مقابلة', 'reunion'], query: 'unexpected reunion' },
  { terms: ['اختفاء', 'مفقود', 'missing'], query: 'mysterious disappearance' },
  { terms: ['كنز', 'خريطة', 'treasure', 'map'], query: 'hidden map and treasure' },
  { terms: ['سحر', 'رمز', 'تعويذة', 'magic'], query: 'ancient symbols and magic' },
  { terms: ['مستشفى', 'طبيب', 'ممرضة', 'hospital'], query: 'hospital human drama short fiction' },
  { terms: ['مدرسة', 'جامعة', 'طالب', 'school', 'university'], query: 'school friendship coming of age fiction' },
  { terms: ['عائلة', 'أسرة', 'اخ', 'أخت', 'family'], query: 'family secrets and reconciliation short fiction' },
  { terms: ['صداقة', 'صديق', 'رفيق', 'friend'], query: 'friendship loyalty short story' },
  { terms: ['خيانة', 'خائن', 'betrayal'], query: 'betrayal trust short fiction' },
  { terms: ['ذاكرة', 'نسيان', 'ماضي', 'memory'], query: 'lost memories identity short story' },
  { terms: ['زمن', 'وقت', 'ساعة', 'time travel'], query: 'time mystery short fiction' },
  { terms: ['صحراء', 'واحة', 'desert'], query: 'desert journey survival fiction' },
  { terms: ['قرية', 'ريف', 'village'], query: 'small village secrets short story' },
  { terms: ['مكتبة', 'كتاب', 'library'], query: 'old library hidden story fiction' },
  { terms: ['سوق', 'بازار', 'market'], query: 'marketplace encounter short fiction' },
  { terms: ['فضاء', 'رائد فضاء', 'كوكب', 'مركبة فضائية', 'astronaut', 'planet', 'space'], query: 'space exploration speculative short fiction' },
  { terms: ['حرب', 'معركة', 'جندي', 'war', 'battle', 'soldier'], query: 'war choices human conflict short fiction' },
  { terms: ['نجاة', 'بقاء', 'عالق', 'survival', 'stranded'], query: 'survival against the odds short fiction' },
  { terms: ['انتقام', 'ثأر', 'revenge'], query: 'revenge moral dilemma short story' },
  { terms: ['موسيقى', 'أغنية', 'عازف', 'music', 'song'], query: 'music and memory short fiction' },
  { terms: ['ثلج', 'جليد', 'عاصفة ثلجية', 'snow', 'ice'], query: 'winter snowbound mystery short story' },
  { terms: ['ذئب', 'حصان', 'حيوان', 'wolf', 'horse', 'animal'], query: 'human animal bond short fiction' },
  { terms: ['محقق', 'تحقيق', 'مشتبه', 'detective', 'investigation'], query: 'detective investigation mystery fiction' },
];

const focusRules = [
  { pattern: /اختفاء|مفقود|غاب|اختفى|missing|disappearance/i, focus: 'اختفاء شخص وظهور أثر صغير يفتح طريق البحث' },
  { pattern: /رسالة|جواب|خطاب|letter|message/i, focus: 'رسالة متأخرة تحمل جزءًا من الحقيقة وتترك سؤالًا بلا إجابة' },
  { pattern: /شوق|حنين|حب|لقاء|romance|longing|reunion/i, focus: 'لقاء يعيد مشاعر قديمة ويختبر استعداد الشخصيات للكلام بصراحة' },
  { pattern: /خيانة|خائن|betrayal|trust/i, focus: 'ثقة اتعرضت للاهتزاز وتحتاج مواجهة صريحة' },
  { pattern: /عائلة|أسرة|أخ|اخت|أخت|أب|أم|family|sibling/i, focus: 'رابطة عائلية تخفي جانبًا لم يُحكَ من قبل' },
  { pattern: /سر|لغز|غموض|mystery|secret/i, focus: 'سر قديم يظهر منه دليل جديد ويغيّر فهم الموقف' },
  { pattern: /رحلة|سفر|طريق|journey|travel|road/i, focus: 'رحلة تضع الشخصيات أمام اختيار يغيّر اتجاهها' },
  { pattern: /نجاة|عالق|بقاء|survival|stranded/i, focus: 'موقف صعب يفرض تعاونًا وقرارات محسوبة' },
  { pattern: /انتقام|ثأر|revenge/i, focus: 'رغبة في رد الأذى تصطدم بعواقب الاختيار' },
];

const motifRules = [
  { pattern: /romance|romantic|love|longing|relationship|حب|شوق|حنين|رومان/i, motif: 'مشاعر متبادلة تحتاج إلى وضوح', setting: 'مكان هادئ يجمع الشخصيات بعد غياب' },
  { pattern: /rain|مطر|شتاء/i, motif: 'مطر ولقاء غير متوقع', setting: 'شارع هادئ بعد المطر' },
  { pattern: /letter|رسالة|جواب/i, motif: 'رسالة تحمل سرًا', setting: 'غرفة فيها أوراق قديمة' },
  { pattern: /station|train|محطة|قطار/i, motif: 'انتظار في محطة قديمة', setting: 'محطة قطار هادئة' },
  { pattern: /sea|beach|بحر|شاطئ/i, motif: 'أثر غامض قرب البحر', setting: 'مكان قريب من البحر' },
  { pattern: /forest|woods|غابة|أشجار/i, motif: 'طريق وسط الأشجار', setting: 'غابة هادئة' },
  { pattern: /castle|palace|قصر|قلعة/i, motif: 'سر داخل مبنى قديم', setting: 'مبنى تاريخي قديم' },
  { pattern: /map|treasure|خريطة|كنز/i, motif: 'خريطة تقود لاختيار صعب', setting: 'مكان أثري مهجور' },
  { pattern: /symbol|rune|رمز|تعويذة/i, motif: 'رموز قديمة غير مفهومة', setting: 'قاعة حجرية قديمة' },
  { pattern: /hospital|doctor|مستشفى|طبيب|ممرضة/i, motif: 'قرار إنساني في لحظة صعبة', setting: 'ممر هادئ في مستشفى' },
  { pattern: /school|university|مدرسة|جامعة|طالب/i, motif: 'ذكرى أو سر من أيام الدراسة', setting: 'مبنى دراسي بعد انتهاء اليوم' },
  { pattern: /family|عائلة|أسرة|اخ|أخت/i, motif: 'خلاف عائلي يحتاج مواجهة صادقة', setting: 'بيت قديم يحمل ذكريات' },
  { pattern: /friend|friendship|صداقة|صديق|رفيق/i, motif: 'اختبار للثقة بين أصدقاء', setting: 'مكان اعتاد الأصدقاء اللقاء فيه' },
  { pattern: /betrayal|خيانة|خائن/i, motif: 'ثقة اتكسرت وظهر دليل جديد', setting: 'مكان لقاء بعيد عن الأنظار' },
  { pattern: /memory|memories|ذاكرة|نسيان|ماضي/i, motif: 'ذكرى ناقصة بتكشف جزءًا من الحقيقة', setting: 'غرفة مليانة أشياء من الماضي' },
  { pattern: /time travel|زمن|وقت|ساعة/i, motif: 'خلل غامض في ترتيب الزمن', setting: 'مكان توقفت فيه الساعة' },
  { pattern: /desert|واحة|صحراء/i, motif: 'أثر غامض وسط طريق صحراوي', setting: 'واحة بعيدة في الصحراء' },
  { pattern: /village|قرية|ريف/i, motif: 'حكاية قديمة يعرفها أهل المكان', setting: 'قرية هادئة عند الغروب' },
  { pattern: /library|مكتبة|كتاب/i, motif: 'ملاحظة مخفية داخل كتاب قديم', setting: 'مكتبة هادئة بين الرفوف' },
  { pattern: /market|بازار|سوق/i, motif: 'لقاء غير متوقع وسط الزحام', setting: 'سوق قديم مزدحم' },
  { pattern: /astronaut|planet|space|فضاء|كوكب|مركبة فضائية/i, motif: 'اكتشاف يغيّر فهم الرحلة', setting: 'محطة بعيدة في الفضاء' },
  { pattern: /war|battle|soldier|حرب|معركة|جندي/i, motif: 'اختيار صعب وسط صراع أكبر', setting: 'مكان متأثر بصراع قديم' },
  { pattern: /survival|stranded|نجاة|بقاء|عالق/i, motif: 'محاولة النجاة بإمكانات محدودة', setting: 'مكان معزول بعيد عن المساعدة' },
  { pattern: /revenge|انتقام|ثأر/i, motif: 'مواجهة بين الرغبة في الانتقام ونتيجتها', setting: 'مكان يحمل أثر خلاف قديم' },
  { pattern: /music|song|موسيقى|أغنية|عازف/i, motif: 'لحن يفتح باب ذكرى منسية', setting: 'مسرح صغير بعد انتهاء العرض' },
  { pattern: /snow|ice|ثلج|جليد/i, motif: 'أثر يظهر وسط الطقس القاسي', setting: 'بلدة هادئة تغطيها الثلوج' },
  { pattern: /wolf|horse|animal|ذئب|حصان|حيوان/i, motif: 'رابطة غير متوقعة بين إنسان وحيوان', setting: 'طريق ريفي قريب من البرية' },
  { pattern: /detective|investigation|محقق|تحقيق|مشتبه/i, motif: 'تفصيلة صغيرة تكشف تناقضًا في الأدلة', setting: 'غرفة تحقيق هادئة' },
  { pattern: /reunion|meeting|لقاء|مقابلة/i, motif: 'لقاء بعد غياب', setting: 'مكان مألوف بعد وقت طويل' },
  { pattern: /mystery|secret|لغز|سر/i, motif: 'تفصيلة تكشف سرًا', setting: 'مكان هادئ يخفي دليلًا' },
];

const narrativePatternRules = [
  { pattern: /["“«][^"”»]{8,}["”»]/, value: 'حوار قصير يكشف معلومة جديدة بالتدريج' },
  { pattern: /لكن|غير أن|however|although|unexpected/i, value: 'تفصيلة غير متوقعة تغيّر اتجاه الموقف' },
  { pattern: /discover|found|اكتشف|وجد|ظهر دليل|انكشف/i, value: 'اكتشاف تدريجي يقود إلى سؤال جديد' },
  { pattern: /journey|road|رحلة|طريق|سفر/i, value: 'تقدم الأحداث من خلال رحلة واختيارات متتابعة' },
  { pattern: /promise|وعد|عهْد|اتفاق/i, value: 'وعد قديم يختبر الثقة بين الشخصيات' },
];

const normalizeArabic = (value: string): string =>
  value.toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();

export class StoryResearchService {
  static buildQuery(intention: string): string {
    const tone = StoryEngineService.classifyTone(intention);
    const base: Record<StoryContinuityState['tone'], string> = {
      romance: 'short fiction romantic longing unexpected meeting scene inspiration',
      mystery: 'short mystery fiction hidden clue secret letter scene inspiration',
      adventure: 'short adventure fiction journey discovery unexpected obstacle inspiration',
      fantasy: 'fantasy short fiction ancient mystery magical world scene inspiration',
      general: 'short fiction human encounter turning point scene inspiration',
    };
    const normalized = normalizeArabic(intention);
    const matched = queryTerms
      .filter(item => item.terms.some(term => normalized.includes(normalizeArabic(term))))
      .slice(0, 2)
      .map(item => item.query);
    return ['site:gutenberg.org OR site:americanliterature.com OR site:shortstoryproject.com OR site:en.wikipedia.org OR site:ar.wikipedia.org', base[tone], ...matched].join(' ').slice(0, 260);
  }

  static isRelevantSource(intention: string, candidateText: string): boolean {
    const normalizedIntention = normalizeArabic(intention);
    const normalizedCandidate = normalizeArabic(candidateText);
    if (!normalizedIntention || !normalizedCandidate) return false;

    const intendedMotifs = motifRules
      .filter(rule => rule.pattern.test(normalizedIntention))
      .map(rule => rule.motif);
    if (intendedMotifs.length === 0) return false;

    const candidateMotifs = new Set(
      motifRules
        .filter(rule => rule.pattern.test(normalizedCandidate))
        .map(rule => rule.motif)
    );
    return intendedMotifs.some(motif => candidateMotifs.has(motif));
  }

  static extractHints(pageText: string): StoryResearchHints {
    const text = pageText.slice(0, 6000);
    const matched = motifRules.filter(rule => rule.pattern.test(text)).slice(0, 3);
    return {
      focus: focusRules.find(rule => rule.pattern.test(text))?.focus,
      setting: matched[0]?.setting,
      motifs: matched.map(rule => rule.motif),
      narrativePattern: narrativePatternRules.find(rule => rule.pattern.test(text))?.value,
    };
  }
}
