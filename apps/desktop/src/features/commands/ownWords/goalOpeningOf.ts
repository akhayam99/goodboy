type Params = {
  readonly text: string;
};

const START =
  '(?:avvia|fai\\s+partire|crea|apri|lancia|start|kick\\s+off|begin|create|make|open|run|new|nuova)';
const THING = '(?:sessione|session|run|lead|workflow)';
const PLACE = '[^,.;:?!]{0,80}?';
const OPENING = new RegExp(
  `^${START}\\s${PLACE}(?<!\\p{L})${THING}(?!\\p{L})${PLACE}(?:\\s(?:per|to|for)\\s+|\\s*[:,]\\s*)`,
  'iu',
);

export const goalOpeningOf = ({ text }: Params): number | null => {
  const found = OPENING.exec(text)?.[0].length ?? 0;
  return found === 0 || found >= text.length ? null : found;
};
