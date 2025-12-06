// Supported languages for TTS
export interface Language {
  code: string;
  name: string;
  nativeName: string;
  supported: boolean;
  notSupportedMessage?: string;
}

export const SUPPORTED_LANGUAGES: Language[] = [
  { code: "en", name: "English", nativeName: "English", supported: true },
  { code: "ar", name: "Arabic", nativeName: "العربية", supported: true },
  { code: "fr", name: "French", nativeName: "Français", supported: true },
  { code: "am", name: "Amharic", nativeName: "አማርኛ", supported: false, notSupportedMessage: "Amharic speech is not available yet, but text input is supported." },
  { code: "om", name: "Oromo", nativeName: "Afaan Oromoo", supported: false, notSupportedMessage: "Sorry, this language is currently not supported for speech synthesis. Please choose another language." },
  { code: "so", name: "Somali", nativeName: "Soomaali", supported: false, notSupportedMessage: "Sorry, this language is currently not supported for speech synthesis. Please choose another language." },
];

// Unicode ranges for language detection
const LANGUAGE_PATTERNS: { code: string; pattern: RegExp }[] = [
  { code: "ar", pattern: /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/ }, // Arabic
  { code: "am", pattern: /[\u1200-\u137F]/ }, // Ethiopic (Amharic/Tigrinya)
  { code: "fr", pattern: /[àâäéèêëïîôùûüÿœæç]/i }, // French-specific characters
];

/**
 * Detects the most likely language of the given text based on character patterns
 * @param text - The text to analyze
 * @returns The detected language code or 'en' as default
 */
export function detectLanguage(text: string): string {
  if (!text.trim()) return "en";

  // Count characters matching each language pattern
  const scores: Record<string, number> = {};
  
  for (const { code, pattern } of LANGUAGE_PATTERNS) {
    const matches = text.match(new RegExp(pattern.source, "g"));
    if (matches) {
      scores[code] = matches.length;
    }
  }

  // Find the language with the highest score
  let maxScore = 0;
  let detectedLang = "en";
  
  for (const [code, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      detectedLang = code;
    }
  }

  // Only return detected language if we have significant matches (at least 3 characters)
  if (maxScore >= 3) {
    return detectedLang;
  }

  return "en";
}

/**
 * Gets a language by its code
 * @param code - The language code
 * @returns The language object or undefined
 */
export function getLanguageByCode(code: string): Language | undefined {
  return SUPPORTED_LANGUAGES.find(lang => lang.code === code);
}

/**
 * Checks if a language is supported for TTS
 * @param code - The language code
 * @returns True if the language is supported
 */
export function isLanguageSupported(code: string): boolean {
  const lang = getLanguageByCode(code);
  return lang?.supported ?? false;
}

/**
 * Gets the appropriate message for an unsupported language
 * @param code - The language code
 * @returns The not supported message or a default message
 */
export function getUnsupportedMessage(code: string): string {
  const lang = getLanguageByCode(code);
  return lang?.notSupportedMessage ?? "Sorry, this language is currently not supported for speech synthesis. Please choose another language.";
}
