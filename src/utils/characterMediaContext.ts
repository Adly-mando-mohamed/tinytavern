export interface CharacterMediaRequest {
  id: string;
  messageId: string;
  characterId: string;
  query: string;
}

export interface RemoteCharacterMedia {
  uri: string;
  mediaType: 'image' | 'gif';
  title?: string;
}

const VISUAL_CONTEXTS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(beach|sea|ocean)\b|بحر|شاطئ/i, label: 'seaside' },
  { pattern: /\b(rain|rainy)\b|مطر|شتا|شتاء/i, label: 'rainy atmosphere' },
  { pattern: /\b(sunset|sunrise)\b|غروب|شروق/i, label: 'sunset' },
  { pattern: /\b(night)\b|ليل|ليلة|نجوم/i, label: 'night scene' },
  { pattern: /\b(coffee)\b|قهوة|كافيه|مقهى/i, label: 'cozy cafe' },
  { pattern: /\b(flower|flowers)\b|ورد|زهور/i, label: 'flowers' },
  { pattern: /hug|حضن|احضن|حاضن/i, label: 'adult couple warm embrace, non-explicit' },
  { pattern: /kiss|قبلة|بوسة|بوس/i, label: 'adult couple gentle romantic kiss, non-explicit' },
  { pattern: /رومانسيه|رومانسي|حب|غرام|موعد/i, label: 'adult couple romantic date, non-explicit' },
  { pattern: /\b(dance|dancing)\b|رقص|ترقص/i, label: 'dancing' },
  { pattern: /\b(travel|trip)\b|سفر|رحلة/i, label: 'travel scene' },
  { pattern: /\b(hug|hugging)\b|حضن|احضن|حاضن/i, label: 'warm embrace' },
  { pattern: /\b(kiss|kissing)\b|قبلة|بوسة|بوس/i, label: 'romantic kiss' },
  { pattern: /\b(romance|romantic)\b|حب|رومانسي|رومانسية|غزل/i, label: 'romantic atmosphere' },
  { pattern: /\b(sad|sadness)\b|حزين|زعلان|حزن/i, label: 'melancholic mood' },
  { pattern: /\b(happy|happiness)\b|فرحان|مبسوط|سعادة/i, label: 'joyful mood' },
  { pattern: /\b(angry|anger)\b|غضبان|غضب|عصبي/i, label: 'dramatic mood' },
  { pattern: /\b(intimate|intimacy|erotic|sensual|sexy|seductive|passionate)\b|حميمي|حميمية|علاقة حميمة|جريء|جريئة|إثارة|مثير|شهوة|جنس|سكس|اغراء|إغراء|مغرية|لمس/i, label: 'adult sensual atmosphere' },
];

// Explicit image requests use a small, fixed vocabulary. Never forward arbitrary
// user wording to a public search engine, and never substitute a character portrait
// when the requested subject cannot be safely mapped.
const EXPLICIT_SUBJECTS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(cat|kitten)\b|قطة|قط|قطة صغيرة|قطط/i, label: 'cat' },
  { pattern: /\b(dog|puppy)\b|كلب|كلبة|جرو|كلاب/i, label: 'dog' },
  { pattern: /\b(horse)\b|حصان|خيول/i, label: 'horse' },
  { pattern: /\b(bird|parrot)\b|طائر|عصفور|ببغاء|طيور/i, label: 'bird' },
  { pattern: /\b(butterfly)\b|فراشة|فراشات/i, label: 'butterfly' },
  { pattern: /\b(car|sports car)\b|عربية|سيارة|سيارات/i, label: 'car' },
  { pattern: /\b(food|pizza|cake)\b|أكل|طعام|بيتزا|كيكة|كعكة/i, label: 'food' },
  { pattern: /\b(mountain|mountains)\b|جبل|جبال/i, label: 'mountain landscape' },
  { pattern: /\b(forest|woods)\b|غابة|غابات/i, label: 'forest' },
  { pattern: /\b(city|cityscape)\b|مدينة|مدن/i, label: 'cityscape' },
  { pattern: /\b(flower|flowers|rose|roses)\b|ورد|زهور|وردة/i, label: 'flowers' },
];

const hasExplicitMediaIntent = (value: string): boolean =>
  /image|picture|photo|gif|show me|send me a picture|صورة|صور|صوره|صورلي|وريني|ابعتيلي|ابعتلي|عايز اشوفك|عاوزه اشوفك/i.test(value);

export const buildCharacterMediaQuery = (
  userText: string,
  assistantText: string,
  style: 'shy' | 'bold',
  botGender: 'female' | 'male'
): string | null => {
  const context = `${userText.slice(0, 500)} ${assistantText.slice(0, 500)}`;
  const explicitIntent = hasExplicitMediaIntent(userText);

  if (explicitIntent) {
    if (/وريني شكلك|صورتك|صوره ليكي|صوره ليك|عايز اشوفك|عاوزه اشوفك|show me yourself|your photo/i.test(userText)) {
      const portrait = botGender === 'female' ? 'fictional adult woman character portrait' : 'fictional adult man character portrait';
      return `${portrait}, fully clothed, tasteful, non-explicit, natural lighting`.slice(0, 180);
    }
    const requestedSubject = EXPLICIT_SUBJECTS.find(item => item.pattern.test(userText));
    if (!requestedSubject) return null;
    return `${requestedSubject.label} photo, adult subjects only, non-explicit, high quality, natural lighting`.slice(0, 180);
  }

  const matched = VISUAL_CONTEXTS
    .filter(item => item.pattern.test(context))
    .map(item => item.label);

  if (!matched.length) return null;

  // Keep the search semantic and generic: never forward the chat transcript,
  // names, contact details, or the user's intimate wording to the image search.
  const scene = [...new Set(matched)].slice(0, 3).join(', ');
  const character = botGender === 'female' ? 'adult woman character' : 'adult man character';
  const personality = style === 'bold' ? 'confident expressive' : 'shy gentle';
  return `${character}, ${personality}, ${scene}, cinematic natural lighting`.slice(0, 180);
};
