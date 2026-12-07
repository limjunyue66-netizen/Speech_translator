/**
 * Supported languages (15 languages) and Gemini model options.
 */
window.TRANSLATOR_CONFIG = {
  languages: [
    { code: 'en-US', name: 'English (United States)', shortName: 'English (US)', promptName: 'English (US)' },
    { code: 'en-GB', name: 'English (United Kingdom)', shortName: 'English (UK)', promptName: 'English (UK)' },
    { code: 'zh-CN', name: 'Chinese Simplified (简体中文)', shortName: 'Chinese (Simplified)', promptName: 'Simplified Chinese' },
    { code: 'zh-TW', name: 'Chinese Traditional (繁體中文)', shortName: 'Chinese (Traditional)', promptName: 'Traditional Chinese' },
    { code: 'ms-MY', name: 'Malay (Bahasa Melayu)', shortName: 'Malay', promptName: 'Malay' },
    { code: 'ja-JP', name: 'Japanese (日本語)', shortName: 'Japanese', promptName: 'Japanese' },
    { code: 'ko-KR', name: 'Korean (한국어)', shortName: 'Korean', promptName: 'Korean' },
    { code: 'th-TH', name: 'Thai (ไทย)', shortName: 'Thai', promptName: 'Thai' },
    { code: 'id-ID', name: 'Indonesian (Bahasa Indonesia)', shortName: 'Indonesian', promptName: 'Indonesian' },
    { code: 'fr-FR', name: 'French (Français)', shortName: 'French', promptName: 'French' },
    { code: 'es-ES', name: 'Spanish (Español)', shortName: 'Spanish', promptName: 'Spanish' },
    { code: 'de-DE', name: 'German (Deutsch)', shortName: 'German', promptName: 'German' },
    { code: 'ar-SA', name: 'Arabic (العربية)', shortName: 'Arabic', promptName: 'Arabic' },
    { code: 'vi-VN', name: 'Vietnamese (Tiếng Việt)', shortName: 'Vietnamese', promptName: 'Vietnamese' },
    { code: 'pt-BR', name: 'Portuguese (Português)', shortName: 'Portuguese', promptName: 'Portuguese' }
  ],

  models: [
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (gemini-3.5-flash-lite)' },
    { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (gemini-3.5-flash)' },
    { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (gemini-3.1-flash-lite)' },
    { id: 'gemini-3.0-flash', label: 'Gemini 3.0 Flash (gemini-3.0-flash)' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (gemini-2.5-flash)' }
  ],

  defaults: {
    langA: 'zh-CN',
    langB: 'en-US',
    primaryModel: 'gemini-3.5-flash-lite',
    fallbackModel: 'gemini-3.1-flash-lite',
    autoSpeak: true
  },

  getLanguageByCode(code) {
    return this.languages.find((lang) => lang.code === code) || this.languages[0];
  }
};
