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
  { pattern: /\b(beach|sea|ocean|بحر|شاطئ)\b/i, label: 'seaside' },
  { pattern: /\b(rain| rainy|مطر|شتا|شتاء)\b/i, label: 'rainy atmosphere' },
  { pattern: /\b(sunset|sunrise|غروب|شروق)\b/i, label: 'sunset' },
  { pattern: /\b(night|ليل|ليلة|نجوم)\b/i, label: 'night scene' },
  { pattern: /\b(coffee|قهوة|كافيه|مقهى)\b/i, label: 'cozy cafe' },
  { pattern: /\b(flower|flowers|ورد|زهور)\b/i, label: 'flowers' },
  { pattern: /\b(dance|dancing|رقص|ترقص)\b/i, label: 'dancing' },
  { pattern: /\b(travel|trip|سفر|رحلة)\b/i, label: 'travel scene' },
  { pattern: /\b(hug|hugging|حضن|احضن|حاضن)\b/i, label: 'warm embrace' },
  { pattern: /\b(kiss|kissing|قبلة|بوسة|بوس)\b/i, label: 'romantic kiss' },
  { pattern: /\b(romance|romantic|حب|رومانسي|رومانسية|غزل)\b/i, label: 'romantic atmosphere' },
  { pattern: /\b(sad|sadness|حزين|زعلان|حزن)\b/i, label: 'melancholic mood' },
  { pattern: /\b(happy|happiness|فرحان|مبسوط|سعادة)\b/i, label: 'joyful mood' },
  { pattern: /\b(angry|anger|غضبان|غضب|عصبي)\b/i, label: 'dramatic mood' },
  { pattern: /\b(intimate|intimacy|حميمي|حميمية|علاقة حميمة|جريء|جريئة)\b/i, label: 'adult romantic atmosphere' },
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
