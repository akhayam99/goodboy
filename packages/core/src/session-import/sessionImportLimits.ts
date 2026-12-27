export const SESSION_IMPORT_LIMITS = {
  fileBytes: 200 * 1024 * 1024,
  blockBytes: 4 * 1024 * 1024,
  lineChars: 8 * 1024 * 1024,
  detectLines: 200,
  messages: 1_000,
  textChars: 4_000_000,
  userChars: 12_000,
  assistantChars: 60_000,
  eventChars: 12_000,
  titleChars: 200,
} as const;
