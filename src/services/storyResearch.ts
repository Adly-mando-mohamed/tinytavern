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
];

const motifRules = [
  { pattern: /rain|مطر|شتاء/i, motif: 'مطر ولقاء غير متوقع', setting: 'شارع هادئ بعد المطر' },
  { pattern: /letter|رسالة|جواب/i, motif: 'رسالة تحمل سرًا', setting: 'غرفة فيها أوراق قديمة' },
  { pattern: /station|train|محطة|قطار/i, motif: 'انتظار في محطة قديمة', setting: 'محطة قطار هادئة' },
  { pattern: /sea|beach|بحر|شاطئ/i, motif: 'أثر غامض قرب البحر', setting: 'مكان قريب من البحر' },
  { pattern: /forest|woods|غابة|أشجار/i, motif: 'طريق وسط الأشجار', setting: 'غابة هادئة' },
  { pattern: /castle|palace|قصر|قلعة/i, motif: 'سر داخل مبنى قديم', setting: 'مبنى تاريخي قديم' },
  { pattern: /map|treasure|خريطة|كنز/i, motif: 'خريطة تقود لاختيار صعب', setting: 'مكان أثري مهجور' },
  { pattern: /symbol|rune|رمز|تعويذة/i, motif: 'رموز قديمة غير مفهومة', setting: 'قاعة حجرية قديمة' },
  { pattern: /reunion|meeting|لقاء|مقابلة/i, motif: 'لقاء بعد غياب', setting: 'مكان مألوف بعد وقت طويل' },
  { pattern: /mystery|secret|لغز|سر/i, motif: 'تفصيلة تكشف سرًا', setting: 'مكان هادئ يخفي دليلًا' },
];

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
    const normalized = intention.toLowerCase();
    const matched = queryTerms
      .filter(item => item.terms.some(term => normalized.includes(term.toLowerCase())))
      .slice(0, 2)
      .map(item => item.query);
    return ['site:gutenberg.org OR site:americanliterature.com OR site:shortstoryproject.com OR site:en.wikipedia.org OR site:ar.wikipedia.org', base[tone], ...matched].join(' ').slice(0, 260);
  }

  static extractHints(pageText: string): StoryResearchHints {
    const text = pageText.slice(0, 6000);
    const matched = motifRules.filter(rule => rule.pattern.test(text)).slice(0, 3);
    return {
      setting: matched[0]?.setting,
      motifs: matched.map(rule => rule.motif),
    };
  }
}
