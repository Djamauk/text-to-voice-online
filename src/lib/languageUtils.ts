// Supported languages for TTS
export interface Language {
  code: string;
  name: string;
  nativeName: string;
  supported: boolean;
  notSupportedMessage?: string;
}

export const SUPPORTED_LANGUAGES: Language[] = [
  // Supported languages (TTS available)
  { code: "en", name: "English", nativeName: "English", supported: true },
  { code: "ar", name: "Arabic", nativeName: "العربية", supported: true },
  { code: "fr", name: "French", nativeName: "Français", supported: true },
  { code: "es", name: "Spanish", nativeName: "Español", supported: true },
  { code: "de", name: "German", nativeName: "Deutsch", supported: true },
  { code: "pt", name: "Portuguese", nativeName: "Português", supported: true },
  { code: "it", name: "Italian", nativeName: "Italiano", supported: true },
  { code: "nl", name: "Dutch", nativeName: "Nederlands", supported: true },
  { code: "pl", name: "Polish", nativeName: "Polski", supported: true },
  { code: "ru", name: "Russian", nativeName: "Русский", supported: true },
  { code: "ja", name: "Japanese", nativeName: "日本語", supported: true },
  { code: "ko", name: "Korean", nativeName: "한국어", supported: true },
  { code: "zh", name: "Chinese", nativeName: "中文", supported: true },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", supported: true },
  { code: "tr", name: "Turkish", nativeName: "Türkçe", supported: true },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", supported: true },
  { code: "th", name: "Thai", nativeName: "ไทย", supported: true },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", supported: true },
  { code: "sv", name: "Swedish", nativeName: "Svenska", supported: true },
  { code: "cs", name: "Czech", nativeName: "Čeština", supported: true },
  { code: "ro", name: "Romanian", nativeName: "Română", supported: true },
  { code: "uk", name: "Ukrainian", nativeName: "Українська", supported: true },
  { code: "el", name: "Greek", nativeName: "Ελληνικά", supported: true },
  { code: "he", name: "Hebrew", nativeName: "עברית", supported: true },
  // Unsupported languages (text input only)
  { code: "am", name: "Amharic", nativeName: "አማርኛ", supported: false, notSupportedMessage: "Amharic speech is not available yet, but text input is supported." },
  { code: "om", name: "Oromo", nativeName: "Afaan Oromoo", supported: false, notSupportedMessage: "Sorry, this language is currently not supported for speech synthesis. Please choose another language." },
  { code: "so", name: "Somali", nativeName: "Soomaali", supported: false, notSupportedMessage: "Sorry, this language is currently not supported for speech synthesis. Please choose another language." },
];

// Unicode ranges for language detection
const LANGUAGE_PATTERNS: { code: string; pattern: RegExp }[] = [
  { code: "ar", pattern: /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/ }, // Arabic
  { code: "he", pattern: /[\u0590-\u05FF]/ }, // Hebrew
  { code: "am", pattern: /[\u1200-\u137F]/ }, // Ethiopic (Amharic/Tigrinya)
  { code: "ru", pattern: /[\u0400-\u04FF]/ }, // Cyrillic (Russian/Ukrainian)
  { code: "uk", pattern: /[\u0400-\u04FF]/ }, // Ukrainian uses Cyrillic too
  { code: "el", pattern: /[\u0370-\u03FF]/ }, // Greek
  { code: "ja", pattern: /[\u3040-\u309F\u30A0-\u30FF]/ }, // Japanese Hiragana/Katakana
  { code: "ko", pattern: /[\uAC00-\uD7AF\u1100-\u11FF]/ }, // Korean Hangul
  { code: "zh", pattern: /[\u4E00-\u9FFF]/ }, // Chinese characters
  { code: "hi", pattern: /[\u0900-\u097F]/ }, // Devanagari (Hindi)
  { code: "th", pattern: /[\u0E00-\u0E7F]/ }, // Thai
  { code: "vi", pattern: /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i }, // Vietnamese
  { code: "fr", pattern: /[àâäéèêëïîôùûüÿœæç]/i }, // French-specific characters
  { code: "de", pattern: /[äöüß]/i }, // German-specific characters
  { code: "es", pattern: /[áéíóúüñ¿¡]/i }, // Spanish-specific characters
  { code: "pt", pattern: /[ãõáéíóúàâêôç]/i }, // Portuguese-specific characters
  { code: "it", pattern: /[àèéìíîòóùú]/i }, // Italian-specific characters
  { code: "pl", pattern: /[ąćęłńóśźż]/i }, // Polish-specific characters
  { code: "cs", pattern: /[áčďéěíňóřšťúůýž]/i }, // Czech-specific characters
  { code: "ro", pattern: /[ăâîșț]/i }, // Romanian-specific characters
  { code: "tr", pattern: /[çğıöşü]/i }, // Turkish-specific characters
  { code: "sv", pattern: /[åäö]/i }, // Swedish-specific characters
  { code: "nl", pattern: /[áéíóúëïü]/i }, // Dutch (with diacritics)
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
