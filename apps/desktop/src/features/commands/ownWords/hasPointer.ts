type Params = {
  readonly text: string;
};

const END = '(?:$|[\\s]*[,.;!?]|\\s+(?:e|and|poi|then|prima|before|dopo|after)(?!\\p{L}))';

const POINTERS: ReadonlyArray<RegExp> = [
  /(?<!\p{L})(?:it|them|ciò)(?!\p{L})/iu,
  new RegExp(`(?<!\\p{L})(?:this|that|these|those|quest[oaie]|quell[oaie])(?!\\p{L})${END}`, 'iu'),
  /(?<!\p{L})\p{L}{2,20}[aei]r(?:l[oaie]|ne)(?!\p{L})/iu,
  /^\p{L}{2,20}[ai]l[oaie](?!\p{L})/iu,
];

export const hasPointer = ({ text }: Params): boolean =>
  POINTERS.some((pointer) => pointer.test(text));
