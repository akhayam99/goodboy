const WORDS: ReadonlyArray<string> = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];

type Params = {
  readonly count: number;
};

export const countWordOf = ({ count }: Params): string => WORDS[count] ?? String(count);
