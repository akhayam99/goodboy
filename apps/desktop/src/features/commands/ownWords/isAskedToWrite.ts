type Params = {
  readonly text: string;
};

const TEXTS =
  '(?:messaggio|testo|prompt|brief|riassunto|spiegazione|message|text|summary|explanation|note)';

const ASKS: ReadonlyArray<RegExp> = [
  new RegExp(
    `(?:^|\\s)(?:scrivi|scrivigli|prepara|preparagli|componi|formula|redigi)\\s+(?:tu\\s+)?(?:un|una|il|la)\\s+${TEXTS}`,
    'iu',
  ),
  new RegExp(
    `(?:^|\\s)(?:write|draft|compose|prepare)\\s+(?:(?:him|her|it|them|the\\s+[\\p{L}-]+)\\s+)?(?:a|an|the)\\s+${TEXTS}`,
    'iu',
  ),
  /(?:^|\s)(?:scrivi|scrivigli|scriviglielo)\s+tu(?:\s|$)/iu,
];

export const isAskedToWrite = ({ text }: Params): boolean => ASKS.some((ask) => ask.test(text));
