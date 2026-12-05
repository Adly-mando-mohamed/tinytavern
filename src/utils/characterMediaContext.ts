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

const hasExplicitMediaIntent = (value: string): boolean =>
  /\b(image|picture|photo|gif|show me|send me a picture)\b|صورة|صور|صوره|صورلي|وريني|ابعتيلي|ابعتلي|GIF/i.test(value);

export const buildCharacterMediaQuery = (
  userText: string,
  assistantText: string,
  style: 'shy' | 'bold',
  botGender: 'female' | 'male'
): string | null => {
  const context = `${userText.slice(0, 500)} ${assistantText.slice(0, 500)}`;
  const matched = VISUAL_CONTEXTS
    .filter(item => item.pattern.test(context))
    .map(item => item.label);
  const explicitIntent = hasExplicitMediaIntent(userText);

  if (!matched.length && !explicitIntent) return null;

  // Keep the search semantic and generic: never forward the chat transcript,
  // names, contact details, or the user's intimate wording to the image search.
  const scene = [...new Set(matched)].slice(0, 3).join(', ');
  const character = botGender === 'female' ? 'adult woman character' : 'adult man character';
  const personality = style === 'bold' ? 'confident expressive' : 'shy gentle';
  const subject = scene || 'character portrait';
  return `${character}, ${personality}, ${subject}, cinematic natural lighting`.slice(0, 180);
};
