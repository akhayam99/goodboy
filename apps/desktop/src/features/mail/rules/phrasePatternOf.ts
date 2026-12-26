type Params = { readonly phrases: ReadonlyArray<string> };

export const phrasePatternOf = ({ phrases }: Params): RegExp =>
  new RegExp(`(?<![\\p{L}\\d])(?:${phrases.join('|')})(?![\\p{L}\\d])`, 'iu');
