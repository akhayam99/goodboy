type Params = {
  readonly range: string | null;
};

const SPANS: ReadonlyMap<string, string> = new Map([
  ['today', ' today'],
  ['yesterday', ' yesterday'],
  ['week', ' in the last seven days'],
  ['month', ' in the last month'],
]);

export const nobodyNamedLineOf = ({ range }: Params): string =>
  [
    `Nobody named them${SPANS.get(range ?? '') ?? ''} in the public channels they follow,`,
    'in the messages read so far. Say it with that limit, never that nobody did at all.',
  ].join(' ');
