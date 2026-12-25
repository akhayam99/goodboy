type Params = {
  readonly text: string;
};

const MARK_WORDS: ReadonlyMap<string, string> = new Map([
  ['punto', '.'],
  ['dot', '.'],
  ['slash', '/'],
  ['barra', '/'],
]);

const LOCAL_PORT = /\blocalhost (\d{2,5})\b/giu;

export const spelledAddressOf = ({ text }: Params): string => {
  const words = text.split(/\s+/u).filter((word) => word !== '');
  let spelled = '';
  let isGlued = true;
  for (const word of words) {
    const mark = MARK_WORDS.get(word.toLowerCase());
    if (mark !== undefined) {
      spelled += mark;
      isGlued = true;
      continue;
    }
    spelled += isGlued ? word : ` ${word}`;
    isGlued = false;
  }
  return spelled.replace(LOCAL_PORT, 'localhost:$1');
};
