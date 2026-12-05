export const TERMINAL_FONT_FAMILY = "'JetBrains Mono', monospace";
export const TERMINAL_FONT_SIZE = 12;

const FACES: ReadonlyArray<string> = [
  `400 ${TERMINAL_FONT_SIZE}px 'JetBrains Mono'`,
  `700 ${TERMINAL_FONT_SIZE}px 'JetBrains Mono'`,
];

export const loadTerminalFont = async (): Promise<void> => {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return;
  }
  try {
    await Promise.all(FACES.map((face) => document.fonts.load(face)));
  } catch {
    return;
  }
};
