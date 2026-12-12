export const SETTING_TRANSCRIBE_LANGUAGE = 'transcribe.language';
export const DEFAULT_TRANSCRIBE_LANGUAGE = 'auto';

export const TRANSCRIBE_LANGUAGES = ['auto', 'it', 'en', 'es', 'fr', 'de'] as const;

export type TranscribeLanguage = (typeof TRANSCRIBE_LANGUAGES)[number];
